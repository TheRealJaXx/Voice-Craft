import React, { useRef, useState, useEffect } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Download,
  Heart,
  Copy,
  Check,
  Volume2,
  Share2,
} from "lucide-react";
import { formatDuration, downloadAudioFile } from "../utils/audio";

interface AudioPlayerWaveformProps {
  audioUrl: string;
  voiceName: string;
  styleLabel: string;
  personality?: string;
  transcript: string;
  duration?: number;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  autoPlay?: boolean;
}

export const AudioPlayerWaveform: React.FC<AudioPlayerWaveformProps> = ({
  audioUrl,
  voiceName,
  styleLabel,
  personality,
  transcript,
  duration = 0,
  isFavorite = false,
  onToggleFavorite,
  autoPlay = true,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(duration);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [copied, setCopied] = useState(false);

  // Auto-play when new audioUrl arrives
  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    setCurrentTime(0);

    if (autoPlay) {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      setIsPlaying(false);
    }
  }, [audioUrl, autoPlay]);

  // Audio event listeners
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      const dur = audioRef.current.duration;
      if (dur && !isNaN(dur) && isFinite(dur)) {
        setAudioDuration(dur);
      }
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const togglePlayPause = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch((e) => console.error("Play failed:", e));
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = target;
      setCurrentTime(target);
    }
  };

  const skipSeconds = (sec: number) => {
    if (!audioRef.current) return;
    const newTime = Math.max(0, Math.min(audioDuration, audioRef.current.currentTime + sec));
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const handleCopyTranscript = () => {
    navigator.clipboard.writeText(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const safeName = `voice-${voiceName.toLowerCase()}-${Date.now()}.wav`;
    downloadAudioFile(audioUrl, safeName);
  };

  // Canvas animated waveform effect
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let phase = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const barsCount = 36;
      const barWidth = canvas.width / barsCount - 3;
      const height = canvas.height;

      for (let i = 0; i < barsCount; i++) {
        // Compute pseudo-spectrum based on isPlaying and progress
        const norm = i / barsCount;
        const progress = audioDuration > 0 ? currentTime / audioDuration : 0;
        const isPast = norm <= progress;

        let amp: number;
        if (isPlaying) {
          // Dynamic wave oscillating
          const wave1 = Math.sin(phase + i * 0.45);
          const wave2 = Math.cos(phase * 1.5 + i * 0.3);
          amp = (Math.abs(wave1 * wave2) * 0.7 + 0.3) * (height * 0.85);
        } else {
          // Static resting wave
          amp = (Math.sin(i * 0.3) * 0.3 + 0.5) * (height * 0.4);
        }

        const x = i * (barWidth + 3);
        const y = (height - amp) / 2;

        ctx.fillStyle = isPast
          ? "rgba(129, 140, 248, 0.95)" // Active indigo
          : "rgba(75, 85, 99, 0.4)"; // Inactive gray

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, Math.max(4, amp), 3);
        ctx.fill();
      }

      if (isPlaying) {
        phase += 0.12;
      }
      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, currentTime, audioDuration]);

  return (
    <div
      id="audio-player-card"
      className="p-4 rounded-2xl bg-neutral-900 border border-indigo-500/30 shadow-xl shadow-indigo-950/30 space-y-3"
    >
      {/* Hidden native audio element */}
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
      />

      {/* Top Header: Voice tag, tone tag, favorite, copy, download */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300">
            <Volume2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-neutral-100">{voiceName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
                {styleLabel}
              </span>
              {personality && (
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium max-w-[140px] truncate"
                  title={personality}
                >
                  🎭 {personality}
                </span>
              )}
            </div>
            <p className="text-[11px] text-neutral-400">24kHz 16-bit Neural Audio</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onToggleFavorite && (
            <button
              id="player-favorite-btn"
              type="button"
              onClick={onToggleFavorite}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                isFavorite
                  ? "text-rose-400 bg-rose-500/10"
                  : "text-neutral-400 hover:text-neutral-200 bg-neutral-800/60"
              }`}
              title={isFavorite ? "Remove from favorites" : "Save to favorites"}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? "fill-rose-400" : ""}`} />
            </button>
          )}

          <button
            id="player-copy-btn"
            type="button"
            onClick={handleCopyTranscript}
            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-200 bg-neutral-800/60 transition-colors cursor-pointer"
            title="Copy voice transcript"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            id="player-download-btn"
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
            title="Download WAV to Android device"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save WAV</span>
          </button>
        </div>
      </div>

      {/* Animated Waveform Canvas */}
      <div className="w-full h-14 bg-neutral-950/80 rounded-xl px-3 py-1.5 border border-neutral-800/80 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={400}
          height={48}
          className="w-full h-full block"
        />
      </div>

      {/* Progress & Scrub Bar */}
      <div className="space-y-1">
        <div className="relative flex items-center">
          <input
            id="audio-progress-slider"
            type="range"
            min={0}
            max={audioDuration || 100}
            step={0.01}
            value={currentTime}
            onChange={handleSeek}
            className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono text-neutral-400">
          <span>{formatDuration(currentTime)}</span>
          <span>{formatDuration(audioDuration)}</span>
        </div>
      </div>

      {/* Playback Controls & Speed */}
      <div className="flex items-center justify-between pt-1">
        {/* Playback speed buttons */}
        <div className="flex items-center gap-1">
          {[0.8, 1.0, 1.25, 1.5].map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleRateChange(rate)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                playbackRate === rate
                  ? "bg-indigo-500 text-white"
                  : "bg-neutral-800 text-neutral-400 hover:text-neutral-200"
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>

        {/* Center transport buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => skipSeconds(-5)}
            className="p-2 rounded-full text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 transition-colors cursor-pointer"
            title="Rewind 5 seconds"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            id="main-play-pause-btn"
            type="button"
            onClick={togglePlayPause}
            className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/40 hover:scale-105 active:scale-95 transition-all cursor-pointer"
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 fill-white" />
            ) : (
              <Play className="w-6 h-6 fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => skipSeconds(5)}
            className="p-2 rounded-full text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 transition-colors cursor-pointer"
            title="Skip ahead 5 seconds"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <div className="w-20 text-right">
          <span className="text-[10px] text-neutral-400 uppercase tracking-wider font-semibold">
            {isPlaying ? "Playing" : "Ready"}
          </span>
        </div>
      </div>
    </div>
  );
};
