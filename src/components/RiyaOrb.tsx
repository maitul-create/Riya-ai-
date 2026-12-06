import { Mic, Square, Volume2 } from "lucide-react";
import { RiyaState } from "../types/riya";

interface RiyaOrbProps {
  state: RiyaState;
  audioEnergy: number;
  frequencyBands: number[];
  onPress: () => void;
}

export function RiyaOrb({
  state,
  audioEnergy,
  frequencyBands,
  onPress,
}: RiyaOrbProps) {
  const isListening = state === "listening";
  const isSpeaking = state === "speaking";
  const isBusy = state === "transcribing" || state === "thinking";

  const coreScale = 1 + audioEnergy * 0.14;

  const ringColor = isListening
    ? "rgba(245, 158, 11, 0.85)"
    : isSpeaking
    ? "rgba(56, 189, 248, 0.9)"
    : isBusy
    ? "rgba(148, 163, 184, 0.7)"
    : "rgba(56, 189, 248, 0.45)";

  const stateHint =
    state === "listening"
      ? "Listening — tap to send"
      : state === "transcribing"
      ? "Understanding your voice..."
      : state === "thinking"
      ? "Riya is thinking..."
      : state === "speaking"
      ? "Riya is speaking — tap to pause"
      : "Tap to talk to Riya";

  return (
    <div className="flex flex-col items-center justify-center select-none">
      <div className="relative w-60 h-60 sm:w-72 sm:h-72 flex items-center justify-center">
        {/* Radial acoustic visualizer SVG */}
        <svg
          viewBox="0 0 280 280"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Outer precision degree ring */}
          <circle
            cx="140"
            cy="140"
            r="128"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
          />

          {/* Calibrated segmented arc */}
          <circle
            cx="140"
            cy="140"
            r="116"
            fill="none"
            stroke={ringColor}
            strokeWidth="1.5"
            strokeDasharray="18 10 4 10"
            style={{
              transformOrigin: "140px 140px",
              transition: "stroke 200ms ease",
              animation: isBusy
                ? "spin 3.2s linear infinite"
                : isListening || isSpeaking
                ? "spin 14s linear infinite"
                : "spin 36s linear infinite",
            }}
          />

          {/* Inner counter-rotating arc */}
          <circle
            cx="140"
            cy="140"
            r="96"
            fill="none"
            stroke={
              isListening
                ? "rgba(251, 191, 36, 0.35)"
                : "rgba(56, 189, 248, 0.25)"
            }
            strokeWidth="1.25"
            strokeDasharray="42 22"
            style={{
              transformOrigin: "140px 140px",
              animation: isBusy
                ? "spin 2.2s linear infinite reverse"
                : "spin 24s linear infinite reverse",
            }}
          />

          {/* 24 radial frequency bars */}
          {frequencyBands.map((band, index) => {
            const angle = (index / 24) * 360;
            const baseHeight = isListening || isSpeaking ? 6 + band * 26 : isBusy ? 8 : 4;
            const barColor = isListening
              ? "rgba(251, 191, 36, 0.85)"
              : "rgba(56, 189, 248, 0.85)";
            return (
              <line
                key={index}
                x1="140"
                y1={140 - 76}
                x2="140"
                y2={140 - 76 - baseHeight}
                stroke={barColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                transform={`rotate(${angle} 140 140)`}
                style={{
                  opacity: isListening || isSpeaking ? 0.35 + band * 0.65 : 0.22,
                }}
              />
            );
          })}
        </svg>

        {/* Interactive Arc-Core Center Button */}
        <button
          type="button"
          onClick={onPress}
          disabled={isBusy}
          aria-label={stateHint}
          style={{ transform: `scale(${coreScale})` }}
          className={`relative z-10 w-32 h-32 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center transition-transform duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 disabled:cursor-wait ${
            isListening
              ? "bg-amber-500/15 border border-amber-400/60 shadow-[0_0_48px_rgba(245,158,11,0.22)]"
              : isSpeaking
              ? "bg-sky-500/15 border border-sky-400/60 shadow-[0_0_48px_rgba(56,189,248,0.24)]"
              : isBusy
              ? "bg-[#151C28] border border-white/15"
              : "bg-[#121822] border border-sky-400/30 hover:border-sky-400/60 shadow-[0_0_36px_rgba(56,189,248,0.12)] active:scale-95"
          }`}
        >
          {isListening ? (
            <Square className="w-7 h-7 text-amber-300 fill-amber-300/30" />
          ) : isSpeaking ? (
            <Volume2 className="w-8 h-8 text-sky-300" />
          ) : (
            <Mic
              className={`w-8 h-8 ${
                isBusy ? "text-slate-400" : "text-sky-300"
              }`}
            />
          )}
          <span className="mt-1.5 font-display text-sm font-semibold tracking-wide text-slate-100">
            रिया · Riya
          </span>
        </button>
      </div>

      <p className="mt-2 text-xs sm:text-sm text-slate-400 font-medium tracking-wide text-center">
        {stateHint}
      </p>
    </div>
  );
}
