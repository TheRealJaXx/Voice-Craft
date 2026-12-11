import React from "react";
import { PRESET_TEMPLATES } from "../data/voices";
import { PresetTemplate } from "../types";
import { Sparkles, BookOpen, Radio, Bot, Film, HeartHandshake, Eye } from "lucide-react";

interface TemplatePickerProps {
  onSelectTemplate: (template: PresetTemplate) => void;
}

const TEMPLATE_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Sparkles,
  BookOpen,
  Radio,
  Bot,
  Film,
  HeartHandshake,
  Eye,
};

export const TemplatePicker: React.FC<TemplatePickerProps> = ({ onSelectTemplate }) => {
  return (
    <div className="space-y-3 text-left">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Curated Natural Speech Presets</span>
          </h3>
          <p className="text-[11px] text-neutral-400">
            One-tap studio scripts crafted to demonstrate rich human inflections
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PRESET_TEMPLATES.map((tmpl) => {
          const IconComp = TEMPLATE_ICON_MAP[tmpl.icon] || Sparkles;

          return (
            <div
              key={tmpl.id}
              id={`template-card-${tmpl.id}`}
              onClick={() => onSelectTemplate(tmpl)}
              className="p-3.5 rounded-2xl bg-neutral-900/80 hover:bg-neutral-800/90 border border-neutral-800 hover:border-neutral-700 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                      <IconComp className="w-3.5 h-3.5" />
                    </div>
                    <h4 className="text-xs font-bold text-neutral-200 group-hover:text-indigo-300 transition-colors">
                      {tmpl.title}
                    </h4>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 font-medium">
                    {tmpl.category}
                  </span>
                </div>

                <p className="text-[11px] text-neutral-400 mb-2 leading-relaxed">
                  {tmpl.description}
                </p>

                <p className="text-xs text-neutral-300 italic line-clamp-2 bg-neutral-950/60 p-2 rounded-lg border border-neutral-900">
                  "{tmpl.text}"
                </p>
              </div>

              <div className="mt-3 pt-2 border-t border-neutral-800/60 flex items-center justify-between text-[11px] text-neutral-400">
                <span className="flex items-center gap-1 text-indigo-400 font-medium">
                  Voice: {tmpl.suggestedVoice}
                </span>
                <span className="text-[10px] text-neutral-500 capitalize">
                  Style: {tmpl.suggestedStyle}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
