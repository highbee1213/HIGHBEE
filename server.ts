import express from "express";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { buildZipBuffer, collectDirectoryFiles } from "./serverZip.ts";
import { tryFastRouteCommand } from "./serverFastRouter.ts";

dotenv.config();

interface CachedAudio {
  audioBase64: string;
  mimeType: string;
}

const TTS_CACHE_MAX = 48;
const ttsCache = new Map<string, CachedAudio>();
const SERVER_BOOT_MS = Date.now();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const VALID_APP_IDS = [
  "whatsapp",
  "messages",
  "telegram",
  "slack",
  "phone",
  "gmail",
  "facetime",
  "calendar",
  "reminders",
  "notes",
  "clock",
  "spotify",
  "maps",
  "camera",
  "settings",
  "weather",
  "system",
] as const;

const COMMAND_SCHEMA = {
  type: "object",
  properties: {
    understood: {
      type: "boolean",
      description: "Whether the utterance contains an actionable phone command or question.",
    },
    intent: {
      type: "string",
      enum: [
        "send_message",
        "make_call",
        "send_email",
        "create_reminder",
        "create_note",
        "create_event",
        "set_timer",
        "set_alarm",
        "play_music",
        "navigate",
        "open_app",
        "toggle_setting",
        "run_routine",
        "go_to_sleep",
        "general_answer",
      ],
      description: "The primary intent of the user command.",
    },
    appId: {
      type: "string",
      enum: [...VALID_APP_IDS],
      description: "The target phone app identifier.",
    },
    appName: {
      type: "string",
      description: "Human-readable name of the target app, e.g., WhatsApp, Gmail, Calendar.",
    },
    recipient: {
      type: "string",
      description: "Name of the contact or recipient if applicable, matched to the provided contacts list when close.",
    },
    subject: {
      type: "string",
      description: "Email subject, calendar event title, or note title if applicable.",
    },
    message: {
      type: "string",
      description: "Text body for message, email, note, or reminder.",
    },
    when: {
      type: "string",
      description: "Natural date/time string for reminders, alarms, or events, e.g. 'Today at 6:00 PM'.",
    },
    durationSeconds: {
      type: "integer",
      description: "Countdown duration in seconds when intent is set_timer.",
    },
    settingKey: {
      type: "string",
      enum: ["wifi", "bluetooth", "dnd", "flashlight", "brightness", "volume", "airplane", ""],
      description: "System setting key when intent is toggle_setting.",
    },
    settingValue: {
      type: "string",
      description: "Target value: 'on', 'off', or a number 0-100 for brightness/volume.",
    },
    query: {
      type: "string",
      description: "Search query, destination address, song/playlist name, or routine phrase.",
    },
    spokenReply: {
      type: "string",
      description: "Concise, warm, natural 1-sentence confirmation spoken aloud to the user.",
    },
    steps: {
      type: "array",
      description: "3 to 4 crisp present-tense execution steps shown in the live action preview.",
      items: { type: "string" },
    },
    shouldAutoSend: {
      type: "boolean",
      description: "True when the action should complete immediately hands-free.",
    },
    additionalActions: {
      type: "array",
      description: "Optional extra chained actions when the user asks for multiple things in one sentence.",
      items: {
        type: "object",
        properties: {
          intent: { type: "string" },
          appId: { type: "string" },
          appName: { type: "string" },
          recipient: { type: "string" },
          subject: { type: "string" },
          message: { type: "string" },
          when: { type: "string" },
          durationSeconds: { type: "integer" },
          settingKey: { type: "string" },
          settingValue: { type: "string" },
          query: { type: "string" },
        },
        required: ["intent", "appId", "appName"],
      },
    },
  },
  required: [
    "understood",
    "intent",
    "appId",
    "appName",
    "spokenReply",
    "steps",
    "shouldAutoSend",
  ],
};

interface CommandContactInput {
  name: string;
  relation?: string;
  phone?: string;
  email?: string;
}

interface CommandRoutineInput {
  name: string;
  phrase: string;
}

interface CommandRequestBody {
  command?: string;
  contacts?: CommandContactInput[];
  routines?: CommandRoutineInput[];
  currentTime?: string;
  autoSendAll?: boolean;
  appAutoSendMap?: Record<string, boolean>;
}

const app = express();
app.use(express.json({ limit: "1mb" }));

// Live health endpoint used by native Android & iOS apps (com.highbeenetrox.highbee)
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "HIGHBEE",
    creator: "Lukman Ibrahim Olayiwola",
    developer: "HIGHBEENETROX Innovation",
    packageId: "com.highbeenetrox.highbee",
    iosBundleId: "com.highbeenetrox.highbee",
    fastRouter: true,
    ttsCacheSize: ttsCache.size,
    timestamp: new Date().toISOString(),
  });
});

// Live cross-platform capability inventory
app.get("/api/platform/status", (_req, res) => {
  const androidFiles = collectDirectoryFiles(path.resolve(__dirname, "android-app"), "android-app");
  const iosFiles = collectDirectoryFiles(path.resolve(__dirname, "ios-app"), "ios-app");
  res.json({
    app: "HIGHBEE",
    creator: "Lukman Ibrahim Olayiwola",
    developer: "HIGHBEENETROX Innovation",
    platforms: {
      web: { status: "ready", fastRouter: true, ttsCacheEntries: ttsCache.size },
      android: { status: "project_ready", packageId: "com.highbeenetrox.highbee", files: androidFiles.length },
      ios: { status: "project_ready", bundleId: "com.highbeenetrox.highbee", files: iosFiles.length },
    },
    uptimeSeconds: Math.round((Date.now() - SERVER_BOOT_MS) / 1000),
  });
});

// Hosted Privacy Policy URL for Google Play Console, Apple App Store & Web users
app.get("/privacy", (_req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Privacy Policy — HIGHBEE</title>
    <style>
      body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #F6F8FB; color: #0F172A; line-height: 1.65; }
      main { max-width: 780px; margin: 40px auto; padding: 36px 28px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 20px; }
      h1 { margin: 0 0 6px; font-size: 28px; letter-spacing: -0.02em; }
      h2 { margin: 28px 0 8px; font-size: 17px; color: #0F172A; }
      p, li { font-size: 15px; color: #334155; }
      .meta { font-size: 13px; color: #64748B; margin-bottom: 24px; }
      code { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 13px; background: #F1F5F9; padding: 2px 6px; border-radius: 6px; color: #1E40AF; }
      a { color: #2563EB; text-decoration: none; font-weight: 500; }
      a:hover { text-decoration: underline; }
    </style>
  </head>
  <body>
    <main>
      <p class="meta"><a href="/">← Back to HIGHBEE</a></p>
      <h1>Privacy Policy — HIGHBEE</h1>
      <p class="meta">Effective December 30, 2026 · ID <code>com.highbeenetrox.highbee</code> · Created by Lukman Ibrahim Olayiwola · HIGHBEENETROX Innovation</p>
      <p>HIGHBEE is a cross-platform hands-free voice assistant for Android, iOS, and Web designed to launch permitted actions across your apps with clear permission disclosures and explicit confirmation before sensitive actions.</p>
      <h2>1. Information HIGHBEE Accesses</h2>
      <ul>
        <li><strong>Microphone &amp; Speech Recognition (Android, iOS &amp; Web):</strong> Used only when you activate the HIGHBEE orb, invoke Siri/Shortcuts, or enable foreground wake-word listening. On Android, a persistent notification with <strong>Wake</strong> and <strong>Stop</strong> controls is always displayed while active.</li>
        <li><strong>Contacts:</strong> Read locally on your device solely to match spoken recipient names. Contact info is transmitted transiently over HTTPS only when needed to interpret a command and is not stored server-side.</li>
        <li><strong>Android Accessibility Service:</strong> Used strictly after you explicitly confirm a message inside HIGHBEE to verify the active chat header matches the intended contact and tap <strong>Send</strong> in supported messaging apps. Never sends messages without explicit user confirmation, never collects passwords or unrelated screen history, and never bypasses OS security.</li>
        <li><strong>Android Notification Access (Optional):</strong> Only active if you explicitly enable Notification Listener access in Android Settings, solely to summarize notifications when you ask HIGHBEE to read them.</li>
        <li><strong>iOS Siri, App Intents &amp; URL Schemes:</strong> Uses Apple's legitimate system APIs only. HIGHBEE on iOS does not use Accessibility automation or unrestricted background microphone listening.</li>
        <li><strong>History &amp; Preferences:</strong> Stored locally on your device (Android <code>allowBackup="false"</code>; iOS UserDefaults; Web localStorage).</li>
      </ul>
      <h2>2. Security &amp; Data Handling</h2>
      <p>All network communication uses encrypted HTTPS. No API keys or credentials are embedded in frontend web bundles, Android APKs, or iOS binaries. HIGHBEE does not sell personal data, show third-party ads, or share user data with data brokers.</p>
      <h2>3. User Control &amp; Deletion</h2>
      <p>You can clear command history inside the app, pause listening anytime, revoke OS permissions in Android/iOS/browser Settings, or uninstall the app to remove all local data.</p>
      <h2>4. Contact</h2>
      <p>For privacy questions or deletion requests, contact <strong>Lukman Ibrahim Olayiwola / HIGHBEENETROX Innovation</strong> at <a href="mailto:bee09642@gmail.com">bee09642@gmail.com</a>.</p>
    </main>
  </body>
</html>`);
});

app.post("/api/assistant/command", async (req, res) => {
  const startedAt = performance.now();
  try {
    const body = (req.body || {}) as CommandRequestBody;
    const rawCommand = typeof body.command === "string" ? body.command.trim() : "";
    if (!rawCommand) {
      res.status(400).json({ error: "Please provide a voice or text command." });
      return;
    }

    const contacts = Array.isArray(body.contacts) ? body.contacts.slice(0, 40) : [];

    // FAST PATH: Bypass LLM completely for unambiguous device/app commands (<5ms)
    const fastPlan = tryFastRouteCommand(rawCommand, contacts);
    if (fastPlan) {
      const timingMs = Math.round((performance.now() - startedAt) * 100) / 100;
      res.setHeader("X-Highbee-Route", "fast_local");
      res.setHeader("X-Highbee-Latency-Ms", String(timingMs));
      res.setHeader("Server-Timing", `router;dur=${timingMs}`);
      res.json({
        rawCommand,
        route: "fast_local",
        timingMs,
        plan: fastPlan,
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "Gemini API key is not configured. Check Settings > Secrets.",
      });
      return;
    }

    const routines = Array.isArray(body.routines) ? body.routines.slice(0, 20) : [];
    const currentTime = body.currentTime || new Date().toISOString();
    const autoSendAll = body.autoSendAll !== false;
    const appAutoSendMap = body.appAutoSendMap && typeof body.appAutoSendMap === "object" ? body.appAutoSendMap : {};

    const contactsSummary = contacts
      .map((c) => `${c.name}${c.relation ? ` (${c.relation})` : ""}${c.phone ? ` · ${c.phone}` : ""}${c.email ? ` · ${c.email}` : ""}`)
      .join("\n");

    const routinesSummary = routines
      .map((r) => `"${r.name}" triggered by "${r.phrase}"`)
      .join("\n");

    const systemInstruction = `You are Highbee, a crisp, warm, Siri-like hands-free phone assistant that executes user commands across every phone app.
Parse the user's spoken command into a precise structured action plan.

Rules:
- Match contact names fuzzily to the user's saved contacts (case-insensitive, nickname/first-name aware). For example "hosea" -> "Hosea".
- Preserve exact message text nicely capitalized (e.g. "text hosea hi" -> message: "Hi").
- If the user mentions an app explicitly ("go to my WhatsApp and text hosea hi"), set appId to that app ("whatsapp").
- If they just say "text <person> <msg>" without naming an app, default to "messages" unless they mention WhatsApp, Telegram, or Slack.
- If they say "sleep", "go to sleep", "standby", or "stop listening", set intent to "go_to_sleep", appId to "system", appName to "Highbee", spokenReply to "Going back to sleep. Say Hey Highbee anytime."
- If the command matches a saved routine phrase, set intent to "run_routine", query to the routine name.
- For timers, compute exact durationSeconds (e.g., "5 minutes" -> 300, "90 seconds" -> 90, "1 hour" -> 3600).
- For toggles ("turn on do not disturb", "dim brightness to 40", "turn off bluetooth", "flashlight on"), use intent "toggle_setting" and appId "settings".
- Keep spokenReply short (under 18 words), natural, and past-tense confident if shouldAutoSend is true (e.g. "Sent 'Hi' to Hosea on WhatsApp.").
- Set steps to 3-4 concise action stages in order (e.g. ["Opening WhatsApp", "Finding Hosea", "Typing message: Hi", "Message sent"]).
- If the user asks a general question (weather, trivia, quick math, advice), set intent to "general_answer", appId to "system", appName to "Highbee", and give a crisp spokenReply answer.
- If the user asks for multiple actions in one sentence ("turn on DND and set a 25 minute timer"), put the first in the root fields and the rest in additionalActions.
- Respect autoSendAll (${autoSendAll ? "true" : "false"}) and app-level auto-send preferences when setting shouldAutoSend.`;

    const prompt = `Current time: ${currentTime}

Saved Contacts:
${contactsSummary || "None"}

Saved Routines:
${routinesSummary || "None"}

Per-App Auto-Send Settings:
${JSON.stringify(appAutoSendMap)}

User Spoken Command:
"${rawCommand}"`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: COMMAND_SCHEMA,
      },
      store: false,
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: "Assistant did not return a structured action plan." });
      return;
    }

    const parsed = JSON.parse(jsonText);
    const timingMs = Math.round((performance.now() - startedAt) * 100) / 100;
    res.setHeader("X-Highbee-Route", "ai_model");
    res.setHeader("X-Highbee-Latency-Ms", String(timingMs));
    res.setHeader("Server-Timing", `ai;dur=${timingMs}`);
    res.json({
      rawCommand,
      route: "ai_model",
      timingMs,
      plan: parsed,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to process command.";
    console.error("[/api/assistant/command]", err);
    res.status(500).json({ error: message });
  }
});

app.post("/api/assistant/tts", async (req, res) => {
  const startedAt = performance.now();
  try {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    const allowedVoices = ["Kore", "Zephyr", "Puck", "Charon", "Fenrir"];
    const voice = allowedVoices.includes(req.body?.voice) ? req.body.voice : "Kore";

    if (!text) {
      res.status(400).json({ error: "Missing text to synthesize." });
      return;
    }

    const normalized = text.slice(0, 400).replace(/\s+/g, " ").toLowerCase();
    const cacheKey = `${voice}::${normalized}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      // Refresh LRU insertion order
      ttsCache.delete(cacheKey);
      ttsCache.set(cacheKey, cached);
      const timingMs = Math.round((performance.now() - startedAt) * 100) / 100;
      res.setHeader("X-Highbee-Cache", "HIT");
      res.setHeader("Server-Timing", `tts-cache;dur=${timingMs}`);
      res.json({
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        cached: true,
        timingMs,
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "Gemini API key is not configured." });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: text.slice(0, 400),
          annotations: [
            {
              type: "speech_metadata",
              style: "Warm, calm, crisp personal phone assistant speaking naturally",
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "en-US",
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "No audio returned from speech model." });
      return;
    }

    const entry: CachedAudio = {
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    };
    if (ttsCache.size >= TTS_CACHE_MAX) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, entry);

    const timingMs = Math.round((performance.now() - startedAt) * 100) / 100;
    res.setHeader("X-Highbee-Cache", "MISS");
    res.setHeader("Server-Timing", `tts;dur=${timingMs}`);
    res.json({
      audioBase64: entry.audioBase64,
      mimeType: entry.mimeType,
      cached: false,
      timingMs,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Voice synthesis failed.";
    console.error("[/api/assistant/tts]", err);
    res.status(500).json({ error: message });
  }
});

const COMPANION_FILES = [
  {
    filename: "HighbeeAccessibilityService.kt",
    sourceRelPath: "android-app/app/src/main/java/com/highbeenetrox/highbee/service/HighbeeAccessibilityService.kt",
    targetPath: "app/src/main/java/com/highbeenetrox/highbee/service/HighbeeAccessibilityService.kt",
    label: "Accessibility Service",
    description: "Real OS AccessibilityService with explicit confirmation gate for WhatsApp, Business, Messages, and Telegram.",
  },
  {
    filename: "HighbeeWakeService.kt",
    sourceRelPath: "android-app/app/src/main/java/com/highbeenetrox/highbee/service/HighbeeWakeService.kt",
    targetPath: "app/src/main/java/com/highbeenetrox/highbee/service/HighbeeWakeService.kt",
    label: "Background Wake Service",
    description: "Foreground microphone service with notification Wake/Stop actions, wake-word detection, and floating orb.",
  },
  {
    filename: "MainActivity.kt",
    sourceRelPath: "android-app/app/src/main/java/com/highbeenetrox/highbee/MainActivity.kt",
    targetPath: "app/src/main/java/com/highbeenetrox/highbee/MainActivity.kt",
    label: "MainActivity (Compose)",
    description: "Jetpack Compose single-activity host with navigation, runtime permissions, and live OS service controls.",
  },
  {
    filename: "AndroidManifest.xml",
    sourceRelPath: "android-app/app/src/main/AndroidManifest.xml",
    targetPath: "app/src/main/AndroidManifest.xml",
    label: "Android Manifest",
    description: "Declares com.highbeenetrox.highbee permissions, package queries, HTTPS config, and native services.",
  },
  {
    filename: "highbee_accessibility_config.xml",
    sourceRelPath: "android-app/app/src/main/res/xml/highbee_accessibility_config.xml",
    targetPath: "app/src/main/res/xml/highbee_accessibility_config.xml",
    label: "Accessibility Config XML",
    description: "Scopes Accessibility window content and gesture access to supported messaging and mail apps.",
  },
  {
    filename: "README.md",
    sourceRelPath: "android-app/README.md",
    targetPath: "android-app/README.md",
    label: "Build & Setup Guide",
    description: "Architecture, security notes, GitHub Actions APK build instructions, and device test checklist.",
  },
] as const;

app.get("/api/android-companion/files", (req, res) => {
  try {
    const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
    const host = (req.headers["x-forwarded-host"] as string) || req.headers.host || "";
    const inferredUrl = process.env.APP_URL || (host ? `${proto}://${host}` : "");

    const files = COMPANION_FILES.map((entry) => {
      const fullPath = path.resolve(__dirname, entry.sourceRelPath);
      const content = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, "utf-8") : "";
      return {
        filename: entry.filename,
        targetPath: entry.targetPath,
        label: entry.label,
        description: entry.description,
        content,
      };
    });

    res.json({
      packageId: "com.highbeenetrox.highbee",
      developer: "HIGHBEENETROX Innovation",
      appUrl: inferredUrl,
      files,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load Android companion files.";
    res.status(500).json({ error: message });
  }
});

app.get("/api/android-companion/download-project", (_req, res) => {
  try {
    const androidEntries = collectDirectoryFiles(
      path.resolve(__dirname, "android-app"),
      "android-app"
    );
    const workflowPath = path.resolve(__dirname, ".github/workflows/android-build.yml");
    const entries = [...androidEntries];
    if (fs.existsSync(workflowPath)) {
      entries.push({
        archivePath: ".github/workflows/android-build.yml",
        data: fs.readFileSync(workflowPath),
      });
    }
    if (entries.length === 0) {
      res.status(404).json({ error: "Android project source files were not found." });
      return;
    }
    const zipBuffer = buildZipBuffer(entries);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="highbee-android-app.zip"');
    res.setHeader("Content-Length", String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create Android project archive.";
    res.status(500).json({ error: message });
  }
});

// Standalone native iOS (Swift + SwiftUI + App Intents) project ZIP download
app.get("/api/ios-companion/download-project", (_req, res) => {
  try {
    const iosEntries = collectDirectoryFiles(
      path.resolve(__dirname, "ios-app"),
      "ios-app"
    );
    if (iosEntries.length === 0) {
      res.status(404).json({ error: "iOS project source files were not found." });
      return;
    }
    const zipBuffer = buildZipBuffer(iosEntries);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="highbee-ios-app.zip"');
    res.setHeader("Content-Length", String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create iOS project archive.";
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Highbee server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start Highbee server:", err);
  process.exit(1);
});
