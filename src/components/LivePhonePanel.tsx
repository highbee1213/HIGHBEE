import {
  Bluetooth,
  Check,
  Flashlight,
  Moon,
  Pause,
  Play,
  Sun,
  Volume2,
  Wifi,
  X,
} from "lucide-react";
import type { PhoneAppId, PhoneState } from "../types/assistant";
import { formatRelativeTime, formatTimerSeconds } from "../data/defaults";
import { AppIconBadge } from "./AppIcon";

interface LivePhonePanelProps {
  phone: PhoneState;
  onToggleSetting: (key: "wifi" | "bluetooth" | "dnd" | "flashlight") => void;
  onSliderChange: (key: "brightness" | "volume", value: number) => void;
  onToggleReminder: (id: string) => void;
  onToggleTimer: (id: string) => void;
  onRemoveTimer: (id: string) => void;
  onToggleMusic: () => void;
  onOpenApp: (appId: PhoneAppId) => void;
}

export function LivePhonePanel({
  phone,
  onToggleSetting,
  onSliderChange,
  onToggleReminder,
  onToggleTimer,
  onRemoveTimer,
  onToggleMusic,
  onOpenApp,
}: LivePhonePanelProps) {
  const recentMessages = [...phone.messages].slice(0, 3);
  const openReminders = phone.reminders.slice(0, 3);

  const toggles: Array<{
    key: "wifi" | "bluetooth" | "dnd" | "flashlight";
    label: string;
    icon: React.ReactNode;
    active: boolean;
  }> = [
    { key: "wifi", label: "Wi-Fi", icon: <Wifi className="w-4 h-4" />, active: phone.device.wifi },
    {
      key: "bluetooth",
      label: "Bluetooth",
      icon: <Bluetooth className="w-4 h-4" />,
      active: phone.device.bluetooth,
    },
    { key: "dnd", label: "Focus", icon: <Moon className="w-4 h-4" />, active: phone.device.dnd },
    {
      key: "flashlight",
      label: "Flashlight",
      icon: <Flashlight className="w-4 h-4" />,
      active: phone.device.flashlight,
    },
  ];

  return (
    <aside className="flex flex-col gap-5">
      {/* Live Active Timers (appears cleanly when timers exist) */}
      {phone.timers.length > 0 && (
        <section className="anim-rise-in rounded-2xl bg-white p-5 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-[#0F172A]">Active timers</h2>
            <button
              type="button"
              onClick={() => onOpenApp("clock")}
              className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              Open Clock
            </button>
          </div>
          <div className="space-y-3">
            {phone.timers.map((timer) => {
              const progress =
                timer.totalSeconds > 0
                  ? Math.max(0, Math.min(100, (timer.remainingSeconds / timer.totalSeconds) * 100))
                  : 0;
              return (
                <div key={timer.id} className="rounded-xl bg-[#F6F8FB] p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[#64748B] truncate">{timer.label}</p>
                      <p className="font-mono text-2xl font-medium tracking-tight text-[#0F172A] tabular-nums">
                        {formatTimerSeconds(timer.remainingSeconds)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleTimer(timer.id)}
                        aria-label={timer.running ? "Pause timer" : "Resume timer"}
                        className="w-9 h-9 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                      >
                        {timer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTimer(timer.id)}
                        aria-label="Cancel timer"
                        className="w-9 h-9 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#DC2626] transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick Device Controls */}
      <section className="rounded-2xl bg-white p-5 border border-[#E2E8F0]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Phone controls</h2>
          <button
            type="button"
            onClick={() => onOpenApp("settings")}
            className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors whitespace-nowrap"
          >
            All settings
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {toggles.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggleSetting(item.key)}
              className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-left text-xs font-medium transition-all duration-200 cursor-pointer ${
                item.active
                  ? "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]"
                  : "bg-[#F6F8FB] text-[#475569] border border-transparent hover:bg-[#EDF1F7]"
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate flex-1">{item.label}</span>
              <span className="text-[11px] opacity-75">{item.active ? "On" : "Off"}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t border-[#F1F5F9] space-y-3">
          <label className="flex items-center gap-3 text-xs text-[#64748B]">
            <Sun className="w-4 h-4 shrink-0 text-[#64748B]" />
            <input
              type="range"
              min={10}
              max={100}
              value={phone.device.brightness}
              onChange={(e) => onSliderChange("brightness", Number(e.target.value))}
              aria-label="Screen brightness"
              className="flex-1 accent-[#2563EB] h-1.5 cursor-pointer"
            />
            <span className="w-8 text-right font-mono tabular-nums text-[#0F172A]">
              {phone.device.brightness}%
            </span>
          </label>
          <label className="flex items-center gap-3 text-xs text-[#64748B]">
            <Volume2 className="w-4 h-4 shrink-0 text-[#64748B]" />
            <input
              type="range"
              min={0}
              max={100}
              value={phone.device.volume}
              onChange={(e) => onSliderChange("volume", Number(e.target.value))}
              aria-label="Assistant volume"
              className="flex-1 accent-[#2563EB] h-1.5 cursor-pointer"
            />
            <span className="w-8 text-right font-mono tabular-nums text-[#0F172A]">
              {phone.device.volume}%
            </span>
          </label>
        </div>

        {/* Now Playing micro row */}
        <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AppIconBadge appId="spotify" size="sm" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F172A] truncate">
                {phone.device.nowPlaying.track}
              </p>
              <p className="text-[11px] text-[#64748B] truncate">
                {phone.device.nowPlaying.artist}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={phone.device.nowPlaying.playing ? "Pause music" : "Play music"}
            className="w-9 h-9 rounded-full bg-[#F6F8FB] hover:bg-[#EFF6FF] hover:text-[#2563EB] flex items-center justify-center text-[#0F172A] transition-colors shrink-0"
          >
            {phone.device.nowPlaying.playing ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 ml-0.5" />
            )}
          </button>
        </div>
      </section>

      {/* Recent Messages */}
      <section className="rounded-2xl bg-white p-5 border border-[#E2E8F0]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Recent messages</h2>
          <button
            type="button"
            onClick={() => onOpenApp("whatsapp")}
            className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            View threads
          </button>
        </div>
        <div className="divide-y divide-[#F1F5F9]">
          {recentMessages.length === 0 ? (
            <p className="py-3 text-xs text-[#64748B] leading-relaxed">
              No messages sent yet. Say “Hey Highbee, go to my WhatsApp and text Hosea hi” to start.
            </p>
          ) : (
            recentMessages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => onOpenApp(msg.appId)}
                className="w-full py-3 first:pt-1 last:pb-1 flex items-start gap-3 text-left hover:bg-[#F8FAFC] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
              >
                <AppIconBadge appId={msg.appId} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A] truncate">
                      {msg.contactName}
                    </span>
                    <span className="text-[11px] text-[#94A3B8] shrink-0">
                      {formatRelativeTime(msg.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] truncate mt-0.5">
                    {msg.direction === "outgoing" ? "You: " : ""}
                    {msg.body}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Reminders */}
      <section className="rounded-2xl bg-white p-5 border border-[#E2E8F0]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Reminders</h2>
          <button
            type="button"
            onClick={() => onOpenApp("reminders")}
            className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors whitespace-nowrap"
          >
            See all
          </button>
        </div>
        <div className="space-y-2.5">
          {openReminders.length === 0 ? (
            <p className="py-2 text-xs text-[#64748B]">
              No reminders yet. Say “Remind me to buy milk at 6pm”.
            </p>
          ) : (
            openReminders.map((rem) => (
              <button
                key={rem.id}
                type="button"
                onClick={() => onToggleReminder(rem.id)}
                className="w-full flex items-start gap-3 text-left group py-1 cursor-pointer"
              >
                <span
                  className={`mt-0.5 w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    rem.done
                      ? "bg-[#2563EB] border-[#2563EB] text-white"
                      : "border-[#CBD5E1] group-hover:border-[#2563EB]"
                  }`}
                >
                  {rem.done && <Check className="w-3 h-3 stroke-[2.5]" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-medium truncate ${
                      rem.done ? "line-through text-[#94A3B8]" : "text-[#0F172A]"
                    }`}
                  >
                    {rem.title}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{rem.when}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </section>
    </aside>
  );
}
