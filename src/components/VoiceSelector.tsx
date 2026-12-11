import React, { useState, useRef, useEffect } from "react";
import { Voice, CustomVoiceProfile } from "../types";
import { VOICES } from "../data/voices";
import { customProfileToVoice, speakWithBrowserSpeech, stopBrowserSpeech } from "../utils/audio";
import { Play, Pause, Volume2, CheckCircle2, Mic, UserCheck, Plus } from "lucide-react";

interface VoiceSelectorProps {
  selectedVoiceId: string;
  onSelectVoice: (voice: Voice) => void;
  customVoices?: CustomVoiceProfile[];
  onOpenVoiceTrainer?: () => void;
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  selectedVoiceId,
  onSelectVoice,
  customVoices = [],
  onOpenVoiceTrainer,
}) => {
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const stopAnyPreview = () => {
    stopBrowserSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  };

  const handlePreviewSample = (e: React.MouseEvent, voice: Voice) => {
    e.stopPropagation();
    if (playingVoiceId === voice.id) {
      stopAnyPreview();
      setPlayingVoiceId(null);
      return;
    }

    stopAnyPreview();
    setPlayingVoiceId(voice.id);

    if (voice.isCustom && voice.customProfile?.referenceAudioUrl) {
      const audio = new Audio(voice.customProfile.referenceAudioUrl);
      audioRef.current = audio;
      audio.onended = () => setPlayingVoiceId(null);
      audio.onerror = () => setPlayingVoiceId(null);
      audio.play().catch(() => setPlayingVoiceId(null));
      return;
    }

    speakWithBrowserSpeech(
      voice.samplePhrase,
      1.0,
      voice.gender === "Female" ? 1.1 : 0.95,
      () => setPlayingVoiceId(null),
      () => setPlayingVoiceId(null)
    );
  };

  const customVoiceCards = customVoices.map(customProfileToVoice);

  const renderVoiceCard = (voice: Voice) => {
    const isSelected = selectedVoiceId === voice.id;
    const isPlaying = playingVoiceId === voice.id;

    return (
      <div
        key={voice.id}
        id={`voice-card-${voice.id.toLowerCase()}`}
        onClick={() => onSelectVoice(voice)}
        className={`group relative p-3 rounded-2xl border transition-all cursor-pointer text-left ${
          isSelected
            ? "bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-950/50 ring-1 ring-indigo-500/40"
            : "bg-neutral-900/60 border-neutral-800 hover:border-neutral-700 hover:bg-neutral-900/90"
        }`}
      >
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg bg-gradient-to-br ${voice.color} flex items-center justify-center text-white text-xs font-bold shadow-sm shrink-0`}
            >
              {voice.name[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h4 className="text-sm font-bold text-neutral-100 truncate">{voice.name}</h4>
                <span className="text-[11px] text-neutral-400 shrink-0">
                  · {voice.isCustom ? "Trained" : voice.gender}
                </span>
              </div>
              <p className="text-[11px] font-medium text-indigo-300 truncate">{voice.timbre}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => handlePreviewSample(e, voice)}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                isPlaying
                  ? "bg-indigo-500 text-white animate-pulse"
                  : "bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
              }`}
              title={isPlaying ? "Stop sample preview" : "Audition voice sample"}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />}
          </div>
        </div>

        <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
          {voice.description}
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Custom Trained Voices Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-fuchsia-400" />
            <span>My Trained Voices</span>
          </label>

          {onOpenVoiceTrainer && (
            <button
              type="button"
              id="open-voice-trainer-btn"
              onClick={onOpenVoiceTrainer}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/30 text-fuchsia-300 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              <span>{customVoiceCards.length > 0 ? "Train Another" : "Record My Voice"}</span>
            </button>
          )}
        </div>

        {customVoiceCards.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {customVoiceCards.map(renderVoiceCard)}
          </div>
        ) : (
          onOpenVoiceTrainer && (
            <button
              type="button"
              onClick={onOpenVoiceTrainer}
              className="w-full p-3 rounded-2xl border border-dashed border-neutral-800 hover:border-fuchsia-500/50 bg-neutral-900/40 hover:bg-neutral-900/80 transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/30 flex items-center justify-center text-fuchsia-400 shrink-0">
                  <Mic className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-neutral-200 group-hover:text-white">
                    Use Your Own Voice
                  </div>
                  <div className="text-[11px] text-neutral-400">
                    Record short samples to calibrate the engine to your voice
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-fuchsia-300 whitespace-nowrap shrink-0">
                Record & Train
              </span>
            </button>
          )
        )}
      </div>

      {/* Built-in Neural Voices */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Studio Voice Personas</span>
          </label>
          <span className="text-[11px] text-neutral-400">5 Neural Timbres</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {VOICES.map(renderVoiceCard)}
        </div>
      </div>
    </div>
  );
};
