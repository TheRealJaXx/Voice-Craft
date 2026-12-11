import React, { useState } from "react";
import { VOICES } from "../data/voices";
import { DialogueTurn, CustomVoiceProfile } from "../types";
import { Users, Plus, Trash2, Sparkles, MessageSquare, Play, RefreshCw } from "lucide-react";

interface DialogueSynthesizerProps {
  onGenerateDialogue: (payload: {
    text: string;
    speaker1Voice: string;
    speaker2Voice: string;
    speaker1Name: string;
    speaker2Name: string;
    personality?: string;
    speaker1CustomProfile?: CustomVoiceProfile;
    speaker2CustomProfile?: CustomVoiceProfile;
  }) => void;
  isGenerating: boolean;
  customVoices?: CustomVoiceProfile[];
}

const DEFAULT_TURNS: DialogueTurn[] = [
  {
    id: "1",
    speaker: "speaker1",
    text: "Did you hear that the new voice synthesis models can now mimic human pauses and emotional cadences?",
  },
  {
    id: "2",
    speaker: "speaker2",
    text: "I did! It sounds completely lifelike. You can barely tell it isn't two real people sitting in the same studio.",
  },
  {
    id: "3",
    speaker: "speaker1",
    text: "Exactly. The intonation and natural breathing make all the difference.",
  },
];

export const DialogueSynthesizer: React.FC<DialogueSynthesizerProps> = ({
  onGenerateDialogue,
  isGenerating,
  customVoices = [],
}) => {
  const [speaker1Voice, setSpeaker1Voice] = useState("Kore");
  const [speaker2Voice, setSpeaker2Voice] = useState("Puck");
  const [speaker1Name, setSpeaker1Name] = useState("Sarah");
  const [speaker2Name, setSpeaker2Name] = useState("Alex");
  const [scenePersonality, setScenePersonality] = useState("");
  const [turns, setTurns] = useState<DialogueTurn[]>(DEFAULT_TURNS);

  const handleAddTurn = (speaker: "speaker1" | "speaker2") => {
    const newTurn: DialogueTurn = {
      id: Math.random().toString(36).substring(2, 9),
      speaker,
      text: "",
    };
    setTurns([...turns, newTurn]);
  };

  const handleUpdateText = (id: string, text: string) => {
    setTurns(turns.map((t) => (t.id === id ? { ...t, text } : t)));
  };

  const handleDeleteTurn = (id: string) => {
    if (turns.length <= 1) return;
    setTurns(turns.filter((t) => t.id !== id));
  };

  const handleSynthesize = () => {
    // Format dialogue script for Gemini TTS
    const scriptLines = turns
      .filter((t) => t.text.trim().length > 0)
      .map((t) => {
        const name = t.speaker === "speaker1" ? speaker1Name : speaker2Name;
        return `${name}: ${t.text.trim()}`;
      });

    if (scriptLines.length === 0) return;

    const fullScript = `TTS the following conversation between ${speaker1Name} and ${speaker2Name}:\n${scriptLines.join(
      "\n"
    )}`;

    const sp1Custom = customVoices.find((c) => c.id === speaker1Voice);
    const sp2Custom = customVoices.find((c) => c.id === speaker2Voice);

    onGenerateDialogue({
      text: fullScript,
      speaker1Voice: sp1Custom ? sp1Custom.name : speaker1Voice,
      speaker2Voice: sp2Custom ? sp2Custom.name : speaker2Voice,
      speaker1Name,
      speaker2Name,
      personality: scenePersonality.trim() || undefined,
      speaker1CustomProfile: sp1Custom,
      speaker2CustomProfile: sp2Custom,
    });
  };

  return (
    <div className="space-y-4 p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 text-left">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-100">Multi-Speaker Dialogue Studio</h3>
            <p className="text-[11px] text-neutral-400">
              Synthesize natural interactions between two distinct human voices
            </p>
          </div>
        </div>
      </div>

      {/* Speaker Configuration Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-950/70 border border-neutral-800/80">
        {/* Speaker 1 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
              Speaker 1
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={speaker1Name}
              onChange={(e) => setSpeaker1Name(e.target.value)}
              placeholder="Name"
              className="w-1/2 px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
            />
            <select
              value={speaker1Voice}
              onChange={(e) => setSpeaker1Voice(e.target.value)}
              className="w-1/2 px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              {customVoices.length > 0 && (
                <optgroup label="My Trained Voices">
                  {customVoices.map((cv) => (
                    <option key={cv.id} value={cv.id}>
                      {cv.name} ({cv.acousticProfile.fundamentalHz}Hz)
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Studio Personas">
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.gender})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>

        {/* Speaker 2 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Speaker 2
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={speaker2Name}
              onChange={(e) => setSpeaker2Name(e.target.value)}
              placeholder="Name"
              className="w-1/2 px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-neutral-200 focus:outline-none focus:border-emerald-500"
            />
            <select
              value={speaker2Voice}
              onChange={(e) => setSpeaker2Voice(e.target.value)}
              className="w-1/2 px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-neutral-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {customVoices.length > 0 && (
                <optgroup label="My Trained Voices">
                  {customVoices.map((cv) => (
                    <option key={cv.id} value={cv.id}>
                      {cv.name} ({cv.acousticProfile.fundamentalHz}Hz)
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Studio Personas">
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.gender})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>
      </div>

      {/* Scene Personality Atmosphere */}
      <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-1">
        <label className="text-[11px] font-semibold text-neutral-300 flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-purple-400" />
          <span>Scene Atmosphere & Personality Dynamics (Optional)</span>
        </label>
        <input
          type="text"
          value={scenePersonality}
          onChange={(e) => setScenePersonality(e.target.value)}
          placeholder="e.g. Two conspiracy theorists urgently sharing secret files, or two lively friends bantering"
          className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-purple-500"
        />
      </div>

      {/* Conversation Script Flow */}
      <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
        {turns.map((turn, index) => {
          const isSp1 = turn.speaker === "speaker1";
          const speakerDisplayName = isSp1 ? speaker1Name : speaker2Name;
          const voiceTag = isSp1 ? speaker1Voice : speaker2Voice;

          return (
            <div
              key={turn.id}
              className={`p-3 rounded-xl border transition-all text-left ${
                isSp1
                  ? "bg-indigo-950/20 border-indigo-900/60 ml-0 mr-4"
                  : "bg-emerald-950/20 border-emerald-900/60 ml-4 mr-0"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold ${
                      isSp1 ? "text-indigo-300" : "text-emerald-300"
                    }`}
                  >
                    {speakerDisplayName || (isSp1 ? "Speaker 1" : "Speaker 2")}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-800 text-neutral-400 font-mono">
                    {voiceTag}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateText(
                        turn.id,
                        turn.speaker === "speaker1" ? "speaker2" : "speaker1"
                      )
                    }
                    className="text-[10px] text-neutral-400 hover:text-neutral-200 px-1.5 py-0.5 rounded bg-neutral-800 transition-colors"
                  >
                    Switch
                  </button>
                  {turns.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTurn(turn.id)}
                      className="text-neutral-400 hover:text-rose-400 p-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <textarea
                value={turn.text}
                onChange={(e) => handleUpdateText(turn.id, e.target.value)}
                placeholder={`What does ${speakerDisplayName || "this character"} say?`}
                rows={2}
                className="w-full bg-neutral-900/90 rounded-lg p-2 text-xs text-neutral-100 border border-neutral-800 focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>
          );
        })}
      </div>

      {/* Add Turns Buttons */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => handleAddTurn("speaker1")}
          className="flex-1 py-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {speaker1Name || "Speaker 1"}</span>
        </button>
        <button
          type="button"
          onClick={() => handleAddTurn("speaker2")}
          className="flex-1 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {speaker2Name || "Speaker 2"}</span>
        </button>
      </div>

      {/* Synthesize Dialogue Button */}
      <button
        id="synthesize-dialogue-btn"
        type="button"
        disabled={isGenerating}
        onClick={handleSynthesize}
        className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-600 hover:opacity-95 text-white font-bold text-sm shadow-lg shadow-purple-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
      >
        {isGenerating ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>Synthesizing Multi-Voice Conversation...</span>
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            <span>Synthesize Dialogue</span>
          </>
        )}
      </button>
    </div>
  );
};
