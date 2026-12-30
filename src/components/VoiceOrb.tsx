import { Mic, Moon, Volume2 } from "lucide-react";
import type { AssistantPhase } from "../types/assistant";

interface VoiceOrbProps {
  phase: AssistantPhase;
  audioLevel: number;
  wakePhrase: string;
  onPress: () => void;
}

const PHASE_COPY: Record<
  AssistantPhase,
  { title: string; subtitle: string; ringLabel: string }
> = {
  sleeping: {
    title: "Resting",
    subtitle: "Tap the orb or turn on listening",
    ringLabel: "Sleep",
  },
  standby: {
    title: "Listening in background",
    subtitle: "Say your wake phrase anytime",
    ringLabel: "Standby",
  },
  awake: {
    title: "I'm listening",
    subtitle: "Speak your command naturally",
    ringLabel: "Listening",
  },
  thinking: {
    title: "Understanding request",
    subtitle: "Planning the best app action",
    ringLabel: "Processing",
  },
  executing: {
    title: "Running on your phone",
    subtitle: "Completing steps hands-free",
    ringLabel: "Executing",
  },
  speaking: {
    title: "Speaking reply",
    subtitle: "Ready for your next command",
    ringLabel: "Speaking",
  },
};

export function VoiceOrb({
  phase,
  audioLevel,
  wakePhrase,
  onPress,
}: VoiceOrbProps) {
  const clampedLevel = Math.min(1, Math.max(0, audioLevel));
  const reactiveScale =
    phase === "awake"
      ? 1 + clampedLevel * 0.16
      : phase === "standby"
        ? 1 + clampedLevel * 0.08
        : phase === "speaking"
          ? 1.04 + clampedLevel * 0.09
          : 1;

  const isQuiet = phase === "sleeping";
  const isEngaged =
    phase === "awake" ||
    phase === "thinking" ||
    phase === "executing" ||
    phase === "speaking";

  const barCount = 9;
  const barMultipliers = [0.45, 0.7, 0.92, 1.0, 0.88, 1.0, 0.82, 0.62, 0.42];

  const meta = PHASE_COPY[phase];

  return (
    <div className="flex flex-col items-center justify-center select-none">
      {/* Interactive Acoustic Orb Stage */}
      <button
        type="button"
        onClick={onPress}
        aria-label={
          isQuiet
            ? "Wake Highbee assistant"
            : phase === "awake"
              ? "Pause listening"
              : "Trigger Highbee voice listening"
        }
        className="group relative flex items-center justify-center w-[228px] h-[228px] sm:w-[256px] sm:h-[256px] rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/25 cursor-pointer"
      >
        {/* Outermost diffuse alabaster-azure aura */}
        <div
          className={`absolute inset-0 rounded-full transition-opacity duration-500 ${
            isQuiet
              ? "opacity-35 anim-breathe-sleep"
              : isEngaged
                ? "opacity-100 anim-bloom-active"
                : "opacity-75 anim-breathe-standby"
          }`}
          style={{
            background: isQuiet
              ? "radial-gradient(circle, rgba(148,163,184,0.20) 0%, rgba(226,232,240,0.08) 58%, transparent 74%)"
              : phase === "executing"
                ? "radial-gradient(circle, rgba(20,184,166,0.24) 0%, rgba(56,189,248,0.14) 52%, transparent 74%)"
                : phase === "speaking"
                  ? "radial-gradient(circle, rgba(37,99,235,0.26) 0%, rgba(45,212,191,0.14) 54%, transparent 74%)"
                  : "radial-gradient(circle, rgba(37,99,235,0.24) 0%, rgba(56,189,248,0.16) 50%, transparent 74%)",
          }}
        />

        {/* Expanding concentric ripples during awake, thinking, executing, speaking */}
        {(phase === "awake" || phase === "speaking" || phase === "executing") && (
          <>
            <span
              className="absolute inset-6 rounded-full border border-[#2563EB]/20 anim-ripple pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="absolute inset-6 rounded-full border border-[#38BDF8]/25 anim-ripple-delayed pointer-events-none"
              aria-hidden="true"
            />
          </>
        )}

        {/* Delicate orbital harmonic ring */}
        <svg
          className={`absolute inset-3 w-[calc(100%-24px)] h-[calc(100%-24px)] pointer-events-none transition-opacity duration-500 ${
            isQuiet ? "opacity-35" : "opacity-85 anim-orbit-slow"
          }`}
          viewBox="0 0 220 220"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="velaRingGrad" x1="0" y1="0" x2="220" y2="220" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isQuiet ? "#94A3B8" : "#2563EB"} stopOpacity="0.45" />
              <stop offset="50%" stopColor={isQuiet ? "#CBD5E1" : "#38BDF8"} stopOpacity="0.18" />
              <stop offset="100%" stopColor={isQuiet ? "#94A3B8" : "#2DD4BF"} stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <circle
            cx="110"
            cy="110"
            r="102"
            stroke="url(#velaRingGrad)"
            strokeWidth={phase === "thinking" ? "2" : "1.25"}
            strokeDasharray={phase === "thinking" ? "44 20" : "110 18 28 18"}
            strokeLinecap="round"
          />
        </svg>

        {/* Secondary counter-rotating delicate arc when actively working */}
        {(phase === "awake" || phase === "thinking" || phase === "executing") && (
          <svg
            className="absolute inset-7 w-[calc(100%-56px)] h-[calc(100%-56px)] pointer-events-none anim-orbit-reverse opacity-75"
            viewBox="0 0 180 180"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="90"
              cy="90"
              r="84"
              stroke={phase === "executing" ? "#14B8A6" : "#60A5FA"}
              strokeWidth="1.5"
              strokeDasharray="36 68"
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Reactive core porcelain-glass sphere */}
        <div
          className="relative flex items-center justify-center w-[132px] h-[132px] sm:w-[148px] sm:h-[148px] rounded-full transition-transform duration-150 ease-out"
          style={{
            transform: `scale(${reactiveScale})`,
            background: isQuiet
              ? "linear-gradient(145deg, #FFFFFF 0%, #EEF2F7 65%, #E2E8F0 100%)"
              : phase === "executing"
                ? "linear-gradient(145deg, #FFFFFF 0%, #E6FFFA 42%, #CCFBF1 78%, #E0F2FE 100%)"
                : phase === "awake" || phase === "speaking"
                  ? "linear-gradient(145deg, #FFFFFF 0%, #EFF6FF 38%, #DBEAFE 72%, #CCFBF1 100%)"
                  : "linear-gradient(145deg, #FFFFFF 0%, #F0F7FF 52%, #E0EEFF 100%)",
            boxShadow: isQuiet
              ? "0 18px 40px -18px rgba(15, 23, 42, 0.14), inset 0 2px 10px rgba(255, 255, 255, 0.9)"
              : "0 24px 56px -18px rgba(37, 99, 235, 0.28), 0 8px 24px -10px rgba(56, 189, 248, 0.24), inset 0 2px 14px rgba(255, 255, 255, 0.95)",
          }}
        >
          {/* Specular pearl highlight */}
          <div
            className="absolute top-3 left-5 right-5 h-10 rounded-full opacity-80 pointer-events-none"
            style={{
              background:
                "linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 100%)",
            }}
          />

          {/* Inner luminous core visual based on phase */}
          {isQuiet ? (
            <div className="relative flex flex-col items-center justify-center text-[#64748B] group-hover:text-[#0F172A] transition-colors">
              <Moon className="w-8 h-8 stroke-[1.6]" />
            </div>
          ) : phase === "awake" || phase === "speaking" || phase === "standby" ? (
            <div className="relative flex items-center justify-center gap-1.5 h-12">
              {barMultipliers.map((mult, idx) => {
                const liveAmp =
                  phase === "awake"
                    ? Math.max(0.24, clampedLevel * mult * 1.45)
                    : phase === "speaking"
                      ? Math.max(0.32, mult * 0.92)
                      : 0.22 + clampedLevel * mult * 0.7;
                const shouldAnimateCss =
                  phase === "speaking" || (phase === "awake" && clampedLevel < 0.08);
                return (
                  <span
                    key={idx}
                    className="block w-1.5 rounded-full transition-transform duration-100 origin-center"
                    style={{
                      height: "36px",
                      background:
                        phase === "speaking"
                          ? "linear-gradient(180deg, #2563EB 0%, #0D9488 100%)"
                          : "linear-gradient(180deg, #1D4ED8 0%, #38BDF8 100%)",
                      transform: shouldAnimateCss ? undefined : `scaleY(${Math.min(1, liveAmp)})`,
                      animation: shouldAnimateCss
                        ? `vela-wave-bar ${phase === "speaking" ? "0.9s" : "1.25s"} ease-in-out ${idx * 0.08}s infinite`
                        : "none",
                      opacity: phase === "standby" ? 0.62 : 0.94,
                    }}
                  />
                );
              })}
            </div>
          ) : phase === "thinking" ? (
            <div className="relative flex items-center justify-center gap-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-full bg-[#2563EB]"
                  style={{
                    animation: `vela-breathe-standby 1s ease-in-out ${i * 0.16}s infinite`,
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="relative flex flex-col items-center justify-center gap-1.5 text-[#0F766E]">
              <div className="flex items-center gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-2 h-6 rounded-full bg-[#0D9488]"
                    style={{
                      animation: `vela-wave-bar 0.72s ease-in-out ${i * 0.12}s infinite`,
                    }}
                  />
                ))}
              </div>
              <Volume2 className="sr-only" />
              <Mic className="sr-only" />
            </div>
          )}
        </div>
      </button>

      {/* Clean unboxed typographic phase readout */}
      <div className="mt-5 text-center max-w-sm px-4">
        <p className="font-display text-xl font-semibold tracking-tight text-[#0F172A]">
          Highbee
        </p>
        <p className="mt-0.5 text-[15px] font-medium text-[#2563EB] transition-opacity duration-200">
          {meta.title}
        </p>
        <p className="mt-1 text-sm text-[#64748B]">
          {phase === "standby"
            ? `Say "${wakePhrase}" to wake Highbee hands-free`
            : meta.subtitle}
        </p>
      </div>
    </div>
  );
}
