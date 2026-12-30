import { useCallback, useEffect, useRef, useState } from "react";
import type { AssistantPhase } from "../types/assistant";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type ListenerState =
  | "active"
  | "restarting"
  | "awaiting_gesture"
  | "blocked"
  | "unsupported"
  | "off";

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

// Phonetic aliases browsers commonly transcribe when someone calls "Highbee"
const HIGHBEE_PHONETIC_VARIANTS = [
  "hey highbee",
  "hey high bee",
  "hey hi bee",
  "hey hybee",
  "hey hibee",
  "hey high b",
  "hey hi b",
  "hey hi be",
  "hey ibee",
  "highbee",
  "high bee",
  "hi bee",
  "hybee",
  "hibee",
  "high b",
  "hi b",
  "hi be",
  "hi-bee",
  "high-bee",
  "highby",
  "hybe",
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildWakeCandidates(wakePhrase: string): string[] {
  const clean = wakePhrase.toLowerCase().trim();
  const base = clean.replace(/^(hey|hi|ok|okay)\s+/i, "").trim();

  const set = new Set<string>();
  if (clean.length >= 2) set.add(clean);
  if (base.length >= 2) {
    set.add(base);
    set.add(`hey ${base}`);
    set.add(`hi ${base}`);
    set.add(`ok ${base}`);
  }

  // Always include Highbee phonetic matches when the configured name is Highbee-like
  if (
    !base ||
    base.includes("high") ||
    base.includes("hi b") ||
    base.includes("hyb") ||
    base.includes("hib") ||
    base.includes("bee")
  ) {
    for (const alias of HIGHBEE_PHONETIC_VARIANTS) {
      set.add(alias);
    }
  }

  // Sort longest phrases first so "hey highbee" matches before "highbee"
  return Array.from(set).sort((a, b) => b.length - a.length);
}

export function extractAfterWakePhrase(
  text: string,
  wakePhrase: string
): { matched: boolean; matchedPhrase: string; remainder: string } {
  const normalized = text.trim();
  if (!normalized) {
    return { matched: false, matchedPhrase: "", remainder: "" };
  }

  const candidates = buildWakeCandidates(wakePhrase);
  for (const candidate of candidates) {
    // Word-boundary friendly regex so "highbee" doesn't collide with unrelated substrings
    const pattern = new RegExp(`(?:^|[\\s,.;:!?])(${escapeRegex(candidate)})(?=$|[\\s,.;:!?-])`, "i");
    const match = pattern.exec(normalized);
    if (match && match.index !== undefined) {
      const startOfPhrase = match.index + match[0].indexOf(match[1]);
      const endOfPhrase = startOfPhrase + match[1].length;
      const remainder = normalized
        .slice(endOfPhrase)
        .replace(/^[\s,.:;!?-]+/, "")
        .trim();
      return { matched: true, matchedPhrase: match[1], remainder };
    }
  }

  return { matched: false, matchedPhrase: "", remainder: "" };
}

interface UseWakeWordVoiceOptions {
  enabled: boolean;
  phase: AssistantPhase;
  wakePhrase: string;
  onWakeDetected: (remainderCommand?: string) => void;
  onFinalCommand: (transcript: string) => void;
  onInterimTranscript: (text: string) => void;
}

export function useWakeWordVoice({
  enabled,
  phase,
  wakePhrase,
  onWakeDetected,
  onFinalCommand,
  onInterimTranscript,
}: UseWakeWordVoiceOptions) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isActive, setIsActive] = useState(false);
  const [listenerState, setListenerState] = useState<ListenerState>(() =>
    getSpeechRecognitionCtor() ? (enabled ? "restarting" : "off") : "unsupported"
  );
  const [error, setError] = useState<string | null>(null);

  const phaseRef = useRef(phase);
  const wakeRef = useRef(wakePhrase);
  const onWakeRef = useRef(onWakeDetected);
  const onCommandRef = useRef(onFinalCommand);
  const onInterimRef = useRef(onInterimTranscript);
  const enabledRef = useRef(enabled);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const watchdogRef = useRef<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const retryCountRef = useRef<number>(0);
  const manualStopRef = useRef(false);
  const runningRef = useRef(false);
  const lastWakeTriggerRef = useRef<number>(0);

  phaseRef.current = phase;
  wakeRef.current = wakePhrase;
  onWakeRef.current = onWakeDetected;
  onCommandRef.current = onFinalCommand;
  onInterimRef.current = onInterimTranscript;
  enabledRef.current = enabled;

  const stop = useCallback(() => {
    manualStopRef.current = true;
    runningRef.current = false;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (watchdogRef.current !== null) {
      window.clearInterval(watchdogRef.current);
      watchdogRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsActive(false);
  }, []);

  useEffect(() => {
    if (!supported) {
      setListenerState("unsupported");
      return;
    }
    if (!enabled) {
      stop();
      setListenerState("off");
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    manualStopRef.current = false;
    retryCountRef.current = 0;
    setError(null);

    const scheduleRestart = (delayMs?: number) => {
      if (manualStopRef.current || !enabledRef.current) return;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }
      const backoff =
        delayMs ?? Math.min(2800, 260 * Math.pow(1.45, Math.min(retryCountRef.current, 6)));
      setListenerState("restarting");
      restartTimerRef.current = window.setTimeout(() => {
        startInstance();
      }, backoff);
    };

    const startInstance = () => {
      if (manualStopRef.current || !enabledRef.current || runningRef.current) return;

      // Clean up any stale instance first
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.maxAlternatives = 3;

      rec.onstart = () => {
        runningRef.current = true;
        retryCountRef.current = 0;
        lastActivityRef.current = Date.now();
        setIsActive(true);
        setListenerState("active");
        setError(null);
      };

      rec.onresult = (event) => {
        lastActivityRef.current = Date.now();
        const currentPhase = phaseRef.current;

        // Avoid transcribing Highbee's own spoken replies or mid-execution state
        if (currentPhase === "speaking" || currentPhase === "thinking" || currentPhase === "executing") {
          return;
        }

        let interim = "";
        let finalChunk = "";
        const altTexts: string[] = [];

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const primary = result[0]?.transcript || "";
          if (result.isFinal) {
            finalChunk += `${primary} `;
          } else {
            interim += primary;
          }
          // Check alternate hypotheses for better Highbee wake accuracy
          for (let a = 0; a < result.length; a += 1) {
            const alt = result[a]?.transcript;
            if (alt) altTexts.push(alt);
          }
        }

        const cleanInterim = interim.trim();
        const cleanFinal = finalChunk.trim();

        if (currentPhase === "standby" || currentPhase === "sleeping") {
          const probes = [cleanFinal, cleanInterim, ...altTexts].filter(Boolean);
          for (const probe of probes) {
            const check = extractAfterWakePhrase(probe, wakeRef.current);
            if (check.matched) {
              const now = Date.now();
              // Debounce duplicate wake hits across interim + final chunks
              if (now - lastWakeTriggerRef.current < 900 && !check.remainder) {
                return;
              }
              lastWakeTriggerRef.current = now;

              if (cleanFinal && check.remainder.length >= 2) {
                onWakeRef.current(check.remainder);
              } else {
                onWakeRef.current(undefined);
              }
              return;
            }
          }
          return;
        }

        if (currentPhase === "awake") {
          if (cleanInterim) {
            onInterimRef.current(cleanInterim);
          }
          if (cleanFinal) {
            const stripped = extractAfterWakePhrase(cleanFinal, wakeRef.current);
            const commandToSend =
              stripped.matched && stripped.remainder ? stripped.remainder : cleanFinal;
            onInterimRef.current("");
            if (commandToSend.trim().length > 0) {
              onCommandRef.current(commandToSend.trim());
            }
          }
        }
      };

      rec.onerror = (event) => {
        runningRef.current = false;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setError("Microphone permission is blocked. Enable it in your browser settings.");
          setListenerState("blocked");
          manualStopRef.current = true;
          setIsActive(false);
          return;
        }
        if (event.error === "audio-capture") {
          setError("No microphone detected. Check your device audio input.");
          retryCountRef.current += 1;
          scheduleRestart(1800);
          return;
        }
        if (event.error === "no-speech" || event.error === "aborted") {
          return;
        }
        retryCountRef.current += 1;
        setError(`Background listener reconnecting (${event.error})`);
      };

      rec.onend = () => {
        runningRef.current = false;
        setIsActive(false);
        if (!manualStopRef.current && enabledRef.current) {
          scheduleRestart(240);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch (err) {
        runningRef.current = false;
        if (err instanceof Error && err.name === "NotAllowedError") {
          setListenerState("awaiting_gesture");
        } else {
          retryCountRef.current += 1;
          scheduleRestart(600);
        }
      }
    };

    // Start immediately on load
    startInstance();

    // Watchdog: recycle stuck recognition sessions every 20 seconds of silence
    watchdogRef.current = window.setInterval(() => {
      if (manualStopRef.current || !enabledRef.current) return;
      if (!runningRef.current) {
        startInstance();
        return;
      }
      const idleMs = Date.now() - lastActivityRef.current;
      // Some mobile browsers silently stop emitting results after ~45s
      if (idleMs > 45000 && (phaseRef.current === "standby" || phaseRef.current === "sleeping")) {
        lastActivityRef.current = Date.now();
        try {
          recognitionRef.current?.stop();
        } catch {
          scheduleRestart(300);
        }
      }
    }, 15000);

    // Resume seamlessly when user taps page, returns from another app, or regains network
    const handleUnlockOrResume = () => {
      if (manualStopRef.current || !enabledRef.current) return;
      if (document.visibilityState === "visible" && !runningRef.current) {
        retryCountRef.current = 0;
        startInstance();
      }
    };

    window.addEventListener("pointerdown", handleUnlockOrResume, { passive: true });
    window.addEventListener("keydown", handleUnlockOrResume, { passive: true });
    window.addEventListener("online", handleUnlockOrResume);
    document.addEventListener("visibilitychange", handleUnlockOrResume);

    return () => {
      window.removeEventListener("pointerdown", handleUnlockOrResume);
      window.removeEventListener("keydown", handleUnlockOrResume);
      window.removeEventListener("online", handleUnlockOrResume);
      document.removeEventListener("visibilitychange", handleUnlockOrResume);
      stop();
    };
  }, [enabled, supported, stop]);

  const forceRestart = useCallback(() => {
    if (!supported || !enabled) return;
    stop();
    manualStopRef.current = false;
    window.setTimeout(() => {
      if (enabledRef.current && !runningRef.current) {
        setListenerState("restarting");
        window.dispatchEvent(new Event("online"));
      }
    }, 150);
  }, [enabled, supported, stop]);

  return {
    supported,
    isActive,
    listenerState,
    error,
    forceRestart,
  };
}
