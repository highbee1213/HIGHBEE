import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Clock,
  Grid2X2,
  Mic,
  MicOff,
  Moon,
  Settings as SettingsIcon,
  Sparkles,
} from "lucide-react";
import type {
  ActionPlan,
  ActiveExecution,
  AssistantPhase,
  AssistantPreferences,
  CommandLogEntry,
  ConnectedApp,
  Contact,
  PhoneAppId,
  PhoneState,
  SubActionPlan,
  VoiceRoutine,
} from "./types/assistant";
import {
  DEFAULT_APPS,
  DEFAULT_CONTACTS,
  DEFAULT_PHONE_STATE,
  DEFAULT_PREFERENCES,
  DEFAULT_ROUTINES,
  QUICK_VOICE_PROMPTS,
  buildDeepLink,
  matchContact,
} from "./data/defaults";
import { loadFromStorage, saveToStorage } from "./utils/storage";
import {
  playConfirmChime,
  playErrorChime,
  playSleepChime,
  playWakeChime,
} from "./utils/audioChimes";
import { useAudioLevel } from "./hooks/useAudioLevel";
import { useWakeWordVoice } from "./hooks/useWakeWordVoice";
import { VoiceOrb } from "./components/VoiceOrb";
import { ActionExecutionCard } from "./components/ActionExecutionCard";
import { LivePhonePanel } from "./components/LivePhonePanel";
import { AppsHubView } from "./components/AppsHubView";
import { HistoryView } from "./components/HistoryView";
import { SettingsView } from "./components/SettingsView";
import { AppDetailDrawer } from "./components/AppDetailDrawer";
import { FloatingWakeOrb } from "./components/FloatingWakeOrb";

type NavRoute = "assistant" | "apps" | "history" | "settings";

const STORAGE_KEYS = {
  prefs: "highbee_preferences_v3",
  apps: "highbee_apps_v3",
  contacts: "highbee_contacts_v3",
  routines: "highbee_routines_v3",
  phone: "highbee_phone_state_v3",
  history: "highbee_history_v3",
};

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export default function App() {
  const [route, setRoute] = useState<NavRoute>("assistant");
  const [phase, setPhase] = useState<AssistantPhase>("standby");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [typedCommand, setTypedCommand] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedAppId, setSelectedAppId] = useState<PhoneAppId | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [floatingOrbDismissed, setFloatingOrbDismissed] = useState(false);
  const [scrolledPastOrb, setScrolledPastOrb] = useState(false);

  const [preferences, setPreferences] = useState<AssistantPreferences>(() =>
    loadFromStorage(STORAGE_KEYS.prefs, DEFAULT_PREFERENCES)
  );
  const [apps, setApps] = useState<ConnectedApp[]>(() =>
    loadFromStorage(STORAGE_KEYS.apps, DEFAULT_APPS)
  );
  const [contacts, setContacts] = useState<Contact[]>(() =>
    loadFromStorage(STORAGE_KEYS.contacts, DEFAULT_CONTACTS)
  );
  const [routines, setRoutines] = useState<VoiceRoutine[]>(() =>
    loadFromStorage(STORAGE_KEYS.routines, DEFAULT_ROUTINES)
  );
  const [phone, setPhone] = useState<PhoneState>(() =>
    loadFromStorage(STORAGE_KEYS.phone, DEFAULT_PHONE_STATE)
  );
  const [history, setHistory] = useState<CommandLogEntry[]>(() =>
    loadFromStorage(STORAGE_KEYS.history, [])
  );
  const [activeExecution, setActiveExecution] = useState<ActiveExecution | null>(null);

  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const sleepTimerRef = useRef<number | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const appsRef = useRef(apps);
  const contactsRef = useRef(contacts);
  const routinesRef = useRef(routines);
  const prefsRef = useRef(preferences);
  const executeCommandRef = useRef<(cmd: string) => Promise<void>>(async () => {});

  appsRef.current = apps;
  contactsRef.current = contacts;
  routinesRef.current = routines;
  prefsRef.current = preferences;

  const wakeLockSupported =
    typeof navigator !== "undefined" && "wakeLock" in navigator;

  // Persist user data locally
  useEffect(() => saveToStorage(STORAGE_KEYS.prefs, preferences), [preferences]);
  useEffect(() => saveToStorage(STORAGE_KEYS.apps, apps), [apps]);
  useEffect(() => saveToStorage(STORAGE_KEYS.contacts, contacts), [contacts]);
  useEffect(() => saveToStorage(STORAGE_KEYS.routines, routines), [routines]);
  useEffect(() => saveToStorage(STORAGE_KEYS.phone, phone), [phone]);
  useEffect(() => saveToStorage(STORAGE_KEYS.history, history), [history]);

  // Real ticking countdown timers
  useEffect(() => {
    const hasRunning = phone.timers.some((t) => t.running && t.remainingSeconds > 0);
    if (!hasRunning) return;

    const interval = window.setInterval(() => {
      setPhone((prev) => {
        let finishedAny = false;
        const nextTimers = prev.timers.map((t) => {
          if (!t.running || t.remainingSeconds <= 0) return t;
          const next = t.remainingSeconds - 1;
          if (next === 0) finishedAny = true;
          return { ...t, remainingSeconds: next, running: next > 0 };
        });
        if (finishedAny && prefsRef.current.playChimes) {
          playConfirmChime();
        }
        return { ...prev, timers: nextTimers };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phone.timers]);

  // Screen Wake Lock for always-ready hands-free standby
  useEffect(() => {
    let cancelled = false;
    async function manageWakeLock() {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock) return;

      const shouldHold = preferences.keepScreenAwake && phase !== "sleeping";
      if (shouldHold && !wakeLockRef.current) {
        try {
          const sentinel = await nav.wakeLock.request("screen");
          if (cancelled) {
            sentinel.release().catch(() => {});
          } else {
            wakeLockRef.current = sentinel;
            setWakeLockActive(true);
          }
        } catch {
          setWakeLockActive(false);
        }
      } else if (!shouldHold && wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
        setWakeLockActive(false);
      }
    }

    manageWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        wakeLockRef.current = null;
        manageWakeLock();
      }
    };
    const onScroll = () => {
      setScrolledPastOrb(window.scrollY > 360);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
    };
  }, [preferences.keepScreenAwake, phase]);

  // Auto-sleep timer when idle in awake mode
  const resetAutoSleepTimer = useCallback(() => {
    if (sleepTimerRef.current !== null) {
      window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    const timeoutSec = prefsRef.current.autoSleepSeconds;
    if (timeoutSec > 0) {
      sleepTimerRef.current = window.setTimeout(() => {
        setPhase((current) => {
          if (current === "awake") {
            if (prefsRef.current.playChimes) playSleepChime();
            return prefsRef.current.backgroundListening ? "standby" : "sleeping";
          }
          return current;
        });
      }, timeoutSec * 1000);
    }
  }, []);

  useEffect(() => {
    if (phase === "awake") {
      resetAutoSleepTimer();
    } else if (sleepTimerRef.current !== null) {
      window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    return () => {
      if (sleepTimerRef.current !== null) {
        window.clearTimeout(sleepTimerRef.current);
      }
    };
  }, [phase, resetAutoSleepTimer]);

  // Audio level visualizer only when actively listening
  const micActive =
    preferences.backgroundListening &&
    (phase === "standby" || phase === "awake" || phase === "speaking");
  const { level: audioLevel, micPermission } = useAudioLevel(micActive);

  // Stop any currently playing speech reply
  const stopSpeaking = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Speak confirmation aloud using Gemini TTS with browser SpeechSynthesis fallback
  const speakText = useCallback(
    async (text: string, onDonePhase?: AssistantPhase) => {
      const targetPhase: AssistantPhase =
        onDonePhase || (prefsRef.current.backgroundListening ? "standby" : "sleeping");

      if (!prefsRef.current.speakReplies || !text.trim()) {
        setPhase(targetPhase);
        return;
      }

      stopSpeaking();
      setPhase("speaking");

      const finish = () => {
        activeAudioRef.current = null;
        setPhase(targetPhase);
      };

      const speakBrowserFallback = () => {
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
          finish();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.03;
        utterance.pitch = 1;
        utterance.volume = Math.max(0.1, phone.device.volume / 100);
        utterance.onend = finish;
        utterance.onerror = finish;
        window.speechSynthesis.speak(utterance);
      };

      if (prefsRef.current.useGeminiVoice) {
        try {
          const resp = await fetch("/api/assistant/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text,
              voice: prefsRef.current.voiceName,
            }),
          });
          if (!resp.ok) {
            speakBrowserFallback();
            return;
          }
          const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
          if (!data.audioBase64) {
            speakBrowserFallback();
            return;
          }
          const audio = new Audio(
            `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`
          );
          audio.volume = Math.max(0.1, Math.min(1, phone.device.volume / 100));
          activeAudioRef.current = audio;
          audio.onended = finish;
          audio.onerror = speakBrowserFallback;
          await audio.play();
        } catch {
          speakBrowserFallback();
        }
      } else {
        speakBrowserFallback();
      }
    },
    [phone.device.volume, stopSpeaking]
  );

  // Apply a parsed phone action directly onto live phone state
  const applyActionToPhoneState = useCallback(
    (action: ActionPlan | SubActionPlan) => {
      const nowIso = new Date().toISOString();
      const matched = matchContact(action.recipient, contactsRef.current);
      const resolvedName = matched?.name || action.recipient || "Contact";

      setPhone((prev) => {
        if (action.intent === "send_message") {
          const appId = (action.appId as PhoneAppId) || "whatsapp";
          const newMessage = {
            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            appId,
            contactName: resolvedName,
            direction: "outgoing" as const,
            body: action.message || "Hi",
            timestamp: nowIso,
            status: "sent" as const,
          };
          return {
            ...prev,
            messages: [newMessage, ...prev.messages],
          };
        }

        if (action.intent === "send_email") {
          const newEmail = {
            id: `e-${Date.now()}`,
            to: matched?.name || action.recipient || "Recipient",
            subject: action.subject || "Quick note",
            body: action.message || "",
            timestamp: nowIso,
            status: "sent" as const,
          };
          return {
            ...prev,
            emails: [newEmail, ...prev.emails],
          };
        }

        if (action.intent === "create_reminder") {
          const newRem = {
            id: `rem-${Date.now()}`,
            title: action.message || action.subject || action.query || "Reminder",
            when: action.when || "Today",
            done: false,
            createdAt: nowIso,
          };
          return {
            ...prev,
            reminders: [newRem, ...prev.reminders],
          };
        }

        if (action.intent === "create_note") {
          const newNote = {
            id: `n-${Date.now()}`,
            title: action.subject || "Voice note",
            body: action.message || action.query || "",
            updatedAt: nowIso,
          };
          return {
            ...prev,
            notes: [newNote, ...prev.notes],
          };
        }

        if (action.intent === "create_event") {
          const newEvent = {
            id: `ev-${Date.now()}`,
            title: action.subject || action.message || "New event",
            when: action.when || "Today",
            withWho: matched?.name || action.recipient,
          };
          return {
            ...prev,
            events: [newEvent, ...prev.events],
          };
        }

        if (action.intent === "set_timer") {
          const secs = Math.max(5, Number(action.durationSeconds) || 300);
          const newTimer = {
            id: `tm-${Date.now()}`,
            label: action.subject || action.message || `${Math.round(secs / 60) || 1}m timer`,
            totalSeconds: secs,
            remainingSeconds: secs,
            running: true,
          };
          return {
            ...prev,
            timers: [newTimer, ...prev.timers],
          };
        }

        if (action.intent === "set_alarm") {
          const newAlarm = {
            id: `al-${Date.now()}`,
            label: action.subject || action.message || "Alarm",
            time: action.when || "7:00 AM",
            enabled: true,
          };
          return {
            ...prev,
            alarms: [newAlarm, ...prev.alarms],
          };
        }

        if (action.intent === "toggle_setting" && action.settingKey) {
          const key = action.settingKey;
          const val = (action.settingValue || "").toLowerCase();
          const device = { ...prev.device };
          if (key === "brightness" || key === "volume") {
            const num = Number.parseInt(val, 10);
            if (!Number.isNaN(num)) {
              device[key] = Math.max(0, Math.min(100, num));
            }
          } else if (
            key === "wifi" ||
            key === "bluetooth" ||
            key === "dnd" ||
            key === "flashlight" ||
            key === "airplane"
          ) {
            device[key] = val === "on" || val === "true" || val === "enable" ? true : val === "off" || val === "false" || val === "disable" ? false : !device[key];
          }
          return { ...prev, device };
        }

        if (action.intent === "play_music") {
          return {
            ...prev,
            device: {
              ...prev.device,
              nowPlaying: {
                track: action.query || "Focus Acoustics",
                artist: "Spotify Voice Queue",
                playing: true,
              },
            },
          };
        }

        if (action.intent === "navigate") {
          return {
            ...prev,
            device: {
              ...prev.device,
              lastDestination: action.query || action.message || "Destination",
            },
          };
        }

        return prev;
      });
    },
    []
  );

  // Run animated step-by-step execution sequence
  const runAnimatedSteps = useCallback(
    async (entryId: string, rawCommand: string, plan: ActionPlan, deepLink: { url?: string; label?: string }) => {
      const steps = plan.steps.length > 0 ? plan.steps : [`Opening ${plan.appName}`, "Completing action"];
      setPhase("executing");
      setActiveExecution({
        entryId,
        rawCommand,
        plan,
        currentStepIndex: 0,
        totalSteps: steps.length,
        completed: false,
        awaitingConfirmation: false,
        deepLinkUrl: deepLink.url,
        deepLinkLabel: deepLink.label,
      });

      for (let i = 0; i < steps.length; i += 1) {
        setActiveExecution((prev) =>
          prev && prev.entryId === entryId ? { ...prev, currentStepIndex: i } : prev
        );
        await new Promise((r) => window.setTimeout(r, 340));
      }

      applyActionToPhoneState(plan);
      if (Array.isArray(plan.additionalActions)) {
        for (const extra of plan.additionalActions) {
          applyActionToPhoneState(extra);
        }
      }

      if (prefsRef.current.playChimes) {
        playConfirmChime();
      }

      setActiveExecution((prev) =>
        prev && prev.entryId === entryId
          ? { ...prev, currentStepIndex: steps.length, completed: true }
          : prev
      );

      setHistory((prev) =>
        prev.map((item) =>
          item.id === entryId ? { ...item, status: "completed" } : item
        )
      );

      // Hand off directly to the user's real phone app when enabled
      if (prefsRef.current.autoOpenNativeApps && deepLink.url) {
        try {
          const anchor = document.createElement("a");
          anchor.href = deepLink.url;
          if (deepLink.url.startsWith("https://")) {
            anchor.target = "_blank";
            anchor.rel = "noopener noreferrer";
          }
          anchor.style.display = "none";
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
        } catch {
          // Fallback: user can tap the Open button inside the execution card
        }
      }

      await speakText(plan.spokenReply);
    },
    [applyActionToPhoneState, speakText]
  );

  // Main command executor backed by server-side Gemini Interactions API
  const executeCommand = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      stopSpeaking();
      setErrorMessage(null);
      setInterimTranscript("");
      setRoute("assistant");
      setPhase("thinking");

      // Check direct routine trigger first if exact phrase match
      const matchedRoutine = routinesRef.current.find(
        (r) => r.phrase.toLowerCase() === trimmed.toLowerCase()
      );
      if (matchedRoutine && matchedRoutine.commands.length > 0) {
        for (const stepCmd of matchedRoutine.commands) {
          await executeCommandRef.current(stepCmd);
        }
        return;
      }

      try {
        const appAutoSendMap = appsRef.current.reduce<Record<string, boolean>>((acc, a) => {
          acc[a.id] = a.autoSend;
          return acc;
        }, {});

        const resp = await fetch("/api/assistant/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            command: trimmed,
            contacts: contactsRef.current.map((c) => ({
              name: c.name,
              relation: c.relation,
              phone: c.phone,
              email: c.email,
            })),
            routines: routinesRef.current.map((r) => ({
              name: r.name,
              phrase: r.phrase,
            })),
            currentTime: new Date().toLocaleString(),
            autoSendAll: prefsRef.current.autoSendAll,
            appAutoSendMap,
          }),
        });

        const payload = (await resp.json()) as { plan?: ActionPlan; error?: string };
        if (!resp.ok || !payload.plan) {
          throw new Error(payload.error || "Could not process that command.");
        }

        const plan = payload.plan;
        const entryId = `cmd-${Date.now()}`;

        if (plan.intent === "go_to_sleep") {
          if (prefsRef.current.playChimes) playSleepChime();
          setActiveExecution(null);
          await speakText(plan.spokenReply, "sleeping");
          return;
        }

        const targetApp = appsRef.current.find((a) => a.id === plan.appId);
        const autoSendAllowed =
          prefsRef.current.autoSendAll &&
          (targetApp ? targetApp.autoSend : true) &&
          plan.shouldAutoSend;

        const deepLink = buildDeepLink(
          plan.appId,
          plan.intent,
          plan.recipient,
          plan.message,
          plan.subject,
          plan.query,
          contactsRef.current
        );

        const newLog: CommandLogEntry = {
          id: entryId,
          rawCommand: trimmed,
          timestamp: new Date().toISOString(),
          plan,
          status: autoSendAllowed ? "completed" : "pending_confirmation",
          deepLinkUrl: deepLink.url,
          deepLinkLabel: deepLink.label,
        };
        setHistory((prev) => [newLog, ...prev].slice(0, 80));

        if (autoSendAllowed || plan.intent === "general_answer" || plan.intent === "toggle_setting") {
          await runAnimatedSteps(entryId, trimmed, plan, deepLink);
        } else {
          setActiveExecution({
            entryId,
            rawCommand: trimmed,
            plan,
            currentStepIndex: 0,
            totalSteps: plan.steps.length,
            completed: false,
            awaitingConfirmation: true,
            deepLinkUrl: deepLink.url,
            deepLinkLabel: deepLink.label,
          });
          await speakText(`Ready to run this in ${plan.appName}. Tap send to confirm.`, "awake");
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Something went wrong.";
        setErrorMessage(msg);
        if (prefsRef.current.playChimes) playErrorChime();
        setPhase(prefsRef.current.backgroundListening ? "standby" : "sleeping");
      }
    },
    [runAnimatedSteps, speakText, stopSpeaking]
  );

  executeCommandRef.current = executeCommand;

  // Wake detection callback from continuous background SpeechRecognition
  const handleWakeDetected = useCallback(
    (remainderCommand?: string) => {
      stopSpeaking();
      setFloatingOrbDismissed(false);
      if (prefsRef.current.playChimes) {
        playWakeChime();
      }
      if (remainderCommand && remainderCommand.trim().length > 1) {
        executeCommandRef.current(remainderCommand);
      } else {
        setPhase("awake");
        setErrorMessage(null);
      }
    },
    [stopSpeaking]
  );

  const voice = useWakeWordVoice({
    enabled: preferences.backgroundListening,
    phase,
    wakePhrase: preferences.wakePhrase,
    onWakeDetected: handleWakeDetected,
    onFinalCommand: (transcript) => {
      executeCommandRef.current(transcript);
    },
    onInterimTranscript: (text) => {
      setInterimTranscript(text);
    },
  });

  // Primary Orb tap action
  const handleOrbPress = () => {
    stopSpeaking();
    setErrorMessage(null);
    if (phase === "sleeping" || phase === "standby") {
      if (preferences.playChimes) playWakeChime();
      if (!preferences.backgroundListening) {
        setPreferences((p) => ({ ...p, backgroundListening: true }));
      }
      setPhase("awake");
    } else if (phase === "awake") {
      if (preferences.playChimes) playSleepChime();
      setInterimTranscript("");
      setPhase(preferences.backgroundListening ? "standby" : "sleeping");
    } else {
      setPhase(preferences.backgroundListening ? "standby" : "sleeping");
    }
  };

  // Top bar Sleep / Wake CTA
  const handleToggleSleep = () => {
    stopSpeaking();
    if (phase === "sleeping") {
      if (preferences.playChimes) playWakeChime();
      setPreferences((p) => ({ ...p, backgroundListening: true }));
      setPhase("standby");
    } else {
      if (preferences.playChimes) playSleepChime();
      setPhase("sleeping");
    }
  };

  const handleSubmitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedCommand.trim()) return;
    const cmd = typedCommand;
    setTypedCommand("");
    executeCommand(cmd);
  };

  const selectedApp = useMemo(
    () => apps.find((a) => a.id === selectedAppId) || null,
    [apps, selectedAppId]
  );

  const handleRunRoutine = async (routine: VoiceRoutine) => {
    setRoute("assistant");
    for (const cmd of routine.commands) {
      await executeCommand(cmd);
    }
  };

  const navItems: Array<{ id: NavRoute; label: string; icon: React.ReactNode }> = [
    { id: "assistant", label: "Assistant", icon: <Sparkles className="w-5 h-5" /> },
    { id: "apps", label: "Apps", icon: <Grid2X2 className="w-5 h-5" /> },
    { id: "history", label: "History", icon: <Clock className="w-5 h-5" /> },
    { id: "settings", label: "Settings", icon: <SettingsIcon className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A] flex flex-col">
      {/* Top Bar — Strict 3-zone desktop contract, compact sticky mobile bar */}
      <header className="sticky top-0 z-30 h-[56px] md:h-[68px] bg-[#F6F8FB]/85 backdrop-blur-md border-b border-[#E2E8F0]/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setRoute("assistant")}
            className="text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Highbee
          </button>

          {/* Zone 2: Clean single-line text nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === item.id
                    ? "text-[#0F172A]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {item.label}
                {route === item.id && (
                  <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] rounded-full bg-[#2563EB]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary sleep/wake action */}
          <button
            type="button"
            onClick={handleToggleSleep}
            className={`min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              phase === "sleeping"
                ? "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                : "bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] text-[#0F172A]"
            }`}
          >
            {phase === "sleeping" ? (
              <>
                <Mic className="w-3.5 h-3.5" />
                <span>Wake up</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span>Sleep</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:py-10">
        {route === "assistant" && (
          <div className="space-y-8">
            {/* Hero 2-column balanced split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* Dominant Left Focal Anchor: Luminous Acoustic Voice Stage */}
              <section className="lg:col-span-7 rounded-3xl bg-white border border-[#E2E8F0] px-6 py-10 sm:px-10 sm:py-12 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.12)]">
                <div className="text-center max-w-xl mx-auto mb-6">
                  <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#0F172A] [text-wrap:balance]">
                    Hands-free control for every app on your phone
                  </h1>
                  <p className="mt-2.5 text-sm sm:text-[15px] text-[#64748B] leading-relaxed">
                    Say “{preferences.wakePhrase}, go to my WhatsApp and text Hosea hi” or tap the orb to speak.
                  </p>
                  {contacts.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setRoute("apps")}
                      className="mt-2 inline-flex items-center text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Import or add your real phone contacts in Apps to message them directly
                    </button>
                  )}
                </div>

                {/* Animated Luminous Orb */}
                <div className="py-4 sm:py-6">
                  <VoiceOrb
                    phase={phase}
                    audioLevel={audioLevel}
                    wakePhrase={preferences.wakePhrase}
                    onPress={handleOrbPress}
                  />
                </div>

                {/* Live interim transcript readout */}
                {interimTranscript && (
                  <p className="anim-rise-in text-center text-base font-medium text-[#1D4ED8] mt-1 mb-2 px-4">
                    “{interimTranscript}”
                  </p>
                )}

                {/* Honest error alert (when mic or Gemini API returns an error) */}
                {(errorMessage || voice.error) && (
                  <div className="anim-rise-in mt-3 max-w-lg mx-auto rounded-xl bg-[#FDECEC] px-4 py-3 text-xs text-[#991B1B] text-center">
                    {errorMessage || voice.error}
                  </div>
                )}

                {/* Silent typed fallback / instant command composer */}
                <form
                  onSubmit={handleSubmitTyped}
                  className="mt-7 max-w-xl mx-auto flex items-center gap-2 rounded-2xl bg-[#F6F8FB] border border-[#E2E8F0] p-1.5 pl-4 focus-within:bg-white focus-within:border-[#2563EB] focus-within:ring-4 focus-within:ring-[#2563EB]/10 transition-all"
                >
                  <button
                    type="button"
                    onClick={handleOrbPress}
                    aria-label={phase === "awake" ? "Stop listening" : "Start voice command"}
                    className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                      phase === "awake"
                        ? "bg-[#2563EB] text-white"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {preferences.backgroundListening ? (
                      <Mic className="w-4 h-4" />
                    ) : (
                      <MicOff className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="text"
                    value={typedCommand}
                    onChange={(e) => setTypedCommand(e.target.value)}
                    placeholder={`Speak "${preferences.wakePhrase}" or type a command...`}
                    aria-label="Command input"
                    className="flex-1 min-w-0 bg-transparent text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none py-2"
                  />
                  <button
                    type="submit"
                    disabled={!typedCommand.trim() || phase === "thinking"}
                    aria-label="Send command"
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.2]" />
                  </button>
                </form>

                {/* Live Animated Execution Card */}
                {activeExecution && (
                  <ActionExecutionCard
                    execution={activeExecution}
                    onConfirm={() =>
                      runAnimatedSteps(
                        activeExecution.entryId,
                        activeExecution.rawCommand,
                        activeExecution.plan,
                        {
                          url: activeExecution.deepLinkUrl,
                          label: activeExecution.deepLinkLabel,
                        }
                      )
                    }
                    onCancel={() => {
                      setActiveExecution(null);
                      setPhase(preferences.backgroundListening ? "standby" : "sleeping");
                    }}
                    onDismiss={() => setActiveExecution(null)}
                  />
                )}

                {/* Quick Example Voice Prompts */}
                <div className="mt-7 pt-6 border-t border-[#F1F5F9]">
                  <p className="text-xs font-medium text-[#64748B] text-center mb-3">
                    Try a hands-free command
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {QUICK_VOICE_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => executeCommand(prompt)}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#F6F8FB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] border border-transparent hover:border-[#BFDBFE] text-xs text-[#475569] transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Right Column: Real-Time Phone State */}
              <div className="lg:col-span-5">
                <LivePhonePanel
                  phone={phone}
                  onToggleSetting={(key) =>
                    setPhone((prev) => ({
                      ...prev,
                      device: { ...prev.device, [key]: !prev.device[key] },
                    }))
                  }
                  onSliderChange={(key, value) =>
                    setPhone((prev) => ({
                      ...prev,
                      device: { ...prev.device, [key]: value },
                    }))
                  }
                  onToggleReminder={(id) =>
                    setPhone((prev) => ({
                      ...prev,
                      reminders: prev.reminders.map((r) =>
                        r.id === id ? { ...r, done: !r.done } : r
                      ),
                    }))
                  }
                  onToggleTimer={(id) =>
                    setPhone((prev) => ({
                      ...prev,
                      timers: prev.timers.map((t) =>
                        t.id === id ? { ...t, running: !t.running } : t
                      ),
                    }))
                  }
                  onRemoveTimer={(id) =>
                    setPhone((prev) => ({
                      ...prev,
                      timers: prev.timers.filter((t) => t.id !== id),
                    }))
                  }
                  onToggleMusic={() =>
                    setPhone((prev) => ({
                      ...prev,
                      device: {
                        ...prev.device,
                        nowPlaying: {
                          ...prev.device.nowPlaying,
                          playing: !prev.device.nowPlaying.playing,
                        },
                      },
                    }))
                  }
                  onOpenApp={(appId) => setSelectedAppId(appId)}
                />
              </div>
            </div>

            {/* Quiet full-width Connected Apps summary strip */}
            <section className="rounded-2xl bg-white border border-[#E2E8F0] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  {apps.filter((a) => a.connected).length} phone apps connected
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  WhatsApp · Messages · Telegram · Slack · Gmail · Phone · Calendar · Reminders · Notes · Clock · Spotify · Maps
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoute("apps")}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F6F8FB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] text-xs font-semibold text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage apps &amp; contacts
              </button>
            </section>
          </div>
        )}

        {route === "apps" && (
          <AppsHubView
            apps={apps}
            contacts={contacts}
            routines={routines}
            onSelectApp={(app) => setSelectedAppId(app.id)}
            onToggleAppAutoSend={(appId) =>
              setApps((prev) =>
                prev.map((a) => (a.id === appId ? { ...a, autoSend: !a.autoSend } : a))
              )
            }
            onAddContact={(contact) =>
              setContacts((prev) => [{ ...contact, id: `c-${Date.now()}` }, ...prev])
            }
            onDeleteContact={(id) =>
              setContacts((prev) => prev.filter((c) => c.id !== id))
            }
            onRunCommand={(cmd) => executeCommand(cmd)}
            onRunRoutine={handleRunRoutine}
            onAddRoutine={(routine) =>
              setRoutines((prev) => [{ ...routine, id: `r-${Date.now()}` }, ...prev])
            }
            onDeleteRoutine={(id) =>
              setRoutines((prev) => prev.filter((r) => r.id !== id))
            }
          />
        )}

        {route === "history" && (
          <HistoryView
            history={history}
            onRerun={(cmd) => executeCommand(cmd)}
            onClearHistory={() => setHistory([])}
          />
        )}

        {route === "settings" && (
          <SettingsView
            preferences={preferences}
            speechSupported={voice.supported}
            listenerState={voice.listenerState}
            micPermission={micPermission}
            wakeLockSupported={wakeLockSupported}
            wakeLockActive={wakeLockActive}
            onUpdate={(patch) => setPreferences((prev) => ({ ...prev, ...patch }))}
            onTestVoice={() =>
              speakText(
                `Hi, I'm Highbee. Say ${preferences.wakePhrase} anytime and I'll handle your messages, calls, and daily tasks hands-free.`
              )
            }
            onRestartListener={voice.forceRestart}
          />
        )}
      </main>

      {/* Floating Highbee Orb — slides in smoothly whenever called from any tab or scroll position */}
      <FloatingWakeOrb
        visible={
          !floatingOrbDismissed &&
          (phase === "awake" ||
            phase === "thinking" ||
            phase === "executing" ||
            phase === "speaking") &&
          (route !== "assistant" || scrolledPastOrb)
        }
        phase={phase}
        audioLevel={audioLevel}
        interimTranscript={interimTranscript}
        activeExecution={activeExecution}
        wakePhrase={preferences.wakePhrase}
        onSleep={() => {
          stopSpeaking();
          if (preferences.playChimes) playSleepChime();
          setPhase(preferences.backgroundListening ? "standby" : "sleeping");
        }}
        onDismiss={() => setFloatingOrbDismissed(true)}
      />

      {/* Mobile Fixed Bottom Navigation (compact 60px — combined with 56px header stays well under 15% cap on tall phones) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 backdrop-blur-md border-t border-[#E2E8F0] pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px] items-center">
          {navItems.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  active ? "text-[#2563EB]" : "text-[#64748B]"
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-medium mt-0.5 tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-in App Detail Drawer */}
      {selectedApp && (
        <AppDetailDrawer
          app={selectedApp}
          phone={phone}
          contacts={contacts}
          onClose={() => setSelectedAppId(null)}
          onToggleAutoSend={(appId) =>
            setApps((prev) =>
              prev.map((a) => (a.id === appId ? { ...a, autoSend: !a.autoSend } : a))
            )
          }
          onRunCommand={(cmd) => executeCommand(cmd)}
          onToggleReminder={(id) =>
            setPhone((prev) => ({
              ...prev,
              reminders: prev.reminders.map((r) =>
                r.id === id ? { ...r, done: !r.done } : r
              ),
            }))
          }
        />
      )}
    </div>
  );
}
