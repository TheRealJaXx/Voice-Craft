import React, { useState } from "react";
import { ScriptFeelAnalysis } from "../types";
import {
  Sparkles,
  Headphones,
  Check,
  X,
  Volume2,
  Sliders,
  AudioWaveform,
  UserCheck,
  Flame,
  ArrowRight,
} from "lucide-react";

interface ScriptFeelCardProps {
  analysis: ScriptFeelAnalysis;
  onApplySettings: (suggested: {
    voice: string;
    style: string;
    rate: number;
    pitch: number;
    personality: string;
  }) => void;
  onQuickPreviewFeel: () => void;
  onClose: () => void;
  isGenerating: boolean;
}

export const ScriptFeelCard: React.FC<ScriptFeelCardProps> = ({
  analysis,
  onApplySettings,
  onQuickPreviewFeel,
  onClose,
  isGenerating,
}) => {
  const [hasApplied, setHasApplied] = useState(false);

  const handleApply = () => {
    onApplySettings({
      voice: analysis.suggestedVoice,
      style: analysis.suggestedStyle,
      rate: analysis.suggestedRate,
      pitch: analysis.suggestedPitch,
      personality: analysis.suggestedPersonality,
    });
    setHasApplied(true);
    setTimeout(() => setHasApplied(false), 3000);
  };

  return (
    <div
      id="script-feel-analysis-card"
      className="p-4 rounded-3xl bg-neutral-900 border border-indigo-500/40 shadow-xl shadow-indigo-950/30 text-left space-y-3.5 relative overflow-hidden animate-fadeIn"
    >
      {/* Decorative ambient gradient backdrop */}
      <div className="absolute -top-12 -right-12 w-44 h-44 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 border-b border-neutral-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center text-white shadow-md shadow-indigo-600/30">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Script Sonic Vibe
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold border border-indigo-500/30">
                Acoustic Analysis
              </span>
            </div>
            <p className="text-[11px] text-neutral-400">
              AI director's acoustic reading of your script
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          title="Dismiss analysis"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mood & Genre Badges */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-500/20 to-rose-500/20 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center gap-1.5">
          <Flame className="w-3 h-3 text-amber-400" />
          <span>{analysis.mood}</span>
        </div>

        <span className="px-2 py-0.5 rounded-lg bg-neutral-800/80 text-neutral-300 text-[11px] font-medium border border-neutral-700/60">
          {analysis.genre}
        </span>

        <span className="px-2 py-0.5 rounded-lg bg-neutral-800/80 text-neutral-400 text-[11px] font-medium border border-neutral-700/60">
          Cadence: {analysis.pacing}
        </span>
      </div>

      {/* How it Should Sound (Feel Summary) */}
      <div className="p-3 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1">
          <AudioWaveform className="w-3 h-3" />
          <span>How It Should Sound</span>
        </span>
        <p className="text-xs text-neutral-200 leading-relaxed italic">
          "{analysis.feelSummary}"
        </p>
      </div>

      {/* Directorial Acoustic Cues */}
      <div className="text-xs text-neutral-300 space-y-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
          <Sliders className="w-3 h-3 text-purple-400" />
          <span>Prosody & Acoustic Directing Notes</span>
        </span>
        <p className="text-[11px] text-neutral-300 leading-relaxed bg-neutral-950/40 p-2 rounded-xl border border-neutral-800/50">
          {analysis.acousticNotes}
        </p>
      </div>

      {/* Key Moments if available */}
      {analysis.keyMoments && analysis.keyMoments.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
            Script Delivery Cues
          </span>
          <div className="space-y-1.5">
            {analysis.keyMoments.slice(0, 2).map((km, idx) => (
              <div
                key={idx}
                className="text-[11px] p-2 rounded-xl bg-neutral-950/60 border border-neutral-800/80 flex flex-col gap-0.5"
              >
                <span className="text-neutral-400 italic font-serif">
                  "{km.quote}"
                </span>
                <span className="text-indigo-300 font-medium flex items-center gap-1">
                  <ArrowRight className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                  <span>{km.deliveryDirection}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommended Persona Match Card */}
      <div className="p-3 rounded-2xl bg-gradient-to-br from-indigo-950/30 to-purple-950/30 border border-indigo-800/40 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1">
            <UserCheck className="w-3 h-3" />
            <span>Recommended Persona & Setup</span>
          </span>
          <span className="text-[10px] text-neutral-400 font-mono">
            {analysis.suggestedRate.toFixed(2)}x Speed • {analysis.suggestedPitch.toFixed(2)}x Pitch
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-0.5 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-200 font-medium">
            Voice: {analysis.suggestedVoice}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-purple-600/30 border border-purple-500/40 text-purple-200 font-medium capitalize">
            Tone: {analysis.suggestedStyle}
          </span>
        </div>

        <p className="text-[11px] text-neutral-300 italic bg-black/20 p-2 rounded-lg border border-white/5">
          "{analysis.suggestedPersonality}"
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-stretch gap-2 pt-1">
        <button
          type="button"
          id="apply-script-feel-btn"
          onClick={handleApply}
          className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm ${
            hasApplied
              ? "bg-emerald-600 text-white"
              : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30"
          }`}
        >
          {hasApplied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Persona & Tuning Applied!</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Apply Persona & Tuning</span>
            </>
          )}
        </button>

        <button
          type="button"
          id="preview-sound-feel-btn"
          disabled={isGenerating}
          onClick={onQuickPreviewFeel}
          className="py-2.5 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white border border-neutral-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
        >
          <Volume2 className="w-3.5 h-3.5 text-purple-400" />
          <span>Synthesize This Vibe</span>
        </button>
      </div>
    </div>
  );
};
