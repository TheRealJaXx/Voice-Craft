import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "35mb" }));

// Helper: Convert raw 16-bit PCM Buffer to WAV Buffer
function pcmToWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1): Buffer {
  // Check if buffer already has RIFF header
  if (pcmBuffer.length >= 12 && pcmBuffer.subarray(0, 4).toString("ascii") === "RIFF") {
    return pcmBuffer;
  }

  const header = Buffer.alloc(44);
  const dataSize = pcmBuffer.length;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  // RIFF chunk descriptor
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8, "ascii");

  // fmt sub-chunk
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);

  // data sub-chunk
  header.write("data", 36, "ascii");
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

// Prebuilt voices supported by Gemini 3.1 Flash TTS
const PREBUILT_VOICES = [
  {
    id: "Kore",
    name: "Kore",
    gender: "Female",
    accent: "Natural / Neutral",
    timbre: "Warm & Conversational",
    description: "Gentle, expressive, friendly and exceptionally natural for reading, conversations and assistants.",
    suggestedStyles: ["Conversational", "Warm", "Narrative", "Calm"],
  },
  {
    id: "Puck",
    name: "Puck",
    gender: "Male",
    accent: "Dynamic",
    timbre: "Energetic & Playful",
    description: "Upbeat, youthful and clear with engaging inflection. Great for podcasts, announcements and storytelling.",
    suggestedStyles: ["Cheerful", "Energetic", "Conversational", "Storyteller"],
  },
  {
    id: "Charon",
    name: "Charon",
    gender: "Male",
    accent: "Deep",
    timbre: "Resonant & Authoritative",
    description: "Rich, deep, cinematic baritone. Ideal for audiobooks, documentaries, serious narratives and news.",
    suggestedStyles: ["Dramatic", "Professional", "Narrative", "News"],
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    gender: "Male",
    accent: "Direct",
    timbre: "Crisp & Confident",
    description: "Clear articulation, grounded cadence, and crisp tone. Perfect for tutorials, guides and announcements.",
    suggestedStyles: ["Professional", "Conversational", "Direct"],
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    gender: "Female",
    accent: "Airy / Soft",
    timbre: "Peaceful & Calming",
    description: "Soft, soothing, and atmospheric. Perfect for meditation guides, bedtime stories and relaxation.",
    suggestedStyles: ["Calm", "Meditative", "Empathetic", "Storyteller"],
  },
];

// Available expressive styles
const STYLES_PROMPT_PREFIX: Record<string, string> = {
  natural: "Say naturally with human conversational cadence: ",
  cheerful: "Say cheerfully, with enthusiastic and joyful inflection: ",
  calm: "Say in a peaceful, soothing and relaxing whisper-soft tone: ",
  professional: "Deliver in a clear, polished, authoritative and professional presentation tone: ",
  narrative: "Read with captivating, immersive audiobook storytelling cadence and dramatic pacing: ",
  dramatic: "Say with intense emotion, cinematic gravitas and theatrical depth: ",
  news: "Read as a crisp, articulate and authoritative news broadcast anchor: ",
  empathetic: "Speak with deep warmth, empathy, kindness and comfort: ",
  conspiracy: "Say in an intense, suspicious, urgent whisper-adjacent tone like an undercover conspiracy theorist revealing forbidden secrets, looking over their shoulder with conspiratorial skepticism, erratic cadence, and dramatic intrigue: ",
};

// Lazy Gemini clients initialization
let genAIClient: GoogleGenAI | null = null;
let ttsAIClient: GoogleGenAI | null = null;

function getGenAI(): GoogleGenAI {
  if (!genAIClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.");
    }
    genAIClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return genAIClient;
}

// speechMetadata and speechConfig require apiVersion: "v1beta"
function getTtsAI(): GoogleGenAI {
  if (!ttsAIClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.");
    }
    ttsAIClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return ttsAIClient;
}

function extractFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || "Unknown error");
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    // not JSON
  }
  return raw;
}

function isTransientError(err: unknown): boolean {
  const anyErr = err as { status?: number; code?: number; message?: string } | undefined;
  const status = anyErr?.status || anyErr?.code;
  if (status === 503 || status === 429 || status === 500 || status === 504) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err || "")).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("429") ||
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("econnreset")
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateAnalysisWithFailover(
  ai: GoogleGenAI,
  requestParams: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">
) {
  try {
    return await withTimeout(
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        ...requestParams,
      }),
      4500,
      "gemini-4-hydrogen"
    );
  } catch (err) {
    if (!isTransientError(err)) throw err;
    console.warn("gemini-4-hydrogen busy/slow, failing over to gemini-3.5-flash-lite:", extractFriendlyError(err));
    try {
      return await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        ...requestParams,
      });
    } catch (liteErr) {
      if (!isTransientError(liteErr)) throw liteErr;
      await new Promise((r) => setTimeout(r, 800));
      return await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        ...requestParams,
      });
    }
  }
}

async function generateTtsWithRetry(
  ttsAi: GoogleGenAI,
  primaryModel: string,
  requestParams: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">,
  allowLiteFallback = false
) {
  try {
    return await ttsAi.models.generateContent({
      model: primaryModel,
      ...requestParams,
    });
  } catch (err) {
    if (!isTransientError(err)) throw err;
    await new Promise((r) => setTimeout(r, 700));
    try {
      return await ttsAi.models.generateContent({
        model: primaryModel,
        ...requestParams,
      });
    } catch (retryErr) {
      if (allowLiteFallback && primaryModel !== "gemini-3.8-flash-lite-tts" && isTransientError(retryErr)) {
        console.warn("Primary TTS model busy, falling back to gemini-3.8-flash-lite-tts");
        return await ttsAi.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
          ...requestParams,
        });
      }
      throw retryErr;
    }
  }
}

// 1. Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    hasApiKey: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

// 2. Get list of prebuilt voices
app.get("/api/voices", (_req, res) => {
  res.json({
    voices: PREBUILT_VOICES,
    defaultVoice: "Kore",
  });
});

// 3. Generate Speech API (Single Speaker, Custom Trained Voice Design & Multi Speaker)
app.post("/api/tts/generate", async (req, res) => {
  try {
    const {
      text,
      voiceName = "Kore",
      style = "natural",
      personality,
      customVoiceProfile,
      isDialogue = false,
      speaker1Voice = "Kore",
      speaker2Voice = "Puck",
      speaker1Name = "Speaker 1",
      speaker2Name = "Speaker 2",
      speaker1CustomProfile,
      speaker2CustomProfile,
    } = req.body;

    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return res.status(400).json({ error: "Text is required for voice generation." });
    }

    const cleanText = text.trim();
    if (cleanText.length > 3000) {
      return res.status(400).json({ error: "Text exceeds maximum limit of 3,000 characters." });
    }

    const ttsAi = getTtsAI();

    let base64Audio = "";

    if (isDialogue) {
      const sp1Anchor =
        speaker1CustomProfile?.acousticProfile?.baseAnchorVoice || speaker1Voice || "Kore";
      const sp2Anchor =
        speaker2CustomProfile?.acousticProfile?.baseAnchorVoice || speaker2Voice || "Puck";

      const sp1Style = speaker1CustomProfile?.acousticProfile?.voiceDesignPrompt
        ? `Embody this speaker's exact vocal identity: ${speaker1CustomProfile.acousticProfile.voiceDesignPrompt}`
        : "Natural expressive conversationalist";
      const sp2Style = speaker2CustomProfile?.acousticProfile?.voiceDesignPrompt
        ? `Embody this speaker's exact vocal identity: ${speaker2CustomProfile.acousticProfile.voiceDesignPrompt}`
        : "Natural expressive conversationalist";

      const sceneDirective =
        personality && typeof personality === "string" && personality.trim().length > 0
          ? ` Scene atmosphere: ${personality.trim()}.`
          : "";

      const cleanedLines = cleanText
        .replace(/^TTS the following conversation between [^:]+:\s*/i, "")
        .split("\n")
        .map((line: string) => line.trim())
        .filter(Boolean);

      const parts = cleanedLines.map((line: string) => {
        const isSp1 = line.toLowerCase().startsWith(`${String(speaker1Name).toLowerCase()}:`);
        const isSp2 = line.toLowerCase().startsWith(`${String(speaker2Name).toLowerCase()}:`);
        const speakerLabel = isSp2 ? speaker2Name : speaker1Name;
        const speakerStyle = (isSp2 ? sp2Style : sp1Style) + sceneDirective;
        const spokenLine = isSp1 || isSp2 ? line : `${speakerLabel}: ${line}`;

        return {
          text: spokenLine,
          speechMetadata: {
            speaker: speakerLabel,
            style: speakerStyle,
          },
        };
      });

      const response = await generateTtsWithRetry(
        ttsAi,
        "gemini-3.8-flash-tts",
        {
          contents: [
            {
              role: "user",
              parts:
                parts.length > 0
                  ? parts
                  : [
                      {
                        text: cleanText,
                        speechMetadata: {
                          speaker: speaker1Name,
                          style: sp1Style + sceneDirective,
                        },
                      },
                    ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: speaker1Name,
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: sp1Anchor },
                    },
                  },
                  {
                    speaker: speaker2Name,
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: sp2Anchor },
                    },
                  },
                ],
              },
            },
          },
        },
        false
      );

      base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
    } else {
      // Single speaker synthesis (with optional custom trained voice design & personality)
      const styleDirective = (STYLES_PROMPT_PREFIX[style] || STYLES_PROMPT_PREFIX.natural)
        .replace(/:\s*$/, "")
        .trim();

      const hasCustomVoice = Boolean(customVoiceProfile?.acousticProfile?.voiceDesignPrompt);
      const hasPersonality = Boolean(
        personality && typeof personality === "string" && personality.trim().length > 0
      );

      const styleSegments: string[] = [];
      if (hasCustomVoice) {
        styleSegments.push(
          `Custom trained voice blueprint: ${customVoiceProfile.acousticProfile.voiceDesignPrompt}`
        );
      }
      if (hasPersonality) {
        styleSegments.push(`Personality & backstory: ${personality.trim()}`);
      }
      styleSegments.push(`Delivery tone: ${styleDirective}`);

      const combinedStyle = styleSegments.join(". ");
      const targetAnchorVoice = hasCustomVoice
        ? customVoiceProfile.acousticProfile.baseAnchorVoice || "Kore"
        : voiceName || "Kore";

      // Use flagship Voice Design model when custom voice or custom personality is active
      const ttsModel =
        hasCustomVoice || hasPersonality ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";

      const response = await generateTtsWithRetry(
        ttsAi,
        ttsModel,
        {
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: cleanText,
                  speechMetadata: {
                    style: combinedStyle,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: targetAnchorVoice },
              },
            },
          },
        },
        true
      );

      base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
    }

    if (!base64Audio) {
      return res.status(502).json({
        error: "No audio data returned by voice generation model. Please try again or adjust your prompt.",
      });
    }

    // Ensure compliant WAV container (handles both complete WAV and raw 24kHz PCM)
    const rawBuffer = Buffer.from(base64Audio, "base64");
    const wavBuffer = pcmToWav(rawBuffer, 24000, 1);
    const finalBase64 = wavBuffer.toString("base64");
    const audioDataUrl = `data:audio/wav;base64,${finalBase64}`;

    // Approximate duration in seconds (24kHz, 16-bit mono = 48000 bytes/sec)
    const pcmLength = Math.max(0, wavBuffer.length - 44);
    const durationSeconds = Math.max(0.5, Number((pcmLength / 48000).toFixed(2)));

    res.json({
      success: true,
      audioBase64: finalBase64,
      audioUrl: audioDataUrl,
      duration: durationSeconds,
      mimeType: "audio/wav",
      sampleRate: 24000,
      voiceUsed: isDialogue
        ? `${speaker1CustomProfile?.name || speaker1Voice} & ${speaker2CustomProfile?.name || speaker2Voice}`
        : customVoiceProfile?.name || voiceName,
      characterCount: cleanText.length,
      wordCount: cleanText.split(/\s+/).filter(Boolean).length,
    });
  } catch (err: unknown) {
    console.error("TTS generation error:", err);
    const errorMessage = extractFriendlyError(err) || "Failed to synthesize voice";
    res.status(500).json({
      error: errorMessage,
      fallbackSuggestion: "Check your Gemini API key or try again.",
    });
  }
});

// 4. Analyze Script & Get Vibe / Feel for Speech Synthesis
app.post("/api/script/analyze", async (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== "string" || text.trim().length === 0) {
    return res.status(400).json({ error: "Text is required to analyze script." });
  }

  const cleanText = text.trim().substring(0, 2000);

  try {
    const ai = getGenAI();
    const prompt = `You are an acclaimed voice director and acoustic prosody maestro.
Read this voice script carefully to understand its soul, emotional undertones, tension, subtext, and how it should sound when performed aloud by a human voice actor:

"${cleanText}"

Determine:
1. What does this script feel like emotionally and acoustically?
2. What specific vocal personality, cadence, breathiness, and quirks should the speaker embody?
3. Which of the 5 personas best fits: Kore (warm/approachable), Puck (energetic/dynamic), Charon (deep/cinematic/dramatic), Fenrir (crisp/direct/authoritative), or Zephyr (gentle/calming/whisper)?
4. Which style best matches: natural, cheerful, calm, narrative, professional, dramatic, news, empathetic, or conspiracy?
5. Directorial performance notes and key moments.`;

    const response = await generateAnalysisWithFailover(ai, {
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            mood: {
              type: Type.STRING,
              description: "Emotional mood label, e.g., 'Paranoid Whispers & Secret Truths' or 'Warm Nostalgic Reverie'",
            },
            genre: {
              type: Type.STRING,
              description: "Genre category, e.g., 'Sci-Fi Mystery', 'Mindfulness', 'Dynamic Podcast', 'Noir Monologue'",
            },
            pacing: {
              type: Type.STRING,
              description: "Pacing guidance, e.g., 'Rapid & Urgent', 'Deliberate & Measured', 'Staccato with Hesitations'",
            },
            feelSummary: {
              type: Type.STRING,
              description: "A vivid 2-3 sentence overview describing exactly how this script should feel to the listener when spoken.",
            },
            acousticNotes: {
              type: Type.STRING,
              description: "Actionable audio cues on breathing pauses, pitch inflections, mic proximity, and vocal tension.",
            },
            suggestedPersonality: {
              type: Type.STRING,
              description: "A rich, evocative personality backstory prompt for the speaker (e.g. 'A sleep-deprived underground radio host who whispers urgently and pauses to check the perimeter').",
            },
            suggestedVoice: {
              type: Type.STRING,
              description: "Best persona: Kore, Puck, Charon, Fenrir, or Zephyr",
            },
            suggestedStyle: {
              type: Type.STRING,
              description: "Best style ID: natural, cheerful, calm, narrative, professional, dramatic, news, empathetic, or conspiracy",
            },
            suggestedRate: {
              type: Type.NUMBER,
              description: "Recommended speech rate (0.80 to 1.30, where 1.0 is normal)",
            },
            suggestedPitch: {
              type: Type.NUMBER,
              description: "Recommended pitch level (0.85 to 1.25, where 1.0 is normal)",
            },
            keyMoments: {
              type: Type.ARRAY,
              description: "Up to 3 notable phrases from the script with direct performance instructions",
              items: {
                type: Type.OBJECT,
                properties: {
                  quote: { type: Type.STRING, description: "Short line or phrase from the script" },
                  deliveryDirection: { type: Type.STRING, description: "Directorial delivery cue for this line" },
                },
                required: ["quote", "deliveryDirection"],
              },
            },
          },
          required: [
            "mood",
            "genre",
            "pacing",
            "feelSummary",
            "acousticNotes",
            "suggestedPersonality",
            "suggestedVoice",
            "suggestedStyle",
            "suggestedRate",
            "suggestedPitch",
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim());
    return res.json({ success: true, analysis: parsed });
  } catch (err: unknown) {
    console.error("Script analysis error:", err);
    const errorMessage = extractFriendlyError(err) || "Failed to analyze script sonic feel.";
    return res.status(500).json({ error: errorMessage });
  }
});

// 5. Train & Calibrate User's Own Voice Profile from Recorded Audio Samples
app.post("/api/voice-clone/train", async (req, res) => {
  try {
    const { voiceName, samples, accentHint } = req.body;

    if (!voiceName || typeof voiceName !== "string" || voiceName.trim().length === 0) {
      return res.status(400).json({ error: "Please provide a name for your custom voice." });
    }

    if (!Array.isArray(samples) || samples.length === 0) {
      return res.status(400).json({
        error: "At least one recorded voice calibration sample is required for training.",
      });
    }

    const validSamples = samples.slice(0, 6).filter((s) => s && typeof s.audioBase64 === "string" && s.audioBase64.length > 100);
    if (validSamples.length === 0) {
      return res.status(400).json({
        error: "Recorded audio samples appear empty. Please record your voice and try again.",
      });
    }

    const ai = getGenAI();
    const ttsAi = getTtsAI();

    // Aggregate client-side DSP telemetry across samples
    const totalDuration = validSamples.reduce((acc, s) => acc + (Number(s.duration) || 0), 0);
    const voicedPitchSamples = validSamples.filter((s) => Number(s.avgPitchHz) > 50);
    const avgFundamentalHz =
      voicedPitchSamples.length > 0
        ? Math.round(
            voicedPitchSamples.reduce((acc, s) => acc + Number(s.avgPitchHz), 0) /
              voicedPitchSamples.length
          )
        : 145;
    const minPitchHz =
      voicedPitchSamples.length > 0
        ? Math.round(Math.min(...voicedPitchSamples.map((s) => Number(s.pitchMinHz) || avgFundamentalHz)))
        : Math.max(70, avgFundamentalHz - 30);
    const maxPitchHz =
      voicedPitchSamples.length > 0
        ? Math.round(Math.max(...voicedPitchSamples.map((s) => Number(s.pitchMaxHz) || avgFundamentalHz)))
        : Math.min(380, avgFundamentalHz + 45);
    const avgSnr = Math.round(
      validSamples.reduce((acc, s) => acc + (Number(s.snrDb) || 18), 0) / validSamples.length
    );

    const dspSummaryLines = validSamples
      .map(
        (s, idx) =>
          `Sample ${idx + 1} (${s.promptCategory || "Speech"} - "${s.promptTitle || "Recording"}"): duration=${Number(s.duration || 0).toFixed(1)}s, avgF0=${Math.round(Number(s.avgPitchHz || 0))}Hz, range=${Math.round(Number(s.pitchMinHz || 0))}-${Math.round(Number(s.pitchMaxHz || 0))}Hz, SNR=${Math.round(Number(s.snrDb || 0))}dB, expectedScript="${s.promptText || ""}"`
      )
      .join("\n");

    const audioParts = validSamples.map((s) => {
      const cleanBase64 = s.audioBase64.includes(",")
        ? s.audioBase64.split(",")[1]
        : s.audioBase64;
      return {
        inlineData: {
          mimeType: s.mimeType || "audio/wav",
          data: cleanBase64,
        },
      };
    });

    const trainingPrompt = `You are a master acoustic speech scientist and Voice Design trainer.
Listen carefully to ALL of the user's recorded voice samples attached above and analyze their exact vocal identity so the neural TTS engine can emulate their voice as closely as possible.

DSP Telemetry captured from microphone samples:
- Voice Profile Name: "${voiceName.trim()}"
- Total Sample Duration: ${totalDuration.toFixed(1)} seconds across ${validSamples.length} recording(s)
- Measured Fundamental Frequency (F0): ~${avgFundamentalHz} Hz (range ${minPitchHz}-${maxPitchHz} Hz)
- Average Signal-to-Noise Ratio: ${avgSnr} dB
${accentHint ? `- User Accent/Style Note: ${accentHint}` : ""}

Per-sample telemetry:
${dspSummaryLines}

Your training task:
1. Transcribe accurately what the speaker actually said across the recordings (verifiedTranscript).
2. Characterize their true vocal register (e.g., Warm Baritone, Bright Tenor, Velvet Alto, Crisp Soprano), gender presentation, regional/accent coloration, breathiness, chest vs head resonance, consonant articulation, and rhythmic cadence.
3. Choose the single closest anatomical anchor voice from: Kore, Puck, Charon, Fenrir, or Zephyr.
   - Kore: balanced, warm female/neutral-high timbre
   - Zephyr: soft, airy, gentle female/neutral-high timbre
   - Puck: upbeat, bright, youthful male/tenor timbre
   - Fenrir: crisp, direct, mid-range male timbre
   - Charon: deep, resonant baritone/bass male timbre
4. Compute calibratedRate (0.85 to 1.18) and calibratedPitch (0.85 to 1.18) to fine-tune the anchor toward the speaker's cadence and pitch.
5. Craft a comprehensive, hyper-specific "voiceDesignPrompt" (2-4 dense sentences) describing the speaker's vocal tract warmth, resonance, pitch contour, tempo, breathing cadence, accent inflection, and distinctive vocal mannerisms so Gemini's Voice Design engine accurately reproduces their vocal signature.`;

    const analysisResponse = await generateAnalysisWithFailover(ai, {
      contents: {
        parts: [...audioParts, { text: trainingPrompt }],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fundamentalHz: { type: Type.NUMBER },
            pitchMinHz: { type: Type.NUMBER },
            pitchMaxHz: { type: Type.NUMBER },
            vocalRegister: { type: Type.STRING },
            genderLabel: { type: Type.STRING },
            accentNote: { type: Type.STRING },
            timbreSummary: { type: Type.STRING },
            cadenceNotes: { type: Type.STRING },
            articulationNotes: { type: Type.STRING },
            breathinessLevel: { type: Type.STRING },
            warmthScore: { type: Type.NUMBER },
            brightnessScore: { type: Type.NUMBER },
            expressivenessScore: { type: Type.NUMBER },
            baseAnchorVoice: { type: Type.STRING },
            calibratedRate: { type: Type.NUMBER },
            calibratedPitch: { type: Type.NUMBER },
            voiceDesignPrompt: { type: Type.STRING },
            verifiedTranscript: { type: Type.STRING },
            qualityScore: { type: Type.NUMBER },
          },
          required: [
            "fundamentalHz",
            "pitchMinHz",
            "pitchMaxHz",
            "vocalRegister",
            "genderLabel",
            "accentNote",
            "timbreSummary",
            "cadenceNotes",
            "articulationNotes",
            "breathinessLevel",
            "warmthScore",
            "brightnessScore",
            "expressivenessScore",
            "baseAnchorVoice",
            "calibratedRate",
            "calibratedPitch",
            "voiceDesignPrompt",
            "verifiedTranscript",
            "qualityScore",
          ],
        },
      },
    });

    const trained = JSON.parse((analysisResponse.text ?? "{}").trim());

    const allowedAnchors = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
    const baseAnchorVoice = allowedAnchors.includes(trained.baseAnchorVoice)
      ? trained.baseAnchorVoice
      : avgFundamentalHz < 135
      ? "Charon"
      : avgFundamentalHz < 165
      ? "Fenrir"
      : "Kore";

    const breathinessRaw = String(trained.breathinessLevel || "Moderate");
    const breathinessLevel: "Low" | "Moderate" | "Airy" =
      breathinessRaw === "Low" || breathinessRaw === "Airy" ? breathinessRaw : "Moderate";

    const acousticProfile = {
      fundamentalHz: Math.round(Number(trained.fundamentalHz) || avgFundamentalHz),
      pitchRangeHz: [
        Math.round(Number(trained.pitchMinHz) || minPitchHz),
        Math.round(Number(trained.pitchMaxHz) || maxPitchHz),
      ] as [number, number],
      vocalRegister: String(trained.vocalRegister || "Natural Mid-Range"),
      timbreSummary: String(trained.timbreSummary || "Balanced, natural human vocal warmth."),
      cadenceNotes: String(trained.cadenceNotes || "Steady conversational phrasing with clear pauses."),
      articulationNotes: String(trained.articulationNotes || "Clean consonant definition and natural vowel weight."),
      breathinessLevel,
      warmthScore: Math.min(100, Math.max(10, Math.round(Number(trained.warmthScore) || 72))),
      brightnessScore: Math.min(100, Math.max(10, Math.round(Number(trained.brightnessScore) || 64))),
      expressivenessScore: Math.min(100, Math.max(10, Math.round(Number(trained.expressivenessScore) || 75))),
      baseAnchorVoice,
      calibratedRate: Math.min(1.25, Math.max(0.8, Number(trained.calibratedRate) || 1.0)),
      calibratedPitch: Math.min(1.25, Math.max(0.8, Number(trained.calibratedPitch) || 1.0)),
      voiceDesignPrompt: String(
        trained.voiceDesignPrompt ||
          `Speak with a ${trained.vocalRegister || "natural"} register, ${trained.timbreSummary || "warm human tone"}, and ${trained.cadenceNotes || "authentic conversational pacing"}.`
      ),
      verifiedTranscript: String(trained.verifiedTranscript || ""),
      qualityScore: Math.min(
        100,
        Math.max(40, Math.round(Number(trained.qualityScore) || Math.min(96, 65 + validSamples.length * 10)))
      ),
    };

    // Synthesize a verification audition clip using the newly trained Voice Design blueprint
    const auditionScript = `Hi, I'm ${voiceName.trim()}. My custom voice profile is now trained and calibrated to my natural tone, cadence, and vocal style.`;
    let auditionAudioUrl = "";
    let auditionDuration = 3.5;

    try {
      const auditionResponse = await generateTtsWithRetry(
        ttsAi,
        "gemini-3.8-flash-tts",
        {
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: auditionScript,
                  speechMetadata: {
                    style: `Custom trained voice blueprint: ${acousticProfile.voiceDesignPrompt}`,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: baseAnchorVoice },
              },
            },
          },
        },
        true
      );

      const rawBase64 = auditionResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
      if (rawBase64) {
        const rawBuf = Buffer.from(rawBase64, "base64");
        const wavBuf = pcmToWav(rawBuf, 24000, 1);
        auditionAudioUrl = `data:audio/wav;base64,${wavBuf.toString("base64")}`;
        auditionDuration = Math.max(1.0, Number(((wavBuf.length - 44) / 48000).toFixed(2)));
      }
    } catch (auditionErr) {
      console.warn("Audition verification clip synthesis skipped:", auditionErr);
    }

    return res.json({
      success: true,
      profile: {
        name: voiceName.trim(),
        genderLabel: String(trained.genderLabel || "Custom"),
        accentNote: String(trained.accentNote || "Natural"),
        sampleCount: validSamples.length,
        totalTrainingSeconds: Number(totalDuration.toFixed(1)),
        acousticProfile,
      },
      auditionAudioUrl,
      auditionDuration,
    });
  } catch (err: unknown) {
    console.error("Voice training error:", err);
    const errorMessage = extractFriendlyError(err) || "Failed to train custom voice profile.";
    return res.status(500).json({ error: errorMessage });
  }
});

// Vite & Static file serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Natural Voice Studio Android Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
