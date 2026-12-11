export type VoiceGender = "Female" | "Male" | "Neutral";

export interface Voice {
  id: string;
  name: string;
  gender: VoiceGender;
  accent: string;
  timbre: string;
  description: string;
  suggestedStyles: string[];
  samplePhrase: string;
  color: string;
  isCustom?: boolean;
  customProfile?: CustomVoiceProfile;
}

export interface VoiceCalibrationSample {
  id: string;
  promptTitle: string;
  promptCategory: "Neutral" | "Expressive" | "Articulation" | "Freeform";
  promptText: string;
  audioDataUrl?: string;
  duration: number;
  avgPitchHz: number;
  pitchMinHz: number;
  pitchMaxHz: number;
  rmsEnergy: number;
  snrDb: number;
  recordedAt: number;
}

export interface VoiceAcousticProfile {
  fundamentalHz: number;
  pitchRangeHz: [number, number];
  vocalRegister: string;
  timbreSummary: string;
  cadenceNotes: string;
  articulationNotes: string;
  breathinessLevel: "Low" | "Moderate" | "Airy";
  warmthScore: number;
  brightnessScore: number;
  expressivenessScore: number;
  baseAnchorVoice: "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";
  calibratedRate: number;
  calibratedPitch: number;
  voiceDesignPrompt: string;
  verifiedTranscript: string;
  qualityScore: number;
}

export interface CustomVoiceProfile {
  id: string;
  name: string;
  genderLabel: string;
  accentNote: string;
  createdAt: number;
  updatedAt: number;
  sampleCount: number;
  totalTrainingSeconds: number;
  referenceAudioUrl?: string;
  acousticProfile: VoiceAcousticProfile;
  color: string;
}

export interface VoiceStyle {
  id: string;
  label: string;
  iconName: string;
  description: string;
  promptPrefix: string;
  moodColor: string;
}

export interface GeneratedClip {
  id: string;
  text: string;
  voiceName: string;
  style: string;
  personality?: string;
  audioUrl: string;
  duration: number; // in seconds
  timestamp: number;
  isFavorite: boolean;
  sampleRate: number;
  isDialogue?: boolean;
  speaker1?: string;
  speaker2?: string;
  characterCount: number;
  wordCount: number;
}

export interface KeyMoment {
  quote: string;
  deliveryDirection: string;
}

export interface ScriptFeelAnalysis {
  mood: string;
  genre: string;
  pacing: string;
  feelSummary: string;
  acousticNotes: string;
  suggestedPersonality: string;
  suggestedVoice: string;
  suggestedStyle: string;
  suggestedRate: number;
  suggestedPitch: number;
  keyMoments?: KeyMoment[];
}

export interface PresetTemplate {
  id: string;
  title: string;
  category: "Narration" | "Wellness" | "Assistant" | "Commercial" | "Dialogue" | "Story";
  description: string;
  text: string;
  suggestedVoice: string;
  suggestedStyle: string;
  icon: string;
}

export interface DialogueTurn {
  id: string;
  speaker: "speaker1" | "speaker2";
  text: string;
}
