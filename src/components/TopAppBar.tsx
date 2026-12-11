import React from "react";
import { AudioWaveform, Sparkles, Info, HelpCircle } from "lucide-react";

interface TopAppBarProps {
  onOpenInfo: () => void;
  savedCount: number;
  onOpenLibrary: () => void;
}

export const TopAppBar: React.FC<TopAppBarProps> = ({
  onOpenInfo,
  savedCount,
  onOpenLibrary,
}) => {
  return (
    <header className="px-4 py-3 bg-neutral-900/90 backdrop-blur-md border-b border-neutral-800 flex items-center justify-between z-20 shrink-0">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white">
          <AudioWaveform className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <h1 className="text-base font-bold text-neutral-100 tracking-tight">
              Natural Voice
            </h1>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase tracking-wider">
              Studio
            </span>
          </div>
          <p className="text-[11px] text-neutral-400 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-400 inline" />
            <span>Human-like Expressive Speech</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          id="topbar-library-badge-btn"
          onClick={onOpenLibrary}
          className="relative px-2.5 py-1.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 text-neutral-300 text-xs font-medium border border-neutral-700/60 flex items-center gap-1.5 transition-colors cursor-pointer"
          title="View Saved Voices"
        >
          <span>Saved</span>
          {savedCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-indigo-500 text-white text-[10px] font-bold">
              {savedCount}
            </span>
          )}
        </button>

        <button
          id="topbar-info-btn"
          onClick={onOpenInfo}
          className="w-8 h-8 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 flex items-center justify-center border border-neutral-700/60 transition-colors cursor-pointer"
          title="About Natural Voice Synthesis"
        >
          <Info className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
