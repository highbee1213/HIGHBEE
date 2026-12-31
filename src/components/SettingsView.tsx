import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import type { AssistantPreferences } from "../types/assistant";

import type { ListenerState } from "../hooks/useWakeWordVoice";
import { NativeCompanionPanel } from "./NativeCompanionPanel";

interface SettingsViewProps {
  preferences: AssistantPreferences;
  speechSupported: boolean;
  listenerState: ListenerState;
  micPermission: "unknown" | "granted" | "denied";
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  onUpdate: (patch: Partial<AssistantPreferences>) => void;
  onTestVoice: () => void;
  onRestartListener: () => void;
}

const VOICE_OPTIONS: Array<{ id: AssistantPreferences["voiceName"]; label: string; note: string }> = [
  { id: "Kore", label: "Kore", note: "Warm and composed" },
  { id: "Zephyr", label: "Zephyr", note: "Light and airy" },
  { id: "Puck", label: "Puck", note: "Bright and brisk" },
  { id: "Charon", label: "Charon", note: "Deep and calm" },
  { id: "Fenrir", label: "Fenrir", note: "Clear and grounded" },
];

const WAKE_PRESETS = ["Hey Highbee", "Highbee", "Hi Bee", "Wake up"];

const LISTENER_STATE_LABELS: Record<ListenerState, string> = {
  active: "Listening continuously",
  restarting: "Reconnecting...",
  awaiting_gesture: "Tap anywhere to unlock",
  blocked: "Microphone blocked",
  unsupported: "Unavailable in this browser",
  off: "Paused",
};

function ToggleRow({
  title,
  description,
  checked,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="py-4 flex items-center justify-between gap-6">
      <div>
        <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative w-12 h-7 rounded-full transition-colors duration-200 shrink-0 cursor-pointer ${
          checked ? "bg-[#2563EB]" : "bg-[#CBD5E1]"
        }`}
      >
        <span
          className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsView({
  preferences,
  speechSupported,
  listenerState,
  micPermission,
  wakeLockSupported,
  wakeLockActive,
  onUpdate,
  onTestVoice,
  onRestartListener,
}: SettingsViewProps) {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("highbee_theme_mode") === "dark";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle("highbee-dark", darkMode);
    try {
      window.localStorage.setItem("highbee_theme_mode", darkMode ? "dark" : "light");
    } catch {
      // ignore storage restriction
    }
  }, [darkMode]);

  return (
    <div className="anim-rise-in space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A]">
          Voice &amp; standby settings
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Customize your wake phrase, sleep-wake timing, background listening, and spoken voice.
        </p>
      </div>

      {/* My phone connection */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Your phone &amp; real app handoff</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="owner-name-input" className="block text-xs font-medium text-[#475569] mb-1.5">
              Your name
            </label>
            <input
              id="owner-name-input"
              type="text"
              placeholder="e.g. Hosea, Sam, Alex..."
              value={preferences.ownerName}
              onChange={(e) => onUpdate({ ownerName: e.target.value })}
              className="w-full max-w-sm min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>

          <div className="divide-y divide-[#F1F5F9]">
            <ToggleRow
              title="Open directly in my phone's apps"
              description="Automatically launch your real WhatsApp, Messages, Phone dialer, Mail, Maps, or Spotify pre-filled with your message when you speak a command."
              checked={preferences.autoOpenNativeApps}
              onToggle={() => onUpdate({ autoOpenNativeApps: !preferences.autoOpenNativeApps })}
            />
          </div>
        </div>
      </section>

      {/* Wake phrase & sleep-wake */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Wake word &amp; sleep-wake</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="wake-phrase-input" className="block text-xs font-medium text-[#475569] mb-1.5">
              Custom wake phrase
            </label>
            <input
              id="wake-phrase-input"
              type="text"
              value={preferences.wakePhrase}
              onChange={(e) => onUpdate({ wakePhrase: e.target.value })}
              className="w-full max-w-sm min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {WAKE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdate({ wakePhrase: preset })}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    preferences.wakePhrase === preset
                      ? "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]"
                      : "bg-[#F6F8FB] text-[#475569] hover:bg-[#EDF1F7]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 divide-y divide-[#F1F5F9]">
            <ToggleRow
              title="Background listening"
              description="Keep the microphone listening softly so you can wake Highbee anytime while the app is open."
              checked={preferences.backgroundListening}
              onToggle={() => onUpdate({ backgroundListening: !preferences.backgroundListening })}
            />
            <ToggleRow
              title="Keep screen awake"
              description="Use Screen Wake Lock on supported phones so standby stays responsive on your desk or car mount."
              checked={preferences.keepScreenAwake}
              onToggle={() => onUpdate({ keepScreenAwake: !preferences.keepScreenAwake })}
            />
            <ToggleRow
              title="Automatic hands-free execution"
              description="Send messages and execute commands immediately without asking for screen confirmation."
              checked={preferences.autoSendAll}
              onToggle={() => onUpdate({ autoSendAll: !preferences.autoSendAll })}
            />
          </div>

          <div className="pt-2">
            <p className="text-xs font-medium text-[#475569] mb-2">Return to sleep after idle</p>
            <div className="inline-flex items-center gap-1 p-1 bg-[#EDF1F7] rounded-xl">
              {[
                { label: "15s", value: 15 },
                { label: "30s", value: 30 },
                { label: "60s", value: 60 },
                { label: "Stay awake", value: 0 },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdate({ autoSleepSeconds: opt.value })}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    preferences.autoSleepSeconds === opt.value
                      ? "bg-white text-[#0F172A] shadow-sm"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Voice synthesis */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Spoken replies &amp; chimes</h2>
          <button
            type="button"
            onClick={onTestVoice}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Preview voice</span>
          </button>
        </div>

        <div className="mt-3 divide-y divide-[#F1F5F9]">
          <ToggleRow
            title="Speak confirmations aloud"
            description="Have Highbee read short confirmations after executing each command."
            checked={preferences.speakReplies}
            onToggle={() => onUpdate({ speakReplies: !preferences.speakReplies })}
          />
          <ToggleRow
            title="Studio natural voice"
            description="Use high-clarity cloud voice synthesis with instant browser fallback."
            checked={preferences.useGeminiVoice}
            onToggle={() => onUpdate({ useGeminiVoice: !preferences.useGeminiVoice })}
          />
          <ToggleRow
            title="Wake &amp; completion chimes"
            description="Play gentle tones when waking, finishing an action, or going to sleep."
            checked={preferences.playChimes}
            onToggle={() => onUpdate({ playChimes: !preferences.playChimes })}
          />
        </div>

        <div className="mt-4 pt-4 border-t border-[#F1F5F9]">
          <p className="text-xs font-medium text-[#475569] mb-2.5">Assistant voice</p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {VOICE_OPTIONS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onUpdate({ voiceName: v.id })}
                className={`p-3 rounded-xl text-left transition-colors cursor-pointer ${
                  preferences.voiceName === v.id
                    ? "bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]"
                    : "bg-[#F6F8FB] border border-transparent text-[#0F172A] hover:bg-[#EDF1F7]"
                }`}
              >
                <p className="text-xs font-semibold">{v.label}</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">{v.note}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities & real phone handoff */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Background engine &amp; phone handoff</h2>
          {speechSupported && preferences.backgroundListening && (
            <button
              type="button"
              onClick={onRestartListener}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F6F8FB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] text-xs font-medium text-[#475569] transition-colors whitespace-nowrap cursor-pointer"
            >
              Reconnect mic
            </button>
          )}
        </div>
        <div className="mt-4 divide-y divide-[#F1F5F9] text-sm">
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#475569]">Wake-word listener</span>
            <span className="font-medium text-[#0F172A]">
              {LISTENER_STATE_LABELS[listenerState]}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#475569]">Browser speech recognition</span>
            <span className="font-medium text-[#0F172A]">
              {speechSupported ? "Supported" : "Unavailable (use text bar)"}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#475569]">Microphone access</span>
            <span className="font-medium text-[#0F172A] capitalize">
              {micPermission === "unknown" ? "Prompt on listen" : micPermission}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#475569]">Screen Wake Lock</span>
            <span className="font-medium text-[#0F172A]">
              {!wakeLockSupported
                ? "Not supported in this browser"
                : wakeLockActive
                  ? "Keeping screen active"
                  : "Standby"}
            </span>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-[#F1F5F9]">
          <ToggleRow
            title="Dark theme"
            description="Switch between HIGHBEE's signature light theme and a low-glare dark interface."
            checked={darkMode}
            onToggle={() => setDarkMode((prev) => !prev)}
          />
        </div>
        <p className="mt-2 pt-4 border-t border-[#F1F5F9] text-xs text-[#64748B] leading-relaxed">
          <strong className="text-[#0F172A]">Platform capabilities:</strong>{" "}
          This web app runs directly in desktop and mobile browsers, launching your real WhatsApp,
          Messages, Phone, Mail, Maps, and Spotify apps pre-filled. For OS-level app discovery,
          Accessibility confirmation, foreground wake-word listening on Android, or native Siri App
          Intents on iPhone/iPad, download the standalone native projects below. Created by{" "}
          <strong>Lukman Ibrahim Olayiwola</strong>, founder of{" "}
          <strong>HIGHBEENETROX Innovation</strong>.
        </p>
      </section>

      <NativeCompanionPanel />
    </div>
  );
}
