import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ChatThread } from "./components/ChatThread";
import { RiyaOrb } from "./components/RiyaOrb";
import { TopicsSheet } from "./components/TopicsSheet";
import { TopBar } from "./components/TopBar";
import { VoiceSettingsModal } from "./components/VoiceSettingsModal";
import { useRiyaAudio } from "./hooks/useRiyaAudio";
import {
  ChatMessage,
  KnowledgePrompt,
  MobileTab,
  RiyaSettings,
  RiyaState,
} from "./types/riya";

const SETTINGS_STORAGE_KEY = "riya_assistant_settings_v1";
const MESSAGES_STORAGE_KEY = "riya_assistant_messages_v1";

const DEFAULT_SETTINGS: RiyaSettings = {
  mode: "friendly",
  language: "hindi",
  voiceEngine: "gemini-hd",
  voiceCharacter: "Kore",
  autoSpeak: true,
  handsFree: false,
};

function formatNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function loadSettings(): RiyaSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(MESSAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [settings, setSettings] = useState<RiyaSettings>(loadSettings);
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [activeTab, setActiveTab] = useState<MobileTab>("voice");
  const [riyaState, setRiyaState] = useState<RiyaState>("idle");
  const [activeSpeakingId, setActiveSpeakingId] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const riyaStateRef = useRef(riyaState);
  riyaStateRef.current = riyaState;

  const manualStopRef = useRef(false);
  const autoListenTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(
        MESSAGES_STORAGE_KEY,
        JSON.stringify(messages.slice(-30))
      );
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  const handleStopAndSendVoiceRef = useRef<() => Promise<void>>(async () => {});
  const startListeningFlowRef = useRef<() => Promise<void>>(async () => {});

  const {
    audioEnergy,
    frequencyBands,
    isSpeaking,
    ensureAudioContext,
    startRecording,
    stopRecording,
    speak,
    stopPlayback,
  } = useRiyaAudio({
    onSilenceDetected: () => {
      if (riyaStateRef.current === "listening") {
        void handleStopAndSendVoiceRef.current();
      }
    },
    onSpeechEnded: () => {
      setActiveSpeakingId(null);
      setRiyaState("idle");
      if (settingsRef.current.handsFree && !manualStopRef.current) {
        autoListenTimerRef.current = window.setTimeout(() => {
          if (
            settingsRef.current.handsFree &&
            riyaStateRef.current === "idle"
          ) {
            void startListeningFlowRef.current();
          }
        }, 350);
      }
      manualStopRef.current = false;
    },
    onError: (msg) => {
      setErrorBanner(msg);
    },
  });

  useEffect(() => {
    if (isSpeaking) {
      setRiyaState("speaking");
    }
  }, [isSpeaking]);

  useEffect(() => {
    return () => {
      if (autoListenTimerRef.current) {
        window.clearTimeout(autoListenTimerRef.current);
      }
    };
  }, []);

  const speakMessage = useCallback(
    async (msg: ChatMessage, overrideLang?: RiyaSettings["language"]) => {
      setActiveSpeakingId(msg.id);
      setRiyaState("speaking");
      await speak(msg.speechText || msg.text, {
        engine: settingsRef.current.voiceEngine,
        voiceCharacter: settingsRef.current.voiceCharacter,
        language: overrideLang || settingsRef.current.language,
      });
    },
    [speak]
  );

  const sendTextToRiya = useCallback(
    async (
      rawText: string,
      opts: { viaVoice?: boolean; languageOverride?: RiyaSettings["language"] } = {}
    ) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      setErrorBanner(null);
      manualStopRef.current = false;
      const activeLang = opts.languageOverride || settingsRef.current.language;

      const userMessage: ChatMessage = {
        id: `u_${Date.now()}`,
        role: "user",
        text: trimmed,
        timestamp: formatNow(),
        viaVoice: opts.viaVoice,
      };

      const historySnapshot = messagesRef.current.slice(-10).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessages((prev) => [...prev, userMessage]);
      setRiyaState("thinking");

      try {
        const res = await fetch("/api/riya/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            history: historySnapshot,
            mode: settingsRef.current.mode,
            language: activeLang,
          }),
        });

        const data = (await res.json()) as {
          replyText?: string;
          speechText?: string;
          topicTag?: string;
          followUpSuggestions?: string[];
          error?: string;
        };

        if (!res.ok || !data.replyText) {
          throw new Error(data.error || "Riya could not answer right now.");
        }

        const modelMessage: ChatMessage = {
          id: `m_${Date.now()}`,
          role: "model",
          text: data.replyText,
          speechText: data.speechText || data.replyText,
          topicTag: data.topicTag,
          followUpSuggestions: data.followUpSuggestions || [],
          timestamp: formatNow(),
        };

        setMessages((prev) => [...prev, modelMessage]);

        if (settingsRef.current.autoSpeak || opts.viaVoice) {
          await speakMessage(modelMessage, activeLang);
        } else {
          setRiyaState("idle");
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to connect to Riya.";
        setErrorBanner(message);
        setRiyaState("idle");
      }
    },
    [speakMessage]
  );

  const startListeningFlow = useCallback(async () => {
    if (autoListenTimerRef.current) {
      window.clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
    setErrorBanner(null);
    manualStopRef.current = false;
    const started = await startRecording(settingsRef.current.handsFree);
    if (started) {
      setRiyaState("listening");
    } else {
      setRiyaState("idle");
    }
  }, [startRecording]);

  startListeningFlowRef.current = startListeningFlow;

  const handleStopAndSendVoice = useCallback(async () => {
    setRiyaState("transcribing");
    const recorded = await stopRecording();
    if (!recorded) {
      setRiyaState("idle");
      return;
    }

    try {
      const res = await fetch("/api/riya/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: recorded.base64,
          mimeType: recorded.mimeType,
        }),
      });

      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        throw new Error(data.error || "Could not understand audio.");
      }

      await sendTextToRiya(data.text, { viaVoice: true });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Voice transcription failed.";
      setErrorBanner(msg);
      setRiyaState("idle");
    }
  }, [sendTextToRiya, stopRecording]);

  handleStopAndSendVoiceRef.current = handleStopAndSendVoice;

  const handleOrbPress = useCallback(async () => {
    await ensureAudioContext();

    if (riyaState === "listening") {
      await handleStopAndSendVoice();
      return;
    }

    if (riyaState === "speaking") {
      manualStopRef.current = true;
      stopPlayback();
      setActiveSpeakingId(null);
      setRiyaState("idle");
      return;
    }

    if (riyaState === "idle") {
      await startListeningFlow();
    }
  }, [
    ensureAudioContext,
    handleStopAndSendVoice,
    riyaState,
    startListeningFlow,
    stopPlayback,
  ]);

  const handleTextSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || riyaState === "transcribing" || riyaState === "thinking") {
      return;
    }
    await ensureAudioContext();
    const text = inputText;
    setInputText("");
    await sendTextToRiya(text, { viaVoice: false });
  };

  const handleTopicSelect = async (item: KnowledgePrompt) => {
    await ensureAudioContext();
    setSettings((prev) => ({ ...prev, language: item.language }));
    setActiveTab("voice");
    await sendTextToRiya(item.prompt, {
      viaVoice: false,
      languageOverride: item.language,
    });
  };

  const handleToggleHandsFree = async () => {
    await ensureAudioContext();
    const next = !settings.handsFree;
    setSettings((prev) => ({
      ...prev,
      handsFree: next,
      autoSpeak: next ? true : prev.autoSpeak,
    }));
    if (next && riyaState === "idle") {
      await startListeningFlow();
    } else if (!next && riyaState === "listening") {
      manualStopRef.current = true;
      await stopRecording();
      setRiyaState("idle");
    }
  };

  const handleStopSpeaking = () => {
    manualStopRef.current = true;
    stopPlayback();
    setActiveSpeakingId(null);
    setRiyaState("idle");
  };

  const latestRiyaReply = [...messages]
    .reverse()
    .find((m) => m.role === "model");

  const latestUserText = [...messages]
    .reverse()
    .find((m) => m.role === "user");

  const isBusy = riyaState === "transcribing" || riyaState === "thinking";

  const languageLabel =
    settings.language === "hindi"
      ? "हिंदी"
      : settings.language === "hinglish"
      ? "Hinglish"
      : "English";

  const modeLabel =
    settings.mode === "friendly"
      ? "Friendly"
      : settings.mode === "expert"
      ? "Expert"
      : settings.mode === "tutor"
      ? "Tutor"
      : "Planner";

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#090D14] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        handsFree={settings.handsFree}
        onToggleHandsFree={handleToggleHandsFree}
      />

      {errorBanner && (
        <div
          role="alert"
          className="mx-4 mt-3 lg:mx-8 bg-rose-500/12 border border-rose-400/35 text-rose-200 px-4 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-xs sm:text-sm"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="min-h-[36px] px-2.5 rounded-lg text-rose-200 hover:bg-rose-500/20 font-medium shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1 flex flex-col">
        {activeTab === "topics" ? (
          <TopicsSheet onSelectPrompt={handleTopicSelect} />
        ) : (
          <div className="flex-1 w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-0 lg:gap-6 lg:px-8 lg:py-6">
            {/* Voice HUD Stage: shown on mobile 'voice' tab and always on desktop */}
            <section
              aria-label="Riya Voice Stage"
              className={`${
                activeTab === "voice" ? "flex" : "hidden lg:flex"
              } flex-col justify-between items-center px-4 pt-4 pb-24 lg:pb-6 lg:bg-[#0F141D] lg:border lg:border-white/[0.08] lg:rounded-3xl`}
            >
              {/* Unboxed active profile metadata + Settings button */}
              <div className="w-full flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="text-slate-200 font-medium">{languageLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{modeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {settings.voiceEngine === "gemini-hd"
                      ? `Female (${settings.voiceCharacter})`
                      : "Device Voice"}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        autoSpeak: !prev.autoSpeak,
                      }))
                    }
                    aria-label={
                      settings.autoSpeak ? "Mute auto-speak" : "Enable auto-speak"
                    }
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-slate-100 hover:bg-white/[0.06] cursor-pointer"
                  >
                    {settings.autoSpeak ? (
                      <Volume2 className="w-4 h-4 text-sky-400" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-500" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    aria-label="Open voice settings"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-slate-100 hover:bg-white/[0.06] cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Center Interactive Jarvis Orb */}
              <div className="my-4 sm:my-6">
                <RiyaOrb
                  state={riyaState}
                  audioEnergy={audioEnergy}
                  frequencyBands={frequencyBands}
                  onPress={handleOrbPress}
                />
              </div>

              {/* Live Caption Card */}
              <div className="w-full max-w-lg">
                <div className="bg-[#131A24] border border-white/[0.08] rounded-2xl p-4">
                  {latestUserText && (
                    <p className="text-xs text-slate-400 truncate mb-1.5">
                      You: {latestUserText.text}
                    </p>
                  )}
                  <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed line-clamp-4">
                    {riyaState === "listening"
                      ? "बोलिए, मैं सुन रही हूँ…"
                      : riyaState === "transcribing"
                      ? "आपकी आवाज़ समझ रही हूँ…"
                      : riyaState === "thinking"
                      ? "जवाब तैयार कर रही हूँ…"
                      : latestRiyaReply
                      ? latestRiyaReply.text
                      : "नमस्ते! मैं रिया हूँ — आपकी फ्रेंडली और स्मार्ट AI दोस्त। माइक पर टैप करें और हिंदी या English में कुछ भी पूछें।"}
                  </p>

                  {latestRiyaReply?.followUpSuggestions &&
                    latestRiyaReply.followUpSuggestions.length > 0 &&
                    riyaState === "idle" && (
                      <div className="mt-3 pt-3 border-t border-white/[0.06] flex flex-wrap gap-2">
                        {latestRiyaReply.followUpSuggestions.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => sendTextToRiya(s)}
                            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1A2230] hover:bg-[#222C3E] border border-white/[0.08] text-xs text-sky-200 text-left cursor-pointer transition-colors"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            </section>

            {/* Chat Transcript & Desktop Text Composer: mobile 'chat' tab + desktop right column */}
            <section
              aria-label="Conversation History"
              className={`${
                activeTab === "chat" ? "flex" : "hidden lg:flex"
              } flex-col h-[calc(100vh-8.5rem)] lg:h-[calc(100vh-6.5rem)] bg-[#0F141D] lg:border lg:border-white/[0.08] lg:rounded-3xl overflow-hidden`}
            >
              <ChatThread
                messages={messages}
                activeSpeakingId={activeSpeakingId}
                isBusy={isBusy}
                onReplayMessage={(msg) => speakMessage(msg)}
                onStopSpeaking={handleStopSpeaking}
                onSelectSuggestion={(text) => sendTextToRiya(text)}
                onClearChat={() => {
                  handleStopSpeaking();
                  setMessages([]);
                }}
              />

              {/* Desktop inline composer */}
              <form
                onSubmit={handleTextSubmit}
                className="hidden lg:flex items-center gap-2 p-3 border-t border-white/[0.08] bg-[#111722]"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Ask Riya in Hindi, Hinglish, or English..."
                  className="flex-1 min-h-[44px] bg-[#171F2C] border border-white/[0.08] focus:border-sky-400/50 rounded-xl px-4 text-sm text-slate-100 placeholder:text-slate-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || isBusy}
                  aria-label="Send message"
                  className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-medium text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </form>
            </section>
          </div>
        )}
      </main>

      {/* Mobile Sticky Bottom Thumb Dock (compact <= 64px + safe area to respect 15% cap) */}
      {activeTab !== "topics" && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#090D14]/95 backdrop-blur-md border-t border-white/[0.08] px-3 py-2 pb-safe">
          <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOrbPress}
              disabled={isBusy}
              aria-label={
                riyaState === "listening"
                  ? "Stop listening and send"
                  : riyaState === "speaking"
                  ? "Stop speaking"
                  : "Tap to speak"
              }
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer border ${
                riyaState === "listening"
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-300"
                  : riyaState === "speaking"
                  ? "bg-sky-500/20 border-sky-400/50 text-sky-300"
                  : "bg-[#151C28] border-white/[0.1] text-sky-300"
              }`}
            >
              {riyaState === "listening" || riyaState === "speaking" ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="रिया से हिंदी या English में पूछें…"
              className="flex-1 min-h-[44px] bg-[#141B26] border border-white/[0.08] focus:border-sky-400/50 rounded-xl px-3.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none"
            />

            {inputText.trim() ? (
              <button
                type="submit"
                disabled={isBusy}
                aria-label="Send message"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Voice and language settings"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#151C28] border border-white/[0.08] text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>
      )}

      <VoiceSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
      />
    </div>
  );
}
