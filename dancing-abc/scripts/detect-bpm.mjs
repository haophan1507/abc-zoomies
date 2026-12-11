// Estimate BPM + first downbeat of a music file so the letters dance on the beat.
// Usage: node scripts/detect-bpm.mjs public/music.mp3
// Needs ffmpeg on PATH. Result is an estimate: check it in Remotion Studio.
import { spawnSync } from "node:child_process";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/detect-bpm.mjs <audio file>");
  process.exit(1);
}

const SR = 11025;
const res = spawnSync(
  "ffmpeg",
  ["-v", "error", "-i", file, "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"],
  { maxBuffer: 1024 * 1024 * 1024 },
);
if (res.status !== 0) {
  console.error(res.stderr.toString());
  process.exit(1);
}
const buf = res.stdout;
const pcm = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
const durationSec = pcm.length / SR;

// Onset envelope: positive change in log energy of short frames
const HOP = 128; // ~11.6 ms
const WIN = 512;
const frames = Math.floor((pcm.length - WIN) / HOP);
const energy = new Float32Array(frames);
for (let i = 0; i < frames; i++) {
  let e = 0;
  const o = i * HOP;
  for (let k = 0; k < WIN; k++) e += pcm[o + k] * pcm[o + k];
  energy[i] = Math.log(1e-9 + e);
}
const onset = new Float32Array(frames);
for (let i = 1; i < frames; i++) onset[i] = Math.max(0, energy[i] - energy[i - 1]);
const mean = onset.reduce((a, b) => a + b, 0) / frames;
for (let i = 0; i < frames; i++) onset[i] = Math.max(0, onset[i] - mean);

const fpsEnv = SR / HOP;

// Autocorrelation over 60–200 BPM, gently weighted toward kids-song tempos (~110)
let best = { bpm: 0, score: -Infinity };
for (let bpm = 60; bpm <= 200; bpm += 0.25) {
  const lag = (60 / bpm) * fpsEnv;
  let s = 0;
  for (let i = 0; i + 4 * lag < frames; i++) {
    const a = onset[i];
    if (a === 0) continue;
    s +=
      a *
      (interp(onset, i + lag) + 0.5 * interp(onset, i + 2 * lag) + 0.25 * interp(onset, i + 4 * lag));
  }
  const weight = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 110) / 0.6, 2));
  const score = s * weight;
  if (score > best.score) best = { bpm, score };
}

function interp(arr, x) {
  const i = Math.floor(x);
  const t = x - i;
  return (arr[i] ?? 0) * (1 - t) + (arr[i + 1] ?? 0) * t;
}

// Fine search (±0.6 BPM, 0.01 steps): the beat grid over the WHOLE track that
// collects the most onset energy. Small BPM errors drift a lot over 3 minutes.
const combPhase = (bpm) => {
  const period = (60 / bpm) * fpsEnv;
  let bp = { off: 0, score: -Infinity };
  for (let off = 0; off < period; off += 0.5) {
    let s = 0;
    for (let x = off; x < frames; x += period) s += interp(onset, x);
    if (s > bp.score) bp = { off, score: s };
  }
  return bp;
};
let bestPhase = combPhase(best.bpm);
for (let bpm = best.bpm - 0.6; bpm <= best.bpm + 0.6; bpm += 0.01) {
  const bp = combPhase(bpm);
  if (bp.score > bestPhase.score) {
    bestPhase = bp;
    best = { ...best, bpm };
  }
}
const period = (60 / best.bpm) * fpsEnv;
// First beat = first grid point where the music is actually playing
let first = bestPhase.off;
const loud = energy.reduce((a, b) => Math.max(a, b), -Infinity) - 6;
while (first < frames && energy[Math.round(first)] < loud - 4) first += period;

// +40 ms: the energy window "sees" an onset before it happens (measured on click tracks)
const firstBeatSec = first / fpsEnv + 0.04;
console.log(
  JSON.stringify(
    {
      file,
      durationSec: +durationSec.toFixed(2),
      bpm: +best.bpm.toFixed(2),
      firstBeatSec: +firstBeatSec.toFixed(3),
      note: "Estimate. If letters feel half/double speed, use bpm/2 or bpm*2.",
    },
    null,
    2,
  ),
);
