import React from "react";
import { X, Sparkles, AudioWaveform, Smartphone, ShieldCheck, Download } from "lucide-react";

interface InfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-3xl p-5 shadow-2xl space-y-4 text-left">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <AudioWaveform className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-100">Natural Voice Studio</h3>
              <p className="text-[11px] text-neutral-400">Android AI Speech Synthesis</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-neutral-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
          <div className="p-3 rounded-2xl bg-indigo-950/30 border border-indigo-900/60 space-y-1.5">
            <h4 className="font-bold text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>What Makes These Voices Naturally Sounding?</span>
            </h4>
            <p className="text-[11px] text-neutral-300">
              Unlike robotic mechanical text-to-speech engines, this app utilizes Gemini 3.1 Flash TTS neural acoustic modeling. It understands context, emotion, punctuation pauses, breathing cadences, and realistic sentence emphasis.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-neutral-200 text-xs">Features & Capabilities</h4>
            <ul className="space-y-1.5 text-[11px] text-neutral-400 list-disc list-inside">
              <li>
                <strong className="text-neutral-200">5 Distinct Neural Personas:</strong> Kore (Warm), Puck (Energetic), Charon (Deep/Cinematic), Fenrir (Crisp), and Zephyr (Calm/Whisper).
              </li>
              <li>
                <strong className="text-neutral-200">Record &amp; Train Your Own Voice:</strong> Capture microphone calibration takes to analyze your pitch, vocal register, and cadence, then reuse your trained custom voice anytime.
              </li>
              <li>
                <strong className="text-neutral-200">Emotional Cadence & Personality:</strong> Inject subtle human prosody including cheerful, calm, conspiracy theorist, executive, storytelling, or custom personality prompts with backstories and quirks.
              </li>
              <li>
                <strong className="text-neutral-200">Script Vibe & Acoustic Directing:</strong> Let the AI read your script, sense its sonic mood and subtext, and auto-recommend the ideal voice, pacing, and delivery notes.
              </li>
              <li>
                <strong className="text-neutral-200">Multi-Speaker Dialogue:</strong> Generate realistic conversations between two people in a single cohesive audio track.
              </li>
              <li>
                <strong className="text-neutral-200">Android Storage Export:</strong> Instant high-fidelity 24kHz .WAV download to your device's audio library.
              </li>
            </ul>
          </div>

          <div className="p-3 rounded-2xl bg-neutral-950 border border-neutral-800/80 space-y-1.5">
            <h4 className="font-bold text-neutral-200 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Installing on Android</span>
            </h4>
            <p className="text-[11px] text-neutral-400">
              Tap the 3 dots menu in Chrome on Android and select <span className="text-emerald-400 font-semibold">"Install App"</span> or <span className="text-emerald-400 font-semibold">"Add to Home Screen"</span> to run Natural Voice Studio as a standalone APK with zero browser bars!
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
        >
          Got It, Let's Create
        </button>
      </div>
    </div>
  );
};
