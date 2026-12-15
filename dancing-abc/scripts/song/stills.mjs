// Stills of a song video at chosen moments, for checking a scene by eye (bundles once, so many stills are quick).
//   node scripts/song/stills.mjs <songId> <setId> <choreo | options JSON> <outDir> <moment...>
//   options JSON = the song's options of a video (src/formats/song/options.ts), e.g. '{"choreo":"mix","scenes":{"letter":["balloon"]}}'
//   a moment is seconds ("17.9"), or a beat written "b28.5" (beats from the song's first beat)
// Writes <outDir>/<moment>.jpg at half size, and <outDir>/sheet.jpg with all of them side by side.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { writeWordIndex } from "../lib/words.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const [song, set, choreo, outDir, ...moments] = process.argv.slice(2);
if (!song || !set || !choreo || !outDir || !moments.length) {
  console.error("usage: node scripts/song/stills.mjs <songId> <setId> <choreo | options JSON> <outDir> <seconds | b<beat>...>");
  process.exit(1);
}
const map = JSON.parse(fs.readFileSync(path.join(root, "src/formats/song/songs", `${song}.json`), "utf8"));
const inputProps = { script: map, set, options: choreo.startsWith("{") ? JSON.parse(choreo) : { choreo }, debug: false };
fs.mkdirSync(outDir, { recursive: true });
// the videos import the list of the word pictures, made on this machine
writeWordIndex();
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
const files = [];
// the bundle is a copy of public/ (about 130 MB) in the temp folder: it goes when the stills are made, or the disk fills up
process.on("exit", () => fs.rmSync(serveUrl, { recursive: true, force: true }));
const composition = await selectComposition({ serveUrl, id: "song", inputProps });
for (const m of moments) {
  const sec = m.startsWith("b") ? map.firstBeatSec + (parseFloat(m.slice(1)) * 60) / map.bpm : parseFloat(m);
  const frame = Math.max(0, Math.min(composition.durationInFrames - 1, Math.round(sec * composition.fps)));
  const output = path.join(outDir, `${m}.jpg`);
  await renderStill({ serveUrl, composition, inputProps, frame, output, imageFormat: "jpeg", jpegQuality: 85, scale: 0.5, chromiumOptions: { gl: "angle" } });
  files.push(output);
}
const cols = Math.min(3, files.length);
const rows = Math.ceil(files.length / cols);
const args = files.flatMap((f) => ["-i", f]);
const layout = files.map((_, k) => `${(k % cols) * 960}_${Math.floor(k / cols) * 540}`).join("|");
const filter = files.length > 1 ? `${files.map((_, k) => `[${k}:v]`).join("")}xstack=inputs=${files.length}:layout=${layout}:fill=white[o]` : "[0:v]null[o]";
const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args, "-filter_complex", filter, "-map", "[o]", "-frames:v", "1", path.join(outDir, "sheet.jpg")], { encoding: "utf8" });
if (r.status !== 0) console.error(r.stderr);
console.log(`${files.length} ảnh → ${path.join(outDir, "sheet.jpg")} (${cols}×${rows})`);
