export interface AudioDspMetrics {
  duration: number;
  avgPitchHz: number;
  pitchMinHz: number;
  pitchMaxHz: number;
  rmsEnergy: number;
  snrDb: number;
}

export interface ProcessedVoiceSample extends AudioDspMetrics {
  audioDataUrl: string;
}

// Convert Uint8Array to base64 safely without call-stack overflow
function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

// Mix AudioBuffer channels into mono Float32Array
function mixToMono(audioBuffer: AudioBuffer): Float32Array {
  const numChannels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  if (numChannels === 1) {
    return new Float32Array(audioBuffer.getChannelData(0));
  }
  const mono = new Float32Array(length);
  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] += channelData[i] / numChannels;
    }
  }
  return mono;
}

// Resample mono PCM samples to target sample rate using linear interpolation
function resampleMono(
  samples: Float32Array,
  sourceRate: number,
  targetRate: number
): Float32Array {
  if (sourceRate === targetRate) return samples;
  const ratio = sourceRate / targetRate;
  const newLength = Math.max(1, Math.floor(samples.length / ratio));
  const output = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const srcIdx = i * ratio;
    const low = Math.floor(srcIdx);
    const high = Math.min(samples.length - 1, low + 1);
    const frac = srcIdx - low;
    output[i] = samples[low] * (1 - frac) + samples[high] * frac;
  }
  return output;
}

// Gentle peak normalization for consistent mic training gain
function normalizeSamples(samples: Float32Array, targetPeak = 0.85): Float32Array {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  if (maxAbs < 0.005 || maxAbs >= targetPeak) return samples;
  const gain = Math.min(8, targetPeak / maxAbs);
  const normalized = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    normalized[i] = Math.max(-1, Math.min(1, samples[i] * gain));
  }
  return normalized;
}

// Autocorrelation pitch estimation on a single audio frame
function estimateFramePitchHz(frame: Float32Array, sampleRate: number): number | null {
  const minFreq = 65;
  const maxFreq = 420;
  const minLag = Math.floor(sampleRate / maxFreq);
  const maxLag = Math.min(frame.length - 1, Math.floor(sampleRate / minFreq));

  let energy = 0;
  for (let i = 0; i < frame.length; i++) {
    energy += frame[i] * frame[i];
  }
  const rms = Math.sqrt(energy / frame.length);
  if (rms < 0.015) return null; // Skip silent / unvoiced frames

  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let num = 0;
    let denA = 0;
    let denB = 0;
    for (let i = 0; i < frame.length - lag; i++) {
      const a = frame[i];
      const b = frame[i + lag];
      num += a * b;
      denA += a * a;
      denB += b * b;
    }
    const denom = Math.sqrt(denA * denB);
    const corr = denom > 0 ? num / denom : 0;
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  if (bestLag > 0 && bestCorr > 0.55) {
    return sampleRate / bestLag;
  }
  return null;
}

// Extract real pitch, RMS energy, and SNR metrics from PCM audio
export function analyzeAudioDspMetrics(audioBuffer: AudioBuffer): AudioDspMetrics {
  const sampleRate = audioBuffer.sampleRate;
  const mono = mixToMono(audioBuffer);
  const duration = Number(audioBuffer.duration.toFixed(2));

  // Compute frame-level RMS energies (30ms windows)
  const frameSize = Math.max(256, Math.floor(sampleRate * 0.03));
  const hopSize = Math.floor(frameSize * 0.5);
  const frameRmsList: number[] = [];
  const pitches: number[] = [];

  let sumSq = 0;
  for (let i = 0; i < mono.length; i++) {
    sumSq += mono[i] * mono[i];
  }
  const totalRms = Math.sqrt(sumSq / Math.max(1, mono.length));

  for (let start = 0; start + frameSize <= mono.length; start += hopSize) {
    const frame = mono.subarray(start, start + frameSize);
    let frameSum = 0;
    for (let j = 0; j < frame.length; j++) {
      frameSum += frame[j] * frame[j];
    }
    const frameRms = Math.sqrt(frameSum / frame.length);
    frameRmsList.push(frameRms);

    const f0 = estimateFramePitchHz(frame, sampleRate);
    if (f0 !== null) {
      pitches.push(f0);
    }
  }

  // Estimate SNR from 15th percentile (noise floor) vs 85th percentile (speech signal)
  let snrDb = 20;
  if (frameRmsList.length > 4) {
    const sorted = [...frameRmsList].sort((a, b) => a - b);
    const noiseFloor = Math.max(1e-5, sorted[Math.floor(sorted.length * 0.15)]);
    const speechPeak = Math.max(noiseFloor * 1.5, sorted[Math.floor(sorted.length * 0.85)]);
    snrDb = Math.max(6, Math.min(45, Math.round(20 * Math.log10(speechPeak / noiseFloor))));
  }

  // Filter pitch outliers using median +/- 45%
  let avgPitchHz = 0;
  let pitchMinHz = 0;
  let pitchMaxHz = 0;
  if (pitches.length > 0) {
    const sortedPitches = [...pitches].sort((a, b) => a - b);
    const median = sortedPitches[Math.floor(sortedPitches.length / 2)];
    const filtered = sortedPitches.filter((p) => p >= median * 0.65 && p <= median * 1.45);
    const valid = filtered.length > 0 ? filtered : sortedPitches;
    avgPitchHz = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
    pitchMinHz = Math.round(valid[Math.floor(valid.length * 0.1)] || valid[0]);
    pitchMaxHz = Math.round(valid[Math.floor(valid.length * 0.9)] || valid[valid.length - 1]);
  }

  return {
    duration,
    avgPitchHz,
    pitchMinHz,
    pitchMaxHz,
    rmsEnergy: Number(totalRms.toFixed(4)),
    snrDb,
  };
}

// Encode AudioBuffer to 16kHz 16-bit mono WAV Data URL
export function encodeMonoWavDataUrl(
  audioBuffer: AudioBuffer,
  targetSampleRate = 16000
): { dataUrl: string; duration: number } {
  const mono = mixToMono(audioBuffer);
  // Trim up to max 22 seconds per calibration sample so payload stays compact
  const maxSourceSamples = Math.min(mono.length, Math.floor(audioBuffer.sampleRate * 22));
  const sliced = mono.subarray(0, maxSourceSamples);
  const resampled = resampleMono(sliced, audioBuffer.sampleRate, targetSampleRate);
  const normalized = normalizeSamples(resampled);

  const dataSize = normalized.length * 2;
  const wavBytes = new Uint8Array(44 + dataSize);
  const view = new DataView(wavBytes.buffer);

  // RIFF header
  view.setUint32(0, 0x52494646, false); // "RIFF"
  view.setUint32(4, 36 + dataSize, true);
  view.setUint32(8, 0x57415645, false); // "WAVE"
  // fmt chunk
  view.setUint32(12, 0x666d7420, false); // "fmt "
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  // data chunk
  view.setUint32(36, 0x64617461, false); // "data"
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < normalized.length; i++) {
    const s = Math.max(-1, Math.min(1, normalized[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const base64 = uint8ToBase64(wavBytes);
  return {
    dataUrl: `data:audio/wav;base64,${base64}`,
    duration: Number((normalized.length / targetSampleRate).toFixed(2)),
  };
}

// Decode recorded MediaRecorder Blob or uploaded file into DSP metrics + 16kHz WAV Data URL
export async function processRecordedBlob(blob: Blob): Promise<ProcessedVoiceSample> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    const metrics = analyzeAudioDspMetrics(audioBuffer);
    const wav = encodeMonoWavDataUrl(audioBuffer, 16000);
    return {
      ...metrics,
      duration: metrics.duration || wav.duration,
      audioDataUrl: wav.dataUrl,
    };
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

// Pick best supported MediaRecorder MIME type for current browser
export function getSupportedRecordingMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return undefined;
}
