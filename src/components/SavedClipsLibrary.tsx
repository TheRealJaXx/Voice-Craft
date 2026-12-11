import React, { useState } from "react";
import { GeneratedClip } from "../types";
import {
  Play,
  Pause,
  Download,
  Heart,
  Trash2,
  Volume2,
  Calendar,
  Sparkles,
  Search,
  Filter,
} from "lucide-react";
import { formatDuration, downloadAudioFile } from "../utils/audio";

interface SavedClipsLibraryProps {
  clips: GeneratedClip[];
  onPlayClip: (clip: GeneratedClip) => void;
  currentPlayingClipId: string | null;
  onToggleFavorite: (id: string) => void;
  onDeleteClip: (id: string) => void;
}

export const SavedClipsLibrary: React.FC<SavedClipsLibraryProps> = ({
  clips,
  onPlayClip,
  currentPlayingClipId,
  onToggleFavorite,
  onDeleteClip,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const filteredClips = clips.filter((clip) => {
    const matchesSearch =
      clip.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      clip.voiceName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFavorite = onlyFavorites ? clip.isFavorite : true;
    return matchesSearch && matchesFavorite;
  });

  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 text-indigo-400" />
            <span>Saved Voice Creations ({clips.length})</span>
          </h3>
          <p className="text-[11px] text-neutral-400">
            Stored locally on your device for instant offline playback & export
          </p>
        </div>

        {/* Search and Favorite toggle */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-44">
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search clips..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1 transition-colors cursor-pointer ${
              onlyFavorites
                ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? "fill-rose-400" : ""}`} />
            <span>Favorites</span>
          </button>
        </div>
      </div>

      {filteredClips.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-neutral-900/50 border border-neutral-800 space-y-2">
          <div className="w-10 h-10 rounded-full bg-neutral-800 flex items-center justify-center mx-auto text-neutral-500">
            <Sparkles className="w-5 h-5" />
          </div>
          <p className="text-xs font-medium text-neutral-300">No voice clips found</p>
          <p className="text-[11px] text-neutral-500 max-w-xs mx-auto">
            {clips.length === 0
              ? "Synthesize your first natural voice in the Create tab and it will appear here automatically."
              : "Try clearing your search query or removing the favorites filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
          {filteredClips.map((clip) => {
            const isPlaying = currentPlayingClipId === clip.id;
            const dateStr = new Date(clip.timestamp).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={clip.id}
                id={`clip-card-${clip.id}`}
                className={`p-3.5 rounded-2xl border transition-all ${
                  isPlaying
                    ? "bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-950/40"
                    : "bg-neutral-900/70 border-neutral-800/80 hover:border-neutral-700"
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPlayClip(clip)}
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        isPlaying
                          ? "bg-indigo-500 text-white shadow-md shadow-indigo-500/40"
                          : "bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
                      }`}
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4 fill-white" />
                      ) : (
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      )}
                    </button>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-neutral-200">
                          {clip.voiceName}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-neutral-800 text-indigo-300 border border-neutral-700 font-medium capitalize">
                          {clip.style}
                        </span>
                        {clip.personality && (
                          <span
                            className="text-[10px] px-1.5 py-0.2 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium truncate max-w-[120px]"
                            title={clip.personality}
                          >
                            🎭 {clip.personality}
                          </span>
                        )}
                        {clip.isDialogue && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            Dialogue
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-neutral-400 mt-0.5 font-mono">
                        <span>{formatDuration(clip.duration)}</span>
                        <span>•</span>
                        <span>{dateStr}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(clip.id)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        clip.isFavorite
                          ? "text-rose-400 bg-rose-500/10"
                          : "text-neutral-400 hover:text-neutral-200 bg-neutral-800/60"
                      }`}
                      title={clip.isFavorite ? "Unfavorite" : "Favorite"}
                    >
                      <Heart className={`w-3.5 h-3.5 ${clip.isFavorite ? "fill-rose-400" : ""}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        downloadAudioFile(clip.audioUrl, `voice-${clip.voiceName.toLowerCase()}-${clip.id}.wav`)
                      }
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-indigo-300 bg-neutral-800/60 transition-colors cursor-pointer"
                      title="Download WAV"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteClip(clip.id)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-400 bg-neutral-800/60 transition-colors cursor-pointer"
                      title="Delete clip"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-neutral-300 bg-neutral-950/70 p-2.5 rounded-xl border border-neutral-900/90 leading-relaxed font-normal">
                  {clip.text}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
