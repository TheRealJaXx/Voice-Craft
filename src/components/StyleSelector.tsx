import React from "react";
import { VOICE_STYLES } from "../data/voices";
import {
  Mic,
  Smile,
  Moon,
  BookOpen,
  Briefcase,
  Film,
  Radio,
  Heart,
  Wand2,
  Eye,
} from "lucide-react";

interface StyleSelectorProps {
  selectedStyleId: string;
  onSelectStyle: (styleId: string) => void;
}

const STYLE_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Mic,
  Smile,
  Moon,
  BookOpen,
  Briefcase,
  Film,
  Radio,
  Heart,
  Eye,
};

export const StyleSelector: React.FC<StyleSelectorProps> = ({
  selectedStyleId,
  onSelectStyle,
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
          <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
          <span>Expression & Emotional Cadence</span>
        </label>
        <span className="text-[11px] text-neutral-400">Prosody Tuning</span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none no-scrollbar">
        {VOICE_STYLES.map((st) => {
          const isSelected = selectedStyleId === st.id;
          const IconComponent = STYLE_ICON_MAP[st.iconName] || Mic;

          return (
            <button
              key={st.id}
              id={`style-chip-${st.id}`}
              type="button"
              onClick={() => onSelectStyle(st.id)}
              className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                isSelected
                  ? "bg-indigo-600 text-white border-indigo-400 shadow-sm shadow-indigo-600/40"
                  : "bg-neutral-900/80 border-neutral-800 text-neutral-300 hover:bg-neutral-800 hover:text-white"
              }`}
            >
              <IconComponent className="w-3.5 h-3.5" />
              <span>{st.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
