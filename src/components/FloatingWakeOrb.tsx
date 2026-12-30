import { Check, ExternalLink, Loader2, X } from "lucide-react";
import type { ActiveExecution, AssistantPhase } from "../types/assistant";
import { AppIconBadge } from "./AppIcon";

interface FloatingWakeOrbProps {
  visible: boolean;
  phase: AssistantPhase;
  audioLevel: number;
  interimTranscript: string;
  activeExecution: ActiveExecution | null;
  wakePhrase: string;
  onSleep: () => void;
  onDismiss: () => void;
}

export function FloatingWakeOrb({
  visible,
  phase,
  audioLevel,
  interimTranscript,
  activeExecution,
  wakePhrase,
  onSleep,
  onDismiss,
}: FloatingWakeOrbProps) {
  if (!visible) return null;

  const clampedLevel = Math.min(1, Math.max(0, audioLevel));
  const orbScale =
    phase === "awake"
      ? 1 + clampedLevel * 0.22
      : phase === "speaking"
        ? 1.06 + clampedLevel * 0.1
        : 1;

  const barMultipliers = [0.45, 0.78, 1.0, 0.74, 0.42];

  const statusText =
    phase === "awake"
      ? "Listening..."
      : phase === "thinking"
        ? "Understanding..."
        : phase === "executing"
          ? `Running in ${activeExecution?.plan.appName || "app"}...`
          : phase === "speaking"
            ? activeExecution?.plan.spokenReply || "Speaking reply..."
            : `Say "${wakePhrase}" anytime`;

  return (
    <div
      className="fixed inset-x-0 bottom-[72px] md:bottom-8 z-50 flex justify-center px-4 pointer-events-none"
      role="status"
      aria-live="polite"
      aria-label="Highbee active orb"
    >
      <div className="anim-rise-in pointer-events-auto relative w-full max-w-md rounded-[28px] bg-white/95 backdrop-blur-2xl border border-[#DCE6F7] shadow-[0_28px_80px_-24px_rgba(37,99,235,0.28),0_8px_24px_-12px_rgba(15,23,42,0.12)] px-5 py-4">
        {/* Top Row: Luminous Highbee Orb + Name + Status + Close */}
        <div className="flex items-center gap-4">
          {/* Mini Reactive Porcelain Highbee Orb */}
          <button
            type="button"
            onClick={onSleep}
            aria-label="Put Highbee to sleep"
            className="relative flex items-center justify-center w-16 h-16 shrink-0 rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/25 cursor-pointer"
          >
            <span
              className="absolute inset-0 rounded-full anim-ripple pointer-events-none"
              style={{
                border: "1.5px solid rgba(37,99,235,0.24)",
              }}
              aria-hidden="true"
            />
            <span
              className="relative flex items-center justify-center w-14 h-14 rounded-full transition-transform duration-150"
              style={{
                transform: `scale(${orbScale})`,
                background:
                  phase === "executing"
                    ? "linear-gradient(145deg, #FFFFFF 0%, #CCFBF1 58%, #BAE6FD 100%)"
                    : "linear-gradient(145deg, #FFFFFF 0%, #DBEAFE 52%, #CCFBF1 100%)",
                boxShadow:
                  "0 12px 28px -8px rgba(37,99,235,0.34), inset 0 2px 10px rgba(255,255,255,0.95)",
              }}
            >
              {phase === "thinking" ? (
                <Loader2 className="w-5 h-5 text-[#2563EB] animate-spin" />
              ) : (
                <span className="flex items-center gap-1 h-6">
                  {barMultipliers.map((mult, idx) => (
                    <span
                      key={idx}
                      className="block w-1 rounded-full origin-center"
                      style={{
                        height: "20px",
                        background:
                          phase === "executing"
                            ? "linear-gradient(180deg, #0D9488 0%, #2563EB 100%)"
                            : "linear-gradient(180deg, #1D4ED8 0%, #38BDF8 100%)",
                        animation:
                          phase === "awake" && clampedLevel > 0.1
                            ? "none"
                            : `vela-wave-bar ${phase === "speaking" ? "0.8s" : "1.1s"} ease-in-out ${idx * 0.09}s infinite`,
                        transform:
                          phase === "awake" && clampedLevel > 0.1
                            ? `scaleY(${Math.min(1, Math.max(0.28, clampedLevel * mult * 1.4))})`
                            : undefined,
                      }}
                    />
                  ))}
                </span>
              )}
            </span>
          </button>

          {/* Identity & Live Speech Text */}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-[17px] font-semibold tracking-tight text-[#0F172A]">
                Highbee
              </span>
              <span className="text-xs text-[#2563EB] font-medium truncate">
                {phase === "awake"
                  ? "Awake"
                  : phase === "thinking"
                    ? "Thinking"
                    : phase === "executing"
                      ? "Acting"
                      : "Speaking"}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[#475569] leading-snug line-clamp-2">
              {interimTranscript ? `“${interimTranscript}”` : statusText}
            </p>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide Highbee orb"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline compact action status when executing or completed */}
        {activeExecution && (phase === "executing" || phase === "speaking") && (
          <div className="mt-3 pt-3 border-t border-[#EDF1F7] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <AppIconBadge appId={activeExecution.plan.appId} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F172A] truncate">
                  {activeExecution.plan.appName}
                  {activeExecution.plan.recipient ? ` · ${activeExecution.plan.recipient}` : ""}
                </p>
                <p className="text-[11px] text-[#64748B] truncate inline-flex items-center gap-1">
                  {activeExecution.completed && (
                    <Check className="w-3 h-3 text-[#15803D] stroke-[2.5] shrink-0" />
                  )}
                  <span>
                    {activeExecution.completed
                      ? activeExecution.plan.message
                        ? `Sent “${activeExecution.plan.message}”`
                        : "Done"
                      : activeExecution.plan.steps[activeExecution.currentStepIndex] ||
                        "Working..."}
                  </span>
                </p>
              </div>
            </div>

            {activeExecution.deepLinkUrl && activeExecution.completed && (
              <a
                href={activeExecution.deepLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[11px] font-medium text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
