export interface FastRouterContact {
  name: string;
  relation?: string;
  phone?: string;
  email?: string;
}

export interface FastActionPlan {
  understood: boolean;
  intent: string;
  appId: string;
  appName: string;
  recipient?: string;
  subject?: string;
  message?: string;
  when?: string;
  durationSeconds?: number;
  settingKey?: string;
  settingValue?: string;
  query?: string;
  spokenReply: string;
  steps: string[];
  shouldAutoSend: boolean;
  requiresConfirmation?: boolean;
}

const KNOWN_APPS: Array<{ id: string; name: string; aliases: string[] }> = [
  { id: "whatsapp", name: "WhatsApp", aliases: ["whatsapp", "whats app"] },
  { id: "messages", name: "Messages", aliases: ["messages", "google messages", "sms", "texts"] },
  { id: "telegram", name: "Telegram", aliases: ["telegram"] },
  { id: "slack", name: "Slack", aliases: ["slack"] },
  { id: "phone", name: "Phone", aliases: ["phone", "dialer", "keypad"] },
  { id: "gmail", name: "Gmail", aliases: ["gmail", "mail", "email"] },
  { id: "calendar", name: "Calendar", aliases: ["calendar"] },
  { id: "reminders", name: "Reminders", aliases: ["reminders", "tasks"] },
  { id: "notes", name: "Notes", aliases: ["notes", "note app"] },
  { id: "clock", name: "Clock", aliases: ["clock", "alarm", "timer"] },
  { id: "spotify", name: "Spotify", aliases: ["spotify", "music", "apple music"] },
  { id: "maps", name: "Maps", aliases: ["maps", "google maps", "apple maps", "navigation"] },
  { id: "camera", name: "Camera", aliases: ["camera"] },
  { id: "settings", name: "Settings", aliases: ["settings", "phone settings", "system settings"] },
  { id: "weather", name: "Weather", aliases: ["weather"] },
  { id: "system", name: "Chrome", aliases: ["chrome", "browser", "safari", "web browser"] },
  { id: "system", name: "YouTube", aliases: ["youtube", "you tube"] },
  { id: "system", name: "Gallery", aliases: ["gallery", "photos", "photo library"] },
  { id: "system", name: "Files", aliases: ["files", "downloads", "documents", "downloaded documents", "file manager"] },
  { id: "system", name: "Instagram", aliases: ["instagram", "insta"] },
  { id: "system", name: "Facebook", aliases: ["facebook"] },
  { id: "system", name: "X", aliases: ["twitter", "x app"] },
  { id: "system", name: "TikTok", aliases: ["tiktok", "tik tok"] },
];

function matchContactByNameOrRelation(
  contacts: FastRouterContact[],
  raw: string
): FastRouterContact | undefined {
  const target = raw.trim().toLowerCase().replace(/^my\s+/, "");
  if (!target) return undefined;
  return (
    contacts.find((c) => c.name.trim().toLowerCase() === target) ||
    contacts.find((c) => c.relation && c.relation.trim().toLowerCase() === target) ||
    contacts.find((c) => c.name.trim().toLowerCase().startsWith(target)) ||
    contacts.find((c) => target.includes(c.name.trim().toLowerCase().split(" ")[0]))
  );
}

function capitalizeSentence(text: string): string {
  const t = text.trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * Deterministic sub-5ms intent router for common phone, device, and app commands.
 * Bypasses LLM round-trips completely when intent is unambiguous so simple actions
 * respond almost instantaneously. Returns null for complex/open-ended requests.
 */
export function tryFastRouteCommand(
  rawCommand: string,
  contacts: FastRouterContact[] = []
): FastActionPlan | null {
  const cleaned = rawCommand
    .trim()
    .replace(/^(?:hey|hi|ok|okay)\s+(?:highbee|high bee|hi bee|hybee|hibee)[,\s]*/i, "")
    .replace(/[.!?]+$/, "")
    .trim();

  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // Multi-step chained requests must go to the AI planner
  if (/\b(?:and then|and also|plus|then set|and set|and turn|and remind)\b/i.test(lower)) {
    return null;
  }

  // 1. Sleep / standby
  if (/^(?:go to sleep|sleep|standby|stop listening|rest now|take a nap)$/i.test(lower)) {
    return {
      understood: true,
      intent: "go_to_sleep",
      appId: "system",
      appName: "HIGHBEE",
      spokenReply: "Going back to sleep. Say Hey Highbee anytime.",
      steps: ["Ending active listening", "Entering standby mode"],
      shouldAutoSend: true,
    };
  }

  // 2. Flashlight / Wi-Fi / Bluetooth / DND / Volume / Brightness
  const toggleMatch = lower.match(
    /^(?:turn|switch)\s+(on|off)\s+(?:my\s+|the\s+)?(flashlight|torch|wifi|wi-fi|bluetooth|do not disturb|dnd|airplane mode)$/i
  );
  if (toggleMatch) {
    const val = toggleMatch[1].toLowerCase();
    const rawKey = toggleMatch[2].toLowerCase();
    const key =
      rawKey === "torch" ? "flashlight" :
      rawKey === "wi-fi" ? "wifi" :
      rawKey === "do not disturb" ? "dnd" :
      rawKey === "airplane mode" ? "airplane" :
      rawKey;
    const label = key === "dnd" ? "Do Not Disturb" : capitalizeSentence(key);
    return {
      understood: true,
      intent: "toggle_setting",
      appId: "settings",
      appName: "Settings",
      settingKey: key,
      settingValue: val,
      spokenReply: `Turned ${label} ${val}.`,
      steps: [`Updating ${label}`, `Setting ${label} to ${val}`],
      shouldAutoSend: true,
    };
  }

  const levelMatch = lower.match(/^(?:set|change|dim|raise)\s+(?:my\s+|the\s+)?(volume|brightness)\s+to\s+(\d{1,3})\s*%?$/i);
  if (levelMatch) {
    const key = levelMatch[1].toLowerCase();
    const pct = Math.min(100, Math.max(0, Number(levelMatch[2])));
    return {
      understood: true,
      intent: "toggle_setting",
      appId: "settings",
      appName: "Settings",
      settingKey: key,
      settingValue: String(pct),
      spokenReply: `Set ${key} to ${pct} percent.`,
      steps: [`Opening ${capitalizeSentence(key)} control`, `Setting ${key} to ${pct}%`],
      shouldAutoSend: true,
    };
  }

  // 3. Notifications read request (explicit user action)
  if (/^(?:read|check|show)\s+(?:my\s+)?notifications$/i.test(lower)) {
    return {
      understood: true,
      intent: "open_app",
      appId: "system",
      appName: "Notifications",
      query: "notifications",
      spokenReply: "Checking your authorized notifications.",
      steps: ["Checking Notification Access permission", "Summarizing latest alerts"],
      shouldAutoSend: true,
    };
  }

  // 4. Web / YouTube / Chrome search
  const ytMatch = cleaned.match(/^(?:open\s+)?youtube\s+(?:and\s+)?(?:search|find|play|watch)(?:\s+for)?\s+(.+)$/i);
  if (ytMatch) {
    const q = ytMatch[1].trim();
    return {
      understood: true,
      intent: "open_app",
      appId: "system",
      appName: "YouTube",
      query: q,
      spokenReply: `Searching YouTube for ${q}.`,
      steps: ["Opening YouTube", `Searching for "${q}"`],
      shouldAutoSend: true,
    };
  }

  const browserSearchMatch = cleaned.match(
    /^(?:open\s+(?:chrome|safari|browser)\s+and\s+)?search(?:\s+the\s+web|\s+google)?\s+(?:for\s+)?(.+)$/i
  );
  if (browserSearchMatch) {
    const q = browserSearchMatch[1].trim();
    return {
      understood: true,
      intent: "open_app",
      appId: "system",
      appName: "Chrome",
      query: q,
      spokenReply: `Searching the web for ${q}.`,
      steps: ["Opening browser", `Searching for "${q}"`],
      shouldAutoSend: true,
    };
  }

  // 5. Navigation
  const navMatch = cleaned.match(/^(?:navigate|directions|take me|drive|route)\s+to\s+(.+)$/i);
  if (navMatch) {
    const dest = navMatch[1].trim();
    return {
      understood: true,
      intent: "navigate",
      appId: "maps",
      appName: "Maps",
      query: dest,
      spokenReply: `Opening directions to ${dest}.`,
      steps: ["Opening Maps", `Setting destination to ${dest}`],
      shouldAutoSend: true,
    };
  }

  // 6. Play music
  const musicMatch = cleaned.match(/^play\s+(?:my\s+)?(.+?)(?:\s+on\s+spotify)?$/i);
  if (musicMatch && !/youtube/i.test(lower)) {
    const q = musicMatch[1].trim();
    return {
      understood: true,
      intent: "play_music",
      appId: "spotify",
      appName: "Spotify",
      query: q,
      spokenReply: `Opening ${q} on Spotify.`,
      steps: ["Opening Spotify", `Loading "${q}"`],
      shouldAutoSend: true,
    };
  }

  // 7. Quick timers (seconds / minutes / hours)
  const timerMatch = lower.match(/^set\s+(?:a\s+)?timer\s+(?:for\s+)?(\d+)\s*(second|seconds|sec|minute|minutes|min|hour|hours|hr)$/i);
  if (timerMatch) {
    const num = Number(timerMatch[1]);
    const unit = timerMatch[2].toLowerCase();
    const mult = unit.startsWith("h") ? 3600 : unit.startsWith("m") ? 60 : 1;
    const secs = num * mult;
    return {
      understood: true,
      intent: "set_timer",
      appId: "clock",
      appName: "Clock",
      durationSeconds: secs,
      when: `${num} ${unit}`,
      spokenReply: `Timer set for ${num} ${unit}.`,
      steps: ["Opening Clock", `Starting ${num} ${unit} timer`],
      shouldAutoSend: true,
    };
  }

  // 8. Phone call
  const callMatch = cleaned.match(/^(?:call|dial|phone)\s+(?:my\s+)?(.+)$/i);
  if (callMatch) {
    const target = callMatch[1].trim();
    const contact = matchContactByNameOrRelation(contacts, target);
    const display = contact?.name || capitalizeSentence(target);
    return {
      understood: true,
      intent: "make_call",
      appId: "phone",
      appName: "Phone",
      recipient: display,
      spokenReply: `Opening call to ${display}.`,
      steps: [`Looking up ${display} in Contacts`, "Opening Phone dialer"],
      shouldAutoSend: false,
      requiresConfirmation: true,
    };
  }

  // 9. Message draft / WhatsApp / SMS (ALWAYS flagged for explicit confirmation)
  const waMsgMatch = cleaned.match(
    /^(?:go\s+to\s+(?:my\s+)?whatsapp\s+and\s+)?(?:whatsapp|text|message|send\s+(?:a\s+)?(?:whatsapp\s+)?message\s+to)\s+([a-zA-Z0-9\s'-]+?)\s+(?:saying\s+|that\s+|:?\s*)(.+)$/i
  );
  if (waMsgMatch && /\b(?:whatsapp|text|message)\b/i.test(lower)) {
    const rawRecipient = waMsgMatch[1].trim();
    const words = rawRecipient.split(/\s+/);
    // Avoid accidentally swallowing huge sentences into fast-route messaging
    if (words.length <= 3) {
      const isWa = /whatsapp/i.test(lower);
      const contact = matchContactByNameOrRelation(contacts, rawRecipient);
      const display = contact?.name || capitalizeSentence(rawRecipient);
      const msg = capitalizeSentence(waMsgMatch[2].replace(/^["']|["']$/g, ""));
      const appName = isWa ? "WhatsApp" : "Messages";
      return {
        understood: true,
        intent: "send_message",
        appId: isWa ? "whatsapp" : "messages",
        appName,
        recipient: display,
        message: msg,
        spokenReply: `Prepared "${msg}" for ${display} on ${appName}. Confirm to send.`,
        steps: [
          `Verifying ${display} in Contacts`,
          `Drafting message for ${appName}`,
          "Waiting for your confirmation before sending",
        ],
        shouldAutoSend: false,
        requiresConfirmation: true,
      };
    }
  }

  // 10. Direct app launch ("open WhatsApp", "open my gallery", "find my downloaded documents")
  const openMatch = cleaned.match(/^(?:open|launch|go to|show|find)(?:\s+my|\s+the)?\s+(.+)$/i);
  if (openMatch) {
    const target = openMatch[1].trim().toLowerCase();
    for (const app of KNOWN_APPS) {
      if (app.aliases.some((alias) => target === alias)) {
        return {
          understood: true,
          intent: "open_app",
          appId: app.id,
          appName: app.name,
          query: target,
          spokenReply: `Opening ${app.name}.`,
          steps: [`Locating ${app.name} on your device`, `Launching ${app.name}`],
          shouldAutoSend: true,
        };
      }
    }
    // Generic dynamic app launch for any other installed app name (up to 3 words)
    if (target.split(/\s+/).length <= 3 && !/\b(?:message|email|reminder|note|weather|news)\b/i.test(target)) {
      const display = target
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      return {
        understood: true,
        intent: "open_app",
        appId: "system",
        appName: display,
        query: target,
        spokenReply: `Opening ${display}.`,
        steps: [`Searching installed apps for ${display}`, `Launching ${display}`],
        shouldAutoSend: true,
      };
    }
  }

  return null;
}
