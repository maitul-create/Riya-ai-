import { useEffect, useRef } from "react";
import { RotateCcw, Square, Volume2 } from "lucide-react";
import { ChatMessage } from "../types/riya";

interface ChatThreadProps {
  messages: ChatMessage[];
  activeSpeakingId: string | null;
  isBusy: boolean;
  onReplayMessage: (msg: ChatMessage) => void;
  onStopSpeaking: () => void;
  onSelectSuggestion: (text: string) => void;
  onClearChat: () => void;
}

export function ChatThread({
  messages,
  activeSpeakingId,
  isBusy,
  onReplayMessage,
  onStopSpeaking,
  onSelectSuggestion,
  onClearChat,
}: ChatThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isBusy]);

  const latestModelMessage = [...messages]
    .reverse()
    .find((m) => m.role === "model");

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/[0.08]">
        <div>
          <h2 className="font-display text-sm sm:text-base font-semibold text-slate-100">
            Conversation
          </h2>
          <p className="text-xs text-slate-400">
            {messages.length} {messages.length === 1 ? "message" : "messages"}
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="min-h-[44px] px-3 flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 rounded-xl hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
            <h3 className="font-display text-xl font-semibold text-slate-100">
              नमस्ते! मैं रिया हूँ।
            </h3>
            <p className="mt-2 text-sm text-slate-400 max-w-sm leading-relaxed">
              आप मुझसे विज्ञान, कोडिंग, इतिहास, रोज़मर्रा के प्लान या किसी भी विषय पर हिंदी, Hinglish या English में बात कर सकते हैं।
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isModel = msg.role === "model";
            const isThisSpeaking = activeSpeakingId === msg.id;

            return (
              <article
                key={msg.id}
                className={`flex flex-col ${
                  isModel ? "items-start" : "items-end"
                }`}
              >
                <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                  <span className="font-medium text-slate-300">
                    {isModel ? "Riya" : "You"}
                  </span>
                  {isModel && msg.topicTag && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{msg.topicTag}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[11px]">
                    {msg.timestamp}
                  </span>
                </div>

                <div
                  className={`max-w-[90%] sm:max-w-[86%] rounded-2xl px-4 py-3 text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap ${
                    isModel
                      ? "bg-[#141B26] border border-white/[0.08] text-slate-100"
                      : "bg-sky-500/15 border border-sky-400/25 text-slate-100"
                  }`}
                >
                  {msg.text}

                  {isModel && (
                    <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex items-center justify-end">
                      {isThisSpeaking ? (
                        <button
                          type="button"
                          onClick={onStopSpeaking}
                          className="min-h-[40px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
                        >
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>Stop Voice</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onReplayMessage(msg)}
                          className="min-h-[40px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/10 transition-colors cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Listen</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}

        {isBusy && (
          <div className="flex flex-col items-start">
            <div className="text-xs text-slate-400 mb-1.5">Riya</div>
            <div className="bg-[#141B26] border border-white/[0.08] rounded-2xl px-4 py-3 text-sm text-slate-300">
              सोच रही हूँ…
            </div>
          </div>
        )}

        {latestModelMessage?.followUpSuggestions &&
          latestModelMessage.followUpSuggestions.length > 0 &&
          !isBusy && (
            <div className="pt-1 flex flex-wrap gap-2">
              {latestModelMessage.followUpSuggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectSuggestion(suggestion)}
                  className="min-h-[44px] text-left px-3.5 py-2 rounded-xl bg-[#121822] hover:bg-[#192231] border border-white/[0.08] hover:border-sky-400/35 text-xs text-slate-300 hover:text-sky-200 transition-colors cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
