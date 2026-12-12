// Estimate BPM + first downbeat of a music file so the letters dance on the beat.
// Usage: node scripts/detect-bpm.mjs public/music.mp3
// Needs ffmpeg on PATH. Result is an estimate: check it in Remotion Studio.
import { detectBpm } from "./lib/bpm.mjs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/detect-bpm.mjs <audio file>");
  process.exit(1);
}
console.log(JSON.stringify({ file, ...detectBpm(file), note: "Estimate. If letters feel half/double speed, use bpm/2 or bpm*2." }, null, 2));
