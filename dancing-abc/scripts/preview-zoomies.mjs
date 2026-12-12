// Contact sheet of cut Zoomies poses on a coloured background (checks transparency).
// Usage: node scripts/preview-zoomies.mjs A B C   -> ../zoomies/preview_cut.png
import { execFileSync } from "node:child_process";
import path from "node:path";

const POSES = ["stand", "wave", "jump", "lean", "spin", "action"];
const letters = process.argv.slice(2);
const CELL = 220;
const inputs = [];
const filters = [`color=c=0x8fd3c8:s=${CELL * 6}x${CELL * letters.length}[bg0]`];
let last = "bg0", n = 0;
letters.forEach((L, r) => POSES.forEach((p, c) => {
  inputs.push("-i", path.join("public/sets/zoomies", `${L}_${p}.png`));
  filters.push(`[${n}:v]scale=${CELL - 10}:${CELL - 10}:force_original_aspect_ratio=decrease[s${n}]`);
  filters.push(`[${last}][s${n}]overlay=x=${c * CELL + 5}+(${CELL - 10}-w)/2:y=${r * CELL + 5}+(${CELL - 10}-h)/2[bg${n + 1}]`);
  last = `bg${n + 1}`; n++;
}));
execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", filters.join(";"), "-map", `[${last}]`, "-frames:v", "1", "../zoomies/preview_cut.png"]);
console.log("../zoomies/preview_cut.png");
