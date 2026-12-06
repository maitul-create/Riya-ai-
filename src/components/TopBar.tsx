import { MobileTab } from "../types/riya";

interface TopBarProps {
  activeTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  handsFree: boolean;
  onToggleHandsFree: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  handsFree,
  onToggleHandsFree,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-13 bg-[#090D14]/90 backdrop-blur-md border-b border-white/[0.08] px-4 lg:px-8 flex items-center justify-between gap-4 lg:gap-8">
      {/* Zone 1: Single-line Brand Wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectTab("voice");
        }}
        className="font-display text-lg font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
      >
        Riya
      </a>

      {/* Zone 2: Clean single-line navigation tabs */}
      <nav aria-label="Primary Views" className="flex items-center gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => onSelectTab("voice")}
          className={`lg:hidden min-h-[44px] px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === "voice"
              ? "text-sky-400 underline underline-offset-8 decoration-2"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Voice
        </button>
        <button
          type="button"
          onClick={() => onSelectTab("chat")}
          className={`lg:hidden min-h-[44px] px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === "chat"
              ? "text-sky-400 underline underline-offset-8 decoration-2"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => onSelectTab("voice")}
          className={`hidden lg:inline-flex items-center min-h-[44px] px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab !== "topics"
              ? "text-sky-400 underline underline-offset-8 decoration-2"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Assistant
        </button>
        <button
          type="button"
          onClick={() => onSelectTab("topics")}
          className={`min-h-[44px] px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === "topics"
              ? "text-sky-400 underline underline-offset-8 decoration-2"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Topics
        </button>
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleHandsFree}
          aria-pressed={handsFree}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
            handsFree
              ? "bg-amber-500/15 text-amber-300 border-amber-400/40"
              : "bg-[#141A24] text-slate-200 border-white/[0.1] hover:bg-[#1A2230]"
          }`}
        >
          {handsFree ? "Hands-Free On" : "Hands-Free"}
        </button>
      </div>
    </header>
  );
}
