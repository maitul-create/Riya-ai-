import { X } from "lucide-react";
import {
  AssistantMode,
  LanguageMode,
  RiyaSettings,
  VoiceCharacter,
  VoiceEngine,
} from "../types/riya";

interface VoiceSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: RiyaSettings;
  onChange: (next: RiyaSettings) => void;
}

const LANGUAGES: { value: LanguageMode; label: string }[] = [
  { value: "hindi", label: "हिंदी (Hindi)" },
  { value: "hinglish", label: "Hinglish" },
  { value: "english", label: "English" },
];

const MODES: { value: AssistantMode; label: string; hint: string }[] = [
  { value: "friendly", label: "Friendly", hint: "Warm, cheerful everyday companion" },
  { value: "expert", label: "Deep Expert", hint: "Thorough technical & scientific depth" },
  { value: "tutor", label: "Study Tutor", hint: "Step-by-step teaching with analogies" },
  { value: "planner", label: "Planner", hint: "Schedules, tasks & clear action plans" },
];

const ENGINES: { value: VoiceEngine; label: string; hint: string }[] = [
  {
    value: "gemini-hd",
    label: "Gemini Female HD",
    hint: "Natural studio-grade female Hindi speech",
  },
  {
    value: "device-hi",
    label: "Device Hindi Voice",
    hint: "Instant built-in phone Hindi voice (offline)",
  },
];

const VOICES: { value: VoiceCharacter; label: string }[] = [
  { value: "Kore", label: "Kore · Warm & Soft" },
  { value: "Zephyr", label: "Zephyr · Bright & Crisp" },
];

export function VoiceSettingsModal({
  open,
  onClose,
  settings,
  onChange,
}: VoiceSettingsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Riya Voice and Assistant Settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#111620] border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-h-[88vh] overflow-y-auto pb-safe"
      >
        <div className="w-10 h-1.5 bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Riya Voice & Style
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize how Riya thinks and speaks with you
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Language */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Spoken & Reply Language
            </label>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.value}
                  type="button"
                  onClick={() => onChange({ ...settings, language: lang.value })}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                    settings.language === lang.value
                      ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                      : "bg-[#171E2B] text-slate-300 border-white/[0.06] hover:bg-[#1C2535]"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Personality Mode */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Knowledge Personality
            </label>
            <div className="grid grid-cols-2 gap-2">
              {MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => onChange({ ...settings, mode: m.value })}
                  className={`min-h-[44px] text-left px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer border ${
                    settings.mode === m.value
                      ? "bg-sky-500/20 text-sky-100 border-sky-400/50"
                      : "bg-[#171E2B] text-slate-300 border-white/[0.06] hover:bg-[#1C2535]"
                  }`}
                >
                  <div className="text-xs font-semibold">{m.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                    {m.hint}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Voice Engine */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Female Hindi Voice Engine
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ENGINES.map((eng) => (
                <button
                  key={eng.value}
                  type="button"
                  onClick={() => onChange({ ...settings, voiceEngine: eng.value })}
                  className={`min-h-[44px] text-left px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer border ${
                    settings.voiceEngine === eng.value
                      ? "bg-amber-500/15 text-amber-100 border-amber-400/50"
                      : "bg-[#171E2B] text-slate-300 border-white/[0.06] hover:bg-[#1C2535]"
                  }`}
                >
                  <div className="text-xs font-semibold">{eng.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {eng.hint}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Voice Character when Gemini HD is active */}
          {settings.voiceEngine === "gemini-hd" && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">
                Riya Voice Tone
              </label>
              <div className="grid grid-cols-2 gap-2">
                {VOICES.map((v) => (
                  <button
                    key={v.value}
                    type="button"
                    onClick={() => onChange({ ...settings, voiceCharacter: v.value })}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                      settings.voiceCharacter === v.value
                        ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                        : "bg-[#171E2B] text-slate-300 border-white/[0.06] hover:bg-[#1C2535]"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Auto-speak toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
            <div>
              <div className="text-sm font-medium text-slate-200">
                Auto-Speak Replies
              </div>
              <div className="text-xs text-slate-400">
                Riya speaks answers automatically in Hindi voice
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoSpeak}
              onClick={() =>
                onChange({ ...settings, autoSpeak: !settings.autoSpeak })
              }
              className={`min-h-[44px] px-4 rounded-xl text-xs font-medium cursor-pointer border transition-colors ${
                settings.autoSpeak
                  ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                  : "bg-[#171E2B] text-slate-400 border-white/[0.08]"
              }`}
            >
              {settings.autoSpeak ? "On" : "Off"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
