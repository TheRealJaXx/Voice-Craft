import React, { useState } from "react";
import {
  Sparkles,
  UserCheck,
  ChevronDown,
  ChevronUp,
  X,
  Shuffle,
  Lightbulb,
  SlidersHorizontal,
} from "lucide-react";

interface PersonalityStudioProps {
  personality: string;
  onChangePersonality: (val: string) => void;
  selectedVoiceName: string;
}

const PERSONALITY_TRAITS = [
  {
    label: "Conspiracy Whisperer",
    icon: "🕵️",
    prompt: "An intense, sleep-deprived truth-seeker who speaks in urgent, hushed whispers, constantly looking over their shoulder.",
  },
  {
    label: "Cynical Noir Detective",
    icon: "🚬",
    prompt: "A weary 1940s private eye who drinks too much black coffee and speaks with dry, gravelly cynicism and world-weary pauses.",
  },
  {
    label: "Eccentric Inventor",
    icon: "⚡",
    prompt: "A fast-talking, distracted genius who gets breathless with excitement and stumbles on words while racing against their own thoughts.",
  },
  {
    label: "Ancient Lorekeeper",
    icon: "📜",
    prompt: "A revered sage recounting forgotten myths with resonant weight, deep cadence, and mystical reverence.",
  },
  {
    label: "Late-Night Radio Host",
    icon: "🎙️",
    prompt: "A velvety smooth, intimate broadcaster speaking intimately into the microphone for lonely insomniacs across city airwaves.",
  },
  {
    label: "Zen Ethereal Guide",
    icon: "🧘",
    prompt: "An ultra-calm meditation teacher whose words float on breathy air, slow rhythmic sighs, and grounding presence.",
  },
  {
    label: "Hyperactive Techie",
    icon: "🚀",
    prompt: "A bubbly futurist whose enthusiasm boils over in rapid staccato bursts, smiling continuously as they explain breakthroughs.",
  },
  {
    label: "Dramatic Villain",
    icon: "🎭",
    prompt: "A theatrical, calculating mastermind savoring every consonant with cold intellectual satisfaction and dangerous charm.",
  },
  {
    label: "Sarcastic Deadpan",
    icon: "🙄",
    prompt: "An unimpressed, dry observer delivering observations with flat affect, ironic pauses, and subtle verbal eye-rolls.",
  },
  {
    label: "Gentle Caregiver",
    icon: "🧸",
    prompt: "A warm, deeply comforting presence speaking in soft, reassuring cadences that melt anxiety.",
  },
];

const RANDOM_INSPIRATIONS = [
  "A superstitious maritime captain who warns travelers about phantom rogue waves with a gruff, weathered baritone.",
  "An ambitious auctioneer who suddenly drops into an intimate whisper whenever describing an ancient cursed artifact.",
  "A nervous museum archivist who suspects the statues switch places when the night lights dim.",
  "A cheerful barista who treats every cup of espresso like a high-stakes scientific transmutation.",
  "A stoic cyberpunk courier carrying encrypted memories who speaks in clipped, hyper-efficient syllables.",
];

export const PersonalityStudio: React.FC<PersonalityStudioProps> = ({
  personality,
  onChangePersonality,
  selectedVoiceName,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleApplyTrait = (prompt: string) => {
    onChangePersonality(prompt);
    if (!isExpanded) setIsExpanded(true);
  };

  const handleRandomInspiration = () => {
    const random = RANDOM_INSPIRATIONS[Math.floor(Math.random() * RANDOM_INSPIRATIONS.length)];
    onChangePersonality(random);
    if (!isExpanded) setIsExpanded(true);
  };

  const hasPersonality = personality.trim().length > 0;

  return (
    <div
      id="personality-studio-container"
      className="p-3.5 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-sm text-left transition-all"
    >
      {/* Header bar with toggle */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex-1 flex items-center justify-between text-left group cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                hasPersonality
                  ? "bg-purple-500/20 border border-purple-500/40 text-purple-400"
                  : "bg-neutral-800 border border-neutral-700 text-neutral-400 group-hover:text-purple-300"
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-200 group-hover:text-white uppercase tracking-wider">
                  Expand Voice Personality
                </span>
                {hasPersonality && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium">
                    Active Persona
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-400">
                Sculpt backstory, quirks, and mannerisms for {selectedVoiceName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-neutral-400">
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </div>
        </button>
      </div>

      {/* Collapsed summary pill if personality is set and collapsed */}
      {!isExpanded && hasPersonality && (
        <div
          onClick={() => setIsExpanded(true)}
          className="mt-2.5 p-2 rounded-xl bg-purple-950/20 border border-purple-800/40 text-[11px] text-purple-300/90 italic line-clamp-1 cursor-pointer hover:border-purple-600 transition-colors"
        >
          "{personality}"
        </div>
      )}

      {/* Expanded Personality Studio Controls */}
      {isExpanded && (
        <div className="mt-3.5 pt-3 border-t border-neutral-800/80 space-y-3 animate-fadeIn">
          {/* Quick Trait Chips */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-neutral-300 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3 h-3 text-purple-400" />
                <span>Quick Persona Archetypes</span>
              </span>
              <button
                type="button"
                onClick={handleRandomInspiration}
                className="flex items-center gap-1 text-[11px] text-purple-400 hover:text-purple-300 transition-colors cursor-pointer"
                title="Random personality idea"
              >
                <Shuffle className="w-3 h-3" />
                <span>Surprise Me</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none no-scrollbar">
              {PERSONALITY_TRAITS.map((trait) => (
                <button
                  key={trait.label}
                  type="button"
                  onClick={() => handleApplyTrait(trait.prompt)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium border flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    personality === trait.prompt
                      ? "bg-purple-600 text-white border-purple-400 shadow-sm shadow-purple-600/30"
                      : "bg-neutral-950/80 border-neutral-800 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                  }`}
                >
                  <span>{trait.icon}</span>
                  <span>{trait.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Personality Prompt Area */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label
                htmlFor="personality-textarea"
                className="font-medium text-neutral-300 flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3 text-purple-400" />
                <span>Custom Persona Directing</span>
              </label>

              {hasPersonality && (
                <button
                  type="button"
                  onClick={() => onChangePersonality("")}
                  className="flex items-center gap-0.5 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="relative">
              <textarea
                id="personality-textarea"
                rows={3}
                value={personality}
                onChange={(e) => onChangePersonality(e.target.value)}
                placeholder="e.g. A weary 1940s noir detective who speaks with dry cynicism, or a frantic conspiracy theorist who pauses to look over their shoulder, or an energetic quirky science teacher..."
                className="w-full p-2.5 bg-neutral-950/90 border border-neutral-800 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 rounded-xl text-xs text-neutral-200 placeholder-neutral-500 outline-none transition-all resize-none"
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-neutral-500">
              <span className="flex items-center gap-1">
                <Lightbulb className="w-3 h-3 text-amber-400/80" />
                <span>Injected directly into Gemini acoustic prosody modeling</span>
              </span>
              <span>{personality.length} chars</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
