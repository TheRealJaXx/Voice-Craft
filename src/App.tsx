import React, { useState, useEffect } from "react";
import { AndroidFrame } from "./components/AndroidFrame";
import { TopAppBar } from "./components/TopAppBar";
import { BottomNavigation, NavTab } from "./components/BottomNavigation";
import { VoiceSelector } from "./components/VoiceSelector";
import { StyleSelector } from "./components/StyleSelector";
import { AudioPlayerWaveform } from "./components/AudioPlayerWaveform";
import { DialogueSynthesizer } from "./components/DialogueSynthesizer";
import { TemplatePicker } from "./components/TemplatePicker";
import { SavedClipsLibrary } from "./components/SavedClipsLibrary";
import { InfoModal } from "./components/InfoModal";
import { PersonalityStudio } from "./components/PersonalityStudio";
import { ScriptFeelCard } from "./components/ScriptFeelCard";
import { VoiceTrainingStudio } from "./components/VoiceTrainingStudio";
import { VOICES, VOICE_STYLES } from "./data/voices";
import { Voice, GeneratedClip, PresetTemplate, ScriptFeelAnalysis, CustomVoiceProfile } from "./types";
import {
  loadSavedClips,
  persistClips,
  loadCustomVoices,
  persistCustomVoices,
  customProfileToVoice,
  speakWithBrowserSpeech,
  triggerBlobAudioDownload,
} from "./utils/audio";
import {
  Sparkles,
  RefreshCw,
  Trash2,
  ClipboardPaste,
  Sliders,
  AlertCircle,
  Volume2,
  Wand2,
  Download,
  Headphones,
} from "lucide-react";

const INITIAL_PROMPT =
  "Every great discovery begins with a quiet question. When we listen closely to the rhythm of human thought, we find that communication isn't just about transmitting information—it is about connection, empathy, and shared understanding.";

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>("create");
  const [isPhoneFrame, setIsPhoneFrame] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState<Voice>(VOICES[0]);
  const [selectedStyleId, setSelectedStyleId] = useState<string>("natural");
  const [personality, setPersonality] = useState<string>("");
  const [scriptAnalysis, setScriptAnalysis] = useState<ScriptFeelAnalysis | null>(null);
  const [isAnalyzingScript, setIsAnalyzingScript] = useState<boolean>(false);
  const [text, setText] = useState<string>(INITIAL_PROMPT);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [speechPitch, setSpeechPitch] = useState<number>(1.0);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [activeClip, setActiveClip] = useState<GeneratedClip | null>(null);
  const [savedClips, setSavedClips] = useState<GeneratedClip[]>([]);
  const [customVoices, setCustomVoices] = useState<CustomVoiceProfile[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoModalOpen, setInfoModalOpen] = useState<boolean>(false);

  // Load saved clips & trained custom voices on mount
  useEffect(() => {
    const loaded = loadSavedClips();
    setSavedClips(loaded);
    if (loaded.length > 0) {
      setActiveClip(loaded[0]);
    }
    const loadedVoices = loadCustomVoices();
    setCustomVoices(loadedVoices);
  }, []);

  const handleSaveCustomVoice = (profile: CustomVoiceProfile) => {
    const updated = [profile, ...customVoices.filter((v) => v.id !== profile.id)];
    setCustomVoices(updated);
    persistCustomVoices(updated);
  };

  const handleDeleteCustomVoice = (voiceId: string) => {
    const updated = customVoices.filter((v) => v.id !== voiceId);
    setCustomVoices(updated);
    persistCustomVoices(updated);
    if (selectedVoice.id === voiceId) {
      setSelectedVoice(VOICES[0]);
    }
  };

  const handleSelectVoice = (voice: Voice) => {
    setSelectedVoice(voice);
    if (voice.isCustom && voice.customProfile) {
      setSpeechRate(Number(voice.customProfile.acousticProfile.calibratedRate.toFixed(2)));
      setSpeechPitch(Number(voice.customProfile.acousticProfile.calibratedPitch.toFixed(2)));
    }
  };

  const handleUseCustomVoice = (profile: CustomVoiceProfile) => {
    const asVoice = customProfileToVoice(profile);
    handleSelectVoice(asVoice);
    setCurrentTab("create");
  };

  // Update clips helper
  const handleSaveClip = (newClip: GeneratedClip) => {
    const updated = [newClip, ...savedClips.filter((c) => c.id !== newClip.id)];
    setSavedClips(updated);
    persistClips(updated);
    setActiveClip(newClip);
  };

  const handleToggleFavorite = (clipId: string) => {
    const updated = savedClips.map((c) =>
      c.id === clipId ? { ...c, isFavorite: !c.isFavorite } : c
    );
    setSavedClips(updated);
    persistClips(updated);
    if (activeClip && activeClip.id === clipId) {
      setActiveClip({ ...activeClip, isFavorite: !activeClip.isFavorite });
    }
  };

  const handleDeleteClip = (clipId: string) => {
    const updated = savedClips.filter((c) => c.id !== clipId);
    setSavedClips(updated);
    persistClips(updated);
    if (activeClip && activeClip.id === clipId) {
      setActiveClip(updated.length > 0 ? updated[0] : null);
    }
  };

  const handleDownloadLastAudio = () => {
    if (!activeClip || !activeClip.audioUrl) return;
    const safeFilename = `natural-voice-${activeClip.voiceName.toLowerCase()}-${activeClip.id}.wav`;
    triggerBlobAudioDownload(activeClip.audioUrl, safeFilename);
  };

  // Analyze Script Sonic Feel
  const handleAnalyzeScriptFeel = async () => {
    if (!text.trim()) {
      setErrorMessage("Please enter or paste a script to analyze its sound feel.");
      return;
    }

    setIsAnalyzingScript(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/script/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze script sonic feel.");
      }

      setScriptAnalysis(data.analysis);
    } catch (err: unknown) {
      console.warn("Script analysis error:", err);
      const msg = err instanceof Error ? err.message : "Error analyzing script.";
      setErrorMessage(msg);
    } finally {
      setIsAnalyzingScript(false);
    }
  };

  const handleApplyScriptFeelSettings = (suggested: {
    voice: string;
    style: string;
    rate: number;
    pitch: number;
    personality: string;
  }) => {
    const matchedVoice =
      VOICES.find((v) => v.name.toLowerCase() === suggested.voice.toLowerCase()) || selectedVoice;
    setSelectedVoice(matchedVoice);
    setSelectedStyleId(suggested.style);
    setSpeechRate(Math.max(0.7, Math.min(1.5, Number(suggested.rate.toFixed(2)))));
    setSpeechPitch(Math.max(0.7, Math.min(1.5, Number(suggested.pitch.toFixed(2)))));
    if (suggested.personality) {
      setPersonality(suggested.personality);
    }
  };

  // Generate Single Voice via Gemini TTS API
  const handleGenerateVoice = async () => {
    if (!text.trim()) {
      setErrorMessage("Please enter some text to generate a voice.");
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim(),
          voiceName: selectedVoice.name,
          style: selectedStyleId,
          personality: personality.trim(),
          customVoiceProfile: selectedVoice.isCustom ? selectedVoice.customProfile : undefined,
          rate: speechRate,
          pitch: speechPitch,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate speech audio.");
      }

      const styleObj = VOICE_STYLES.find((s) => s.id === selectedStyleId);
      const newClip: GeneratedClip = {
        id: Math.random().toString(36).substring(2, 10),
        text: text.trim(),
        voiceName: selectedVoice.name,
        style: styleObj ? styleObj.label : "Natural",
        personality: personality.trim() || undefined,
        audioUrl: data.audioUrl,
        duration: data.duration || 3.5,
        timestamp: Date.now(),
        isFavorite: false,
        sampleRate: data.sampleRate || 24000,
        characterCount: text.trim().length,
        wordCount: text.trim().split(/\s+/).filter(Boolean).length,
      };

      handleSaveClip(newClip);
    } catch (err: unknown) {
      console.warn("Server TTS call encountered issue, fallback available:", err);
      const errStr = err instanceof Error ? err.message : "Error synthesizing speech.";

      // Fallback: If API key is missing or network failure, provide browser speech synthesis
      setErrorMessage(`${errStr} Attempting browser device speech engine...`);
      const fallbackRate = selectedStyleId === "conspiracy" ? speechRate * 1.15 : speechRate;
      const fallbackPitch = selectedStyleId === "conspiracy" ? speechPitch * 1.08 : speechPitch;
      speakWithBrowserSpeech(text.trim(), fallbackRate, fallbackPitch);
    } finally {
      setIsGenerating(false);
    }
  };

  // Generate Multi-Speaker Dialogue
  const handleGenerateDialogue = async (payload: {
    text: string;
    speaker1Voice: string;
    speaker2Voice: string;
    speaker1Name: string;
    speaker2Name: string;
    personality?: string;
    speaker1CustomProfile?: CustomVoiceProfile;
    speaker2CustomProfile?: CustomVoiceProfile;
  }) => {
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: payload.text,
          isDialogue: true,
          personality: payload.personality,
          speaker1Voice: payload.speaker1Voice,
          speaker2Voice: payload.speaker2Voice,
          speaker1Name: payload.speaker1Name,
          speaker2Name: payload.speaker2Name,
          speaker1CustomProfile: payload.speaker1CustomProfile,
          speaker2CustomProfile: payload.speaker2CustomProfile,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate dialogue audio.");
      }

      const newClip: GeneratedClip = {
        id: Math.random().toString(36).substring(2, 10),
        text: payload.text.replace(/TTS the following conversation between [^:]+:\n/, ""),
        voiceName: `${payload.speaker1Voice} & ${payload.speaker2Voice}`,
        style: "Dialogue",
        personality: payload.personality,
        audioUrl: data.audioUrl,
        duration: data.duration || 5.0,
        timestamp: Date.now(),
        isFavorite: false,
        sampleRate: data.sampleRate || 24000,
        isDialogue: true,
        speaker1: payload.speaker1Voice,
        speaker2: payload.speaker2Voice,
        characterCount: payload.text.length,
        wordCount: payload.text.split(/\s+/).filter(Boolean).length,
      };

      handleSaveClip(newClip);
    } catch (err: unknown) {
      console.error("Dialogue error:", err);
      const msg = err instanceof Error ? err.message : "Dialogue synthesis failed.";
      setErrorMessage(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  // Handle Preset Template Selection
  const handleSelectTemplate = (template: PresetTemplate) => {
    setText(template.text);
    const matchedVoice = VOICES.find((v) => v.name === template.suggestedVoice) || VOICES[0];
    setSelectedVoice(matchedVoice);
    setSelectedStyleId(template.suggestedStyle);
    setCurrentTab("create");
  };

  const handlePasteClipboard = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        setText(clipText);
      }
    } catch {
      // Clipboard access rejected or not available
    }
  };

  const selectedStyleObj =
    VOICE_STYLES.find((s) => s.id === selectedStyleId) || VOICE_STYLES[0];

  return (
    <AndroidFrame
      isPhoneFrame={isPhoneFrame}
      onToggleFrame={() => setIsPhoneFrame(!isPhoneFrame)}
    >
      {/* Top App Bar */}
      <TopAppBar
        onOpenInfo={() => setInfoModalOpen(true)}
        savedCount={savedClips.length}
        onOpenLibrary={() => setCurrentTab("library")}
      />

      {/* Main Scrollable View */}
      <main className="flex-1 overflow-y-auto p-4 space-y-4 pb-6 scrollbar-thin scrollbar-thumb-neutral-800">
        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-800/80 text-rose-300 text-xs flex items-start justify-between gap-2 animate-shake">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-neutral-400 hover:text-white text-xs font-semibold px-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Active Audio Player (if active clip exists) */}
        {activeClip && (
          <AudioPlayerWaveform
            audioUrl={activeClip.audioUrl}
            voiceName={activeClip.voiceName}
            styleLabel={activeClip.style}
            personality={activeClip.personality}
            transcript={activeClip.text}
            duration={activeClip.duration}
            isFavorite={activeClip.isFavorite}
            onToggleFavorite={() => handleToggleFavorite(activeClip.id)}
          />
        )}

        {/* TAB 1: CREATE VIEW */}
        {currentTab === "create" && (
          <div className="space-y-4 animate-fadeIn">
            {/* Text Input Surface */}
            <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 shadow-sm space-y-2.5 text-left">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="speech-input-textarea"
                  className="text-xs font-semibold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Text to Speak</span>
                </label>

                <div className="flex items-center gap-1.5 text-neutral-400">
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[11px] transition-colors cursor-pointer"
                    title="Paste from clipboard"
                  >
                    <ClipboardPaste className="w-3 h-3" />
                    <span>Paste</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setText("")}
                    className="p-1 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer"
                    title="Clear text"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                id="speech-input-textarea"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type or paste anything you want the voice to naturally pronounce..."
                rows={4}
                className="w-full bg-neutral-950/80 rounded-xl p-3 text-xs md:text-sm text-neutral-100 placeholder-neutral-500 border border-neutral-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition-all resize-none leading-relaxed"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400 pt-1">
                <span className="font-mono">
                  {text.trim().split(/\s+/).filter(Boolean).length} words • {text.length} chars
                </span>

                <button
                  type="button"
                  id="analyze-script-btn"
                  disabled={isAnalyzingScript || !text.trim()}
                  onClick={handleAnalyzeScriptFeel}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600/30 to-purple-600/30 hover:from-indigo-600/50 hover:to-purple-600/50 border border-indigo-500/40 text-indigo-300 hover:text-white font-medium text-xs transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                  title="Analyze script to get acoustic sound feel and recommended personality"
                >
                  {isAnalyzingScript ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                      <span>Reading Script Feel...</span>
                    </>
                  ) : (
                    <>
                      <Headphones className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Read Script & Sense Sound Feel</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Script Sonic Vibe & Acoustic Analysis Card (when analyzed) */}
            {scriptAnalysis && (
              <ScriptFeelCard
                analysis={scriptAnalysis}
                onApplySettings={handleApplyScriptFeelSettings}
                onQuickPreviewFeel={handleGenerateVoice}
                onClose={() => setScriptAnalysis(null)}
                isGenerating={isGenerating}
              />
            )}

            {/* Voice Persona Selector */}
            <VoiceSelector
              selectedVoiceId={selectedVoice.id}
              onSelectVoice={handleSelectVoice}
              customVoices={customVoices}
              onOpenVoiceTrainer={() => setCurrentTab("my-voice")}
            />

            {/* Expression & Style Chips */}
            <StyleSelector
              selectedStyleId={selectedStyleId}
              onSelectStyle={setSelectedStyleId}
            />

            {/* Personality Studio: Expand on the Persona */}
            <PersonalityStudio
              personality={personality}
              onChangePersonality={setPersonality}
              selectedVoiceName={selectedVoice.name}
            />

            {/* Prosody Sliders: Speed & Pitch */}
            <div className="p-3.5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3 text-left">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Cadence & Pitch Tuning</span>
                </span>
                <span className="text-[10px] text-neutral-500">Fine Adjustments</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Speed Slider */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-neutral-300">
                    <span>Speed</span>
                    <span className="font-mono text-indigo-400">{speechRate.toFixed(2)}x</span>
                  </div>
                  <input
                    id="speech-rate-slider"
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.05}
                    value={speechRate}
                    onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="flex justify-between text-[10px] text-neutral-500">
                    <span>Relaxed</span>
                    <span>Standard</span>
                    <span>Brisk</span>
                  </div>
                </div>

                {/* Pitch Slider */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-neutral-300">
                    <span>Pitch</span>
                    <span className="font-mono text-indigo-400">{speechPitch.toFixed(2)}x</span>
                  </div>
                  <input
                    id="speech-pitch-slider"
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    value={speechPitch}
                    onChange={(e) => setSpeechPitch(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="flex justify-between text-[10px] text-neutral-500">
                    <span>Deep</span>
                    <span>Natural</span>
                    <span>High</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Primary Synthesize & Secondary Download Audio Actions */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
              <button
                id="generate-voice-primary-btn"
                type="button"
                disabled={isGenerating || !text.trim()}
                onClick={handleGenerateVoice}
                className="flex-1 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Synthesizing Human Voice...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-5 h-5" />
                    <span>Create Natural Voice with {selectedVoice.name}</span>
                  </>
                )}
              </button>

              <button
                id="download-audio-secondary-btn"
                type="button"
                disabled={isGenerating || !activeClip}
                onClick={handleDownloadLastAudio}
                title={
                  isGenerating
                    ? "Voice synthesis is processing..."
                    : activeClip
                    ? `Download latest audio (${activeClip.voiceName})`
                    : "Synthesize a voice first to download audio"
                }
                className="sm:w-auto px-4 py-3.5 rounded-2xl bg-neutral-900 hover:bg-neutral-800 active:bg-neutral-950 text-neutral-200 border border-neutral-700/80 hover:border-neutral-600 font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4 text-indigo-400" />
                <span>Download Audio</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: MY VOICE RECORDING & TRAINING STUDIO */}
        {currentTab === "my-voice" && (
          <VoiceTrainingStudio
            customVoices={customVoices}
            onSaveCustomVoice={handleSaveCustomVoice}
            onDeleteCustomVoice={handleDeleteCustomVoice}
            onSelectVoiceForUse={handleUseCustomVoice}
            selectedVoiceId={selectedVoice.id}
          />
        )}

        {/* TAB 3: DIALOGUE VIEW */}
        {currentTab === "dialogue" && (
          <DialogueSynthesizer
            onGenerateDialogue={handleGenerateDialogue}
            isGenerating={isGenerating}
            customVoices={customVoices}
          />
        )}

        {/* TAB 3: TEMPLATES VIEW */}
        {currentTab === "templates" && (
          <TemplatePicker onSelectTemplate={handleSelectTemplate} />
        )}

        {/* TAB 4: SAVED LIBRARY VIEW */}
        {currentTab === "library" && (
          <SavedClipsLibrary
            clips={savedClips}
            onPlayClip={setActiveClip}
            currentPlayingClipId={activeClip?.id || null}
            onToggleFavorite={handleToggleFavorite}
            onDeleteClip={handleDeleteClip}
          />
        )}
      </main>

      {/* Material 3 Bottom Navigation Bar */}
      <BottomNavigation
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        savedCount={savedClips.length}
      />

      {/* Information / Help Modal */}
      <InfoModal
        isOpen={infoModalOpen}
        onClose={() => setInfoModalOpen(false)}
      />
    </AndroidFrame>
  );
}
