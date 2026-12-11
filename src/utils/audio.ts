import { GeneratedClip, CustomVoiceProfile, Voice } from "../types";

const CLIPS_STORAGE_KEY = "natural_voice_studio_clips_v1";
const CUSTOM_VOICES_STORAGE_KEY = "natural_voice_studio_custom_voices_v1";

// Retrieve saved clips from localStorage
export function loadSavedClips(): GeneratedClip[] {
  try {
    const raw = localStorage.getItem(CLIPS_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load clips from localStorage:", e);
    return [];
  }
}

// Persist clips to localStorage
export function persistClips(clips: GeneratedClip[]): void {
  try {
    // Keep max 40 clips to avoid localStorage quota overflow
    const trimmed = clips.slice(0, 40);
    localStorage.setItem(CLIPS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch (e) {
    console.error("Failed to save clips to localStorage:", e);
  }
}

// Retrieve trained custom voices from localStorage
export function loadCustomVoices(): CustomVoiceProfile[] {
  try {
    const raw = localStorage.getItem(CUSTOM_VOICES_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load custom voices from localStorage:", e);
    return [];
  }
}

// Persist trained custom voices to localStorage
export function persistCustomVoices(voices: CustomVoiceProfile[]): void {
  const trimmed = voices.slice(0, 12);
  try {
    localStorage.setItem(CUSTOM_VOICES_STORAGE_KEY, JSON.stringify(trimmed));
  } catch (e) {
    console.warn("Storage quota tight, persisting trained voice profiles without cached audition clip:", e);
    try {
      const compact = trimmed.map(({ referenceAudioUrl: _omit, ...rest }) => rest);
      localStorage.setItem(CUSTOM_VOICES_STORAGE_KEY, JSON.stringify(compact));
    } catch (innerErr) {
      console.error("Failed to save custom voices to localStorage:", innerErr);
    }
  }
}

// Convert a CustomVoiceProfile into a selectable Voice persona
export function customProfileToVoice(profile: CustomVoiceProfile): Voice {
  const genderNorm =
    profile.genderLabel.toLowerCase().includes("female")
      ? "Female"
      : profile.genderLabel.toLowerCase().includes("male")
      ? "Male"
      : "Neutral";

  return {
    id: profile.id,
    name: profile.name,
    gender: genderNorm,
    accent: profile.accentNote || "Personal Voice",
    timbre: `${profile.acousticProfile.vocalRegister} (${profile.acousticProfile.fundamentalHz}Hz)`,
    description: profile.acousticProfile.timbreSummary,
    suggestedStyles: ["natural", "narrative", "cheerful", "professional"],
    samplePhrase: `Hi, I'm ${profile.name}. This is my trained neural voice profile speaking naturally.`,
    color: profile.color || "from-fuchsia-500 to-indigo-500",
    isCustom: true,
    customProfile: profile,
  };
}

// Format duration in seconds to MM:SS or SS.S
export function formatDuration(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

// Download Audio Blob or Data URL as WAV file to Android Downloads
export function downloadAudioFile(audioUrl: string, fileName = "voice-creation.wav"): void {
  const link = document.createElement("a");
  link.href = audioUrl;
  link.download = fileName.endsWith(".wav") ? fileName : `${fileName}.wav`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Trigger explicit Blob-based download link for audio
export function triggerBlobAudioDownload(audioUrl: string, fileName = "voice-creation.wav"): void {
  try {
    if (audioUrl.startsWith("data:")) {
      const parts = audioUrl.split(",");
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : "audio/wav";
      const binary = atob(parts[1]);
      const array = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        array[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([array], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName.endsWith(".wav") ? fileName : `${fileName}.wav`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
      return;
    }
  } catch (err) {
    console.warn("Failed to create blob from data URL, using direct download:", err);
  }

  // Fallback if URL is already blob or external
  downloadAudioFile(audioUrl, fileName);
}

// Browser Web Speech Synthesis fallback (if offline or instant preview wanted)
export function speakWithBrowserSpeech(
  text: string,
  rate = 1.0,
  pitch = 1.0,
  onEnd?: () => void,
  onError?: () => void
): SpeechSynthesisUtterance | null {
  if (!("speechSynthesis" in window)) {
    alert("Speech synthesis is not supported in this browser environment.");
    return null;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Math.max(0.5, Math.min(2.0, rate));
  utterance.pitch = Math.max(0.5, Math.min(1.8, pitch));

  const voices = window.speechSynthesis.getVoices();
  // Find a high quality English voice if available
  const preferred = voices.find(
    (v) => (v.lang.startsWith("en") && v.name.includes("Natural")) || v.name.includes("Google")
  ) || voices.find((v) => v.lang.startsWith("en")) || voices[0];

  if (preferred) {
    utterance.voice = preferred;
  }

  if (onEnd) utterance.onend = onEnd;
  if (onError) utterance.onerror = onError;

  window.speechSynthesis.speak(utterance);
  return utterance;
}

export function stopBrowserSpeech(): void {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
