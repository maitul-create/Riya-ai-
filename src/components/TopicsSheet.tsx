import { ArrowUpRight } from "lucide-react";
import { KNOWLEDGE_PROMPTS } from "../data/knowledgePrompts";
import { KnowledgePrompt } from "../types/riya";

interface TopicsSheetProps {
  onSelectPrompt: (item: KnowledgePrompt) => void;
}

export function TopicsSheet({ onSelectPrompt }: TopicsSheetProps) {
  return (
    <section className="max-w-5xl mx-auto px-4 py-6 sm:px-6 lg:px-8 pb-28">
      <div className="mb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-100 tracking-tight text-balance">
          Ask Riya Anything
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-400 max-w-2xl">
          Tap any topic below and Riya will explain it clearly in warm, friendly Hindi, Hinglish, or English.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-4">
        {KNOWLEDGE_PROMPTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectPrompt(item)}
            className="group text-left bg-[#131922] hover:bg-[#171F2B] border border-white/[0.08] hover:border-sky-400/35 rounded-2xl p-5 transition-colors cursor-pointer min-h-[44px] flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>{item.category}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{item.language}</span>
              </div>
              <h2 className="mt-2 font-display text-base sm:text-lg font-semibold text-slate-100 group-hover:text-sky-300 transition-colors">
                {item.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400 line-clamp-2 leading-relaxed">
                {item.prompt}
              </p>
            </div>

            <div className="flex items-center justify-end text-xs font-medium text-sky-400">
              <span>Ask Riya</span>
              <ArrowUpRight className="w-4 h-4 ml-1" />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
