import React, { useState, useRef, useEffect } from "react";
import {
  CustomVoiceProfile,
  VoiceCalibrationSample,
} from "../types";
import {
  processRecordedBlob,
  getSupportedRecordingMimeType,
} from "../utils/voiceRecorder";
import {
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Upload,
  AudioWaveform,
  RefreshCw,
  Sliders,
  Volume2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  UserCheck,
} from "lucide-react";

interface VoiceTrainingStudioProps {
  customVoices: CustomVoiceProfile[];
  onSaveCustomVoice: (voice: CustomVoiceProfile) => void;
  onDeleteCustomVoice: (voiceId: string) => void;
  onSelectVoiceForUse: (voice: CustomVoiceProfile) => void;
  selectedVoiceId: string;
}

interface CalibrationPromptDef {
  id: string;
  title: string;
  category: "Neutral" | "Expressive" | "Articulation" | "Freeform";
  text: string;
  hint: string;
}

const CALIBRATION_PROMPTS: CalibrationPromptDef[] = [
  {
    id: "baseline",
    title: "Conversational Baseline",
    category: "Neutral",
    text: "The morning light filtered through the tall pines as I poured a fresh cup of coffee and checked my plans for the day.",
    hint: "Speak at your relaxed, everyday speaking pace.",
  },
  {
    id: "expressive",
    title: "Dynamic Emotion & Pacing",
    category: "Expressive",
    text: "Wait, did you really hear what just happened? Let's pause for a second, because honestly, this changes everything we thought we knew.",
    hint: "Lean into curiosity, emphasis, and natural pauses.",
  },
  {
    id: "articulation",
    title: "Phonetic Clarity & Range",
    category: "Articulation",
    text: "Crisp coastal breezes carried sixty-seven silver sailboats swiftly past the weathered stone lighthouse before twilight.",
    hint: "Enunciate consonants clearly at a comfortable volume.",
  },
  {
    id: "freeform",
    title: "Custom / Freeform Speech",
    category: "Freeform",
    text: "Speak naturally for 5 to 15 seconds about anything you like—your favorite movie, what you are working on, or a quick story.",
    hint: "Optional extra sample to capture your spontaneous rhythm.",
  },
];

const TRAINING_STAGES = [
  "Encoding 16kHz PCM calibration takes & DSP pitch contours...",
  "Analyzing vocal tract resonance, timbre & articulation...",
  "Calibrating Voice Design blueprint & synthesizing verification clip...",
];

const CUSTOM_AVATAR_GRADIENTS = [
  "from-fuchsia-500 to-indigo-500",
  "from-emerald-500 to-cyan-500",
  "from-amber-500 to-rose-500",
  "from-violet-500 to-sky-500",
];

export const VoiceTrainingStudio: React.FC<VoiceTrainingStudioProps> = ({
  customVoices,
  onSaveCustomVoice,
  onDeleteCustomVoice,
  onSelectVoiceForUse,
  selectedVoiceId,
}) => {
  const [voiceName, setVoiceName] = useState("My Voice");
  const [accentHint, setAccentHint] = useState("");
  const [activePromptId, setActivePromptId] = useState<string>("baseline");
  const [samples, setSamples] = useState<Record<string, VoiceCalibrationSample>>({});

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isProcessingTake, setIsProcessingTake] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [inputLevel, setInputLevel] = useState(0);

  // Playback state (for sample takes or trained auditions)
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Training state
  const [isTraining, setIsTraining] = useState(false);
  const [trainingStageIdx, setTrainingStageIdx] = useState(0);
  const [trainingError, setTrainingError] = useState<string | null>(null);
  const [justTrainedVoice, setJustTrainedVoice] = useState<CustomVoiceProfile | null>(null);
  const [expandedVoiceId, setExpandedVoiceId] = useState<string | null>(null);

  // MediaRecorder / Web Audio refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePrompt =
    CALIBRATION_PROMPTS.find((p) => p.id === activePromptId) || CALIBRATION_PROMPTS[0];

  // Clean up mic streams and timers on unmount
  useEffect(() => {
    return () => {
      cleanupRecordingResources();
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
    };
  }, []);

  // Cycle visual training stage label while API runs
  useEffect(() => {
    if (!isTraining) {
      setTrainingStageIdx(0);
      return;
    }
    const interval = window.setInterval(() => {
      setTrainingStageIdx((prev) => (prev + 1) % TRAINING_STAGES.length);
    }, 2600);
    return () => window.clearInterval(interval);
  }, [isTraining]);

  const cleanupRecordingResources = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setInputLevel(0);
  };

  const drawLiveWaveform = () => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteTimeDomainData(dataArray);

      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      // Compute RMS level for meter
      let sumSq = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = (dataArray[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / bufferLength);
      setInputLevel(Math.min(100, Math.round(rms * 280)));

      // Draw crisp oscilloscope waveform
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#818cf8";
      ctx.beginPath();

      const sliceWidth = width / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * height) / 2;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setMicError(null);
    setTrainingError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError(
        "Microphone capture is unavailable in this browser context. You can upload an audio recording instead."
      );
      return;
    }

    // Stop any current playback
    if (audioElRef.current) {
      audioElRef.current.pause();
      setPlayingAudioId(null);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Setup live Web Audio analyser
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      analyserRef.current = analyser;

      const mimeType = getSupportedRecordingMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      const targetPrompt = activePrompt;
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        cleanupRecordingResources();

        if (blob.size < 800) {
          setMicError("Recording was too short. Please speak clearly for at least 2 seconds.");
          return;
        }

        setIsProcessingTake(true);
        try {
          const processed = await processRecordedBlob(blob);
          if (processed.duration < 1.2) {
            setMicError(
              "Sample duration was under 1.2 seconds. Record a bit longer for accurate pitch & cadence training."
            );
            return;
          }

          const sampleObj: VoiceCalibrationSample = {
            id: targetPrompt.id,
            promptTitle: targetPrompt.title,
            promptCategory: targetPrompt.category,
            promptText: targetPrompt.text,
            audioDataUrl: processed.audioDataUrl,
            duration: processed.duration,
            avgPitchHz: processed.avgPitchHz,
            pitchMinHz: processed.pitchMinHz,
            pitchMaxHz: processed.pitchMaxHz,
            rmsEnergy: processed.rmsEnergy,
            snrDb: processed.snrDb,
            recordedAt: Date.now(),
          };

          setSamples((prev) => ({
            ...prev,
            [targetPrompt.id]: sampleObj,
          }));

          // Auto-advance to next unrecorded prompt for smooth workflow
          const nextUnrecorded = CALIBRATION_PROMPTS.find(
            (p) => p.id !== targetPrompt.id && p.id !== "freeform" && !samples[p.id]
          );
          if (nextUnrecorded) {
            setActivePromptId(nextUnrecorded.id);
          }
        } catch (procErr) {
          console.error("Failed to decode recording:", procErr);
          setMicError("Could not process audio recording. Please try recording again or upload a WAV/MP3 file.");
        } finally {
          setIsProcessingTake(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      drawLiveWaveform();

      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= 22) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch (err: unknown) {
      cleanupRecordingResources();
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access in your browser or upload an audio clip below."
          : "Could not access microphone. You can still upload a recorded voice file (.wav, .mp3, .m4a, .webm).";
      setMicError(msg);
    }
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setMicError(null);
    setTrainingError(null);
    setIsProcessingTake(true);

    try {
      const processed = await processRecordedBlob(file);
      if (processed.duration < 1.2) {
        setMicError("Uploaded audio clip must be at least 1.2 seconds long.");
        return;
      }

      const sampleObj: VoiceCalibrationSample = {
        id: activePrompt.id,
        promptTitle: activePrompt.title,
        promptCategory: activePrompt.category,
        promptText: activePrompt.text,
        audioDataUrl: processed.audioDataUrl,
        duration: processed.duration,
        avgPitchHz: processed.avgPitchHz,
        pitchMinHz: processed.pitchMinHz,
        pitchMaxHz: processed.pitchMaxHz,
        rmsEnergy: processed.rmsEnergy,
        snrDb: processed.snrDb,
        recordedAt: Date.now(),
      };

      setSamples((prev) => ({
        ...prev,
        [activePrompt.id]: sampleObj,
      }));
    } catch {
      setMicError("Unable to decode this audio file. Try a WAV, MP3, M4A, or WebM recording.");
    } finally {
      setIsProcessingTake(false);
    }
  };

  const handleDeleteSample = (promptId: string) => {
    setSamples((prev) => {
      const copy = { ...prev };
      delete copy[promptId];
      return copy;
    });
  };

  const togglePlayAudio = (id: string, url?: string) => {
    if (!url) return;
    if (playingAudioId === id && audioElRef.current) {
      audioElRef.current.pause();
      setPlayingAudioId(null);
      return;
    }

    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    const audio = new Audio(url);
    audioElRef.current = audio;
    setPlayingAudioId(id);
    audio.onended = () => setPlayingAudioId(null);
    audio.onerror = () => setPlayingAudioId(null);
    audio.play().catch(() => setPlayingAudioId(null));
  };

  const recordedList = Object.values(samples);
  const totalRecordedSeconds = recordedList.reduce((acc, s) => acc + s.duration, 0);

  const handleTrainVoiceEngine = async () => {
    if (!voiceName.trim()) {
      setTrainingError("Please enter a name for your voice profile.");
      return;
    }
    if (recordedList.length === 0) {
      setTrainingError("Record at least one calibration sample before training the engine.");
      return;
    }

    setIsTraining(true);
    setTrainingError(null);
    setJustTrainedVoice(null);

    try {
      const payload = {
        voiceName: voiceName.trim(),
        accentHint: accentHint.trim() || undefined,
        samples: recordedList.map((s) => ({
          promptTitle: s.promptTitle,
          promptCategory: s.promptCategory,
          promptText: s.promptText,
          audioBase64: s.audioDataUrl || "",
          mimeType: "audio/wav",
          duration: s.duration,
          avgPitchHz: s.avgPitchHz,
          pitchMinHz: s.pitchMinHz,
          pitchMaxHz: s.pitchMaxHz,
          rmsEnergy: s.rmsEnergy,
          snrDb: s.snrDb,
        })),
      };

      const response = await fetch("/api/voice-clone/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Voice engine training failed.");
      }

      const newProfile: CustomVoiceProfile = {
        id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: data.profile.name,
        genderLabel: data.profile.genderLabel,
        accentNote: data.profile.accentNote,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        sampleCount: data.profile.sampleCount,
        totalTrainingSeconds: data.profile.totalTrainingSeconds,
        referenceAudioUrl: data.auditionAudioUrl || recordedList[0]?.audioDataUrl,
        acousticProfile: data.profile.acousticProfile,
        color: CUSTOM_AVATAR_GRADIENTS[customVoices.length % CUSTOM_AVATAR_GRADIENTS.length],
      };

      onSaveCustomVoice(newProfile);
      setJustTrainedVoice(newProfile);
      setExpandedVoiceId(newProfile.id);

      if (newProfile.referenceAudioUrl) {
        togglePlayAudio(`audition_${newProfile.id}`, newProfile.referenceAudioUrl);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to train custom voice.";
      setTrainingError(msg);
    } finally {
      setIsTraining(false);
    }
  };

  const activeSample = samples[activePrompt.id];

  return (
    <div id="voice-training-studio" className="space-y-4 text-left animate-fadeIn">
      {/* Trained Voices Library Section */}
      {customVoices.length > 0 && (
        <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-fuchsia-400" />
                <span>Your Trained Voices</span>
              </h3>
              <p className="text-[11px] text-neutral-400">
                Ready for single-speaker synthesis and multi-speaker dialogue
              </p>
            </div>
            <span className="text-xs text-neutral-400 tabular-nums">
              {customVoices.length} {customVoices.length === 1 ? "profile" : "profiles"}
            </span>
          </div>

          <div className="space-y-2.5">
            {customVoices.map((cv) => {
              const isSelected = selectedVoiceId === cv.id;
              const isExpanded = expandedVoiceId === cv.id;
              const isPlaying = playingAudioId === `audition_${cv.id}`;
              const ap = cv.acousticProfile;

              return (
                <div
                  key={cv.id}
                  id={`trained-voice-item-${cv.id}`}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isSelected
                      ? "bg-indigo-950/35 border-indigo-500/80"
                      : "bg-neutral-950/70 border-neutral-800"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${cv.color} flex items-center justify-center text-white text-sm font-bold shrink-0`}
                      >
                        {cv.name[0]?.toUpperCase() || "V"}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-neutral-100 truncate">
                          {cv.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                          <span className="text-indigo-300 font-medium">{ap.vocalRegister}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{ap.fundamentalHz} Hz</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{ap.qualityScore}% match fidelity</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {cv.referenceAudioUrl && (
                        <button
                          type="button"
                          onClick={() => togglePlayAudio(`audition_${cv.id}`, cv.referenceAudioUrl)}
                          className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                            isPlaying
                              ? "bg-indigo-500 text-white"
                              : "bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
                          }`}
                          title="Audition trained voice"
                        >
                          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{isPlaying ? "Stop" : "Hear"}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectVoiceForUse(cv)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isSelected ? "Active" : "Use Voice"}
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedVoiceId(isExpanded ? null : cv.id)}
                        className="p-2 rounded-xl hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 transition-colors cursor-pointer"
                        title="View acoustic fingerprint"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Acoustic Fingerprint Breakdown */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-neutral-800/80 space-y-2.5 text-xs">
                      <p className="text-neutral-300 leading-relaxed">{ap.timbreSummary}</p>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800">
                          <div className="text-[10px] text-neutral-400">Warmth</div>
                          <div className="text-xs font-bold text-neutral-100 tabular-nums">
                            {ap.warmthScore}%
                          </div>
                        </div>
                        <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800">
                          <div className="text-[10px] text-neutral-400">Brightness</div>
                          <div className="text-xs font-bold text-neutral-100 tabular-nums">
                            {ap.brightnessScore}%
                          </div>
                        </div>
                        <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800">
                          <div className="text-[10px] text-neutral-400">Expressive</div>
                          <div className="text-xs font-bold text-neutral-100 tabular-nums">
                            {ap.expressivenessScore}%
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 text-[11px] text-neutral-400">
                        <div>
                          <span className="text-neutral-300 font-medium">Cadence: </span>
                          {ap.cadenceNotes}
                        </div>
                        <div>
                          <span className="text-neutral-300 font-medium">Articulation: </span>
                          {ap.articulationNotes}
                        </div>
                        <div>
                          <span className="text-neutral-300 font-medium">Engine Alignment: </span>
                          {ap.baseAnchorVoice} anchor · {ap.calibratedRate.toFixed(2)}x rate ·{" "}
                          {ap.calibratedPitch.toFixed(2)}x pitch · {ap.pitchRangeHz[0]}–{ap.pitchRangeHz[1]} Hz
                        </div>
                        {ap.verifiedTranscript && (
                          <div className="italic text-neutral-400">
                            <span className="not-italic text-neutral-300 font-medium">Heard in training: </span>
                            "{ap.verifiedTranscript}"
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => onDeleteCustomVoice(cv.id)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete Profile</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Voice Recording & Engine Calibration Trainer */}
      <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <AudioWaveform className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-100">
                Record & Train Your Own Voice
              </h3>
              <p className="text-[11px] text-neutral-400">
                Record 1 to 3 short calibration clips so the engine learns your pitch, timbre, and cadence
              </p>
            </div>
          </div>
        </div>

        {/* Profile Name & Accent Hint */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="custom-voice-name-input" className="text-xs font-medium text-neutral-300">
              Voice Profile Name
            </label>
            <input
              id="custom-voice-name-input"
              type="text"
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              placeholder="e.g. My Voice, Podcast Me"
              maxLength={32}
              className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-indigo-500 text-xs text-neutral-100 placeholder-neutral-500 outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="custom-voice-accent-input" className="text-xs font-medium text-neutral-300">
              Speaking Style or Accent Note (Optional)
            </label>
            <input
              id="custom-voice-accent-input"
              type="text"
              value={accentHint}
              onChange={(e) => setAccentHint(e.target.value)}
              placeholder="e.g. Laid-back coastal, fast talker"
              maxLength={60}
              className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 focus:border-indigo-500 text-xs text-neutral-100 placeholder-neutral-500 outline-none"
            />
          </div>
        </div>

        {/* Calibration Prompts Tabs */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-neutral-300">Calibration Takes</span>
            <span className="text-[11px] text-neutral-400 tabular-nums">
              {recordedList.length} recorded · {totalRecordedSeconds.toFixed(1)}s captured
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CALIBRATION_PROMPTS.map((p, idx) => {
              const isActive = activePromptId === p.id;
              const isDone = Boolean(samples[p.id]);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setActivePromptId(p.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                    isActive
                      ? "bg-indigo-950/50 border-indigo-500 text-white"
                      : isDone
                      ? "bg-emerald-950/20 border-emerald-800/60 text-neutral-200 hover:border-emerald-600"
                      : "bg-neutral-950/70 border-neutral-800 text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="text-[10px] font-medium text-neutral-400">
                      Take {idx + 1}
                    </span>
                    {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-xs font-semibold truncate">{p.category}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Script Prompt & Recorder Deck */}
        <div className="p-3.5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-300">{activePrompt.title}</span>
            <span className="text-[11px] text-neutral-400">{activePrompt.hint}</span>
          </div>

          <p className="text-sm text-neutral-100 leading-relaxed font-medium bg-neutral-900/90 p-3 rounded-xl border border-neutral-800/80">
            "{activePrompt.text}"
          </p>

          {/* Live Recording Canvas & Level Meter */}
          {isRecording && (
            <div className="p-2.5 rounded-xl bg-neutral-900 border border-rose-500/40 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-rose-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                  <span>Recording Microphone...</span>
                </span>
                <span className="font-mono text-neutral-200 tabular-nums">
                  0:{recordingSeconds < 10 ? "0" : ""}{recordingSeconds} / 0:22
                </span>
              </div>

              <canvas
                ref={canvasRef}
                width={420}
                height={56}
                className="w-full h-14 rounded-lg bg-neutral-950"
              />

              <div className="flex items-center gap-2 text-[10px] text-neutral-400">
                <span>Input Gain</span>
                <div className="flex-1 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 via-indigo-400 to-rose-400 transition-all duration-75"
                    style={{ width: `${inputLevel}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Recorded Take DSP Feedback & Playback */}
          {!isRecording && activeSample && (
            <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-emerald-300 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Calibration Take Captured</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      togglePlayAudio(`sample_${activeSample.id}`, activeSample.audioDataUrl)
                    }
                    className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-100 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    {playingAudioId === `sample_${activeSample.id}` ? (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        <span>Play Take</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteSample(activeSample.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-950/50 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer"
                    title="Discard take"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400 tabular-nums">
                <span>{activeSample.duration.toFixed(1)}s duration</span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeSample.avgPitchHz > 0
                    ? `${activeSample.avgPitchHz} Hz avg pitch (${activeSample.pitchMinHz}–${activeSample.pitchMaxHz} Hz)`
                    : "Pitch detected on server"}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeSample.snrDb} dB clarity</span>
              </div>

              {activeSample.snrDb < 11 && (
                <p className="text-[11px] text-amber-300">
                  Background noise seems slightly high—re-recording closer to the microphone may improve training fidelity.
                </p>
              )}
            </div>
          )}

          {/* Mic Error Banner */}
          {micError && (
            <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-800/70 text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{micError}</span>
            </div>
          )}

          {/* Record / Stop / Upload Controls */}
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            {isRecording ? (
              <button
                id="stop-voice-record-btn"
                type="button"
                onClick={stopRecording}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop Recording</span>
              </button>
            ) : (
              <button
                id="start-voice-record-btn"
                type="button"
                disabled={isProcessingTake || isTraining}
                onClick={startRecording}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isProcessingTake ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Analyzing Audio...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>{activeSample ? "Re-record This Take" : "Record Voice Sample"}</span>
                  </>
                )}
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleUploadAudioFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={isRecording || isProcessingTake || isTraining}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              title="Upload an existing voice recording instead of using mic"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Audio</span>
            </button>
          </div>
        </div>

        {/* Training Error */}
        {trainingError && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/80 text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{trainingError}</span>
          </div>
        )}

        {/* Engine Training Progress / Action */}
        {isTraining ? (
          <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-500/40 space-y-2.5">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-indigo-200">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-400 shrink-0" />
              <span>{TRAINING_STAGES[trainingStageIdx]}</span>
            </div>
            <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all duration-700"
                style={{ width: `${((trainingStageIdx + 1) / TRAINING_STAGES.length) * 92}%` }}
              />
            </div>
            <p className="text-[11px] text-neutral-400">
              Extracting acoustic timbre, vocal tract resonance, and Voice Design calibration...
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              id="train-voice-engine-btn"
              type="button"
              disabled={recordedList.length === 0 || isRecording || isProcessingTake}
              onClick={handleTrainVoiceEngine}
              className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-indigo-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {recordedList.length === 0
                  ? "Record at Least 1 Sample to Train Engine"
                  : `Train Voice Engine (${recordedList.length} ${
                      recordedList.length === 1 ? "Sample" : "Samples"
                    })`}
              </span>
            </button>

            {recordedList.length === 1 && (
              <p className="text-[11px] text-neutral-400 text-center">
                Tip: Recording 2 or 3 different takes improves emotional range and cadence calibration.
              </p>
            )}
          </div>
        )}

        {/* Newly Trained Voice Confirmation Banner */}
        {justTrainedVoice && !isTraining && (
          <div
            id="voice-training-complete-banner"
            className="p-3.5 rounded-2xl bg-emerald-950/25 border border-emerald-500/40 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>"{justTrainedVoice.name}" Trained & Saved</span>
                </h4>
                <p className="text-[11px] text-neutral-300 mt-0.5">
                  {justTrainedVoice.acousticProfile.vocalRegister} ·{" "}
                  {justTrainedVoice.acousticProfile.fundamentalHz} Hz ·{" "}
                  {justTrainedVoice.acousticProfile.baseAnchorVoice} anchor
                </p>
              </div>
              <Sliders className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              {justTrainedVoice.referenceAudioUrl && (
                <button
                  type="button"
                  onClick={() =>
                    togglePlayAudio(
                      `audition_${justTrainedVoice.id}`,
                      justTrainedVoice.referenceAudioUrl
                    )
                  }
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-medium text-neutral-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {playingAudioId === `audition_${justTrainedVoice.id}` ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause Preview</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Hear Trained Voice</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectVoiceForUse(justTrainedVoice)}
                className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Start Creating with {justTrainedVoice.name}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
