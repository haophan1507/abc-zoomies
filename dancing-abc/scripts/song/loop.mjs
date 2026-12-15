// Make the looped long version of a song: node scripts/song/loop.mjs <songId>
//   reads  public/songs/<id>.mp3 and src/formats/song/songs/<id>.json (the hand-checked map of the short song)
//   writes public/songs/<id>-x2.mp3 and src/formats/song/songs/<id>-x2.json (always overwritten: both are derived)
// The song plays up to the cut, then again from the resume point to its end, so it has one opening and one ending.
// A video no longer needs this: its option "hát hai lượt" (--twice) sings any song twice without a new song
// (src/formats/song/variant.ts). The cut points measured by ear are HAND_CUTS in src/formats/song/import/loop.ts.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { HAND_CUTS, loopFilter, loopMap } from "../../src/formats/song/import/loop.ts";

const root = path.resolve(import.meta.dirname, "../..");
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const id = process.argv[2];
const cut = HAND_CUTS[id];
if (!cut) fail(`usage: node scripts/song/loop.mjs <songId>   (có điểm cắt cho: ${Object.keys(HAND_CUTS).join(", ")})`);
const src = path.join(root, "public/songs", `${id}.mp3`);
const mapFile = path.join(root, "src/formats/song/songs", `${id}.json`);
for (const f of [src, mapFile]) if (!fs.existsSync(f)) fail(`không thấy ${path.relative(root, f)} — nhập bài trước: npm run song -- <file.mp3> --id ${id}`);
const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const beats = ((cut.cutSec + cut.padSec - cut.resumeSec) * map.bpm) / 60;
if (Math.abs(beats - Math.round(beats)) > 0.02) fail(`điểm cắt lệch lưới phách: lượt hai lệch ${beats.toFixed(3)} phách (phải là số nguyên)`);

const outId = `${id}-x2`;
const out = path.join(root, "public/songs", `${outId}.mp3`);
const filter = loopFilter(cut);
const r = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-i", src, "-filter_complex", filter, "-map", "[o]", "-c:a", "libmp3lame", "-b:a", "256k", out], { encoding: "utf8" });
if (r.status !== 0) fail(`ffmpeg lỗi:\n${r.stderr}`);

const long = loopMap(map, cut, `songs/${outId}.mp3`);
fs.writeFileSync(path.join(root, "src/formats/song/songs", `${outId}.json`), `${JSON.stringify(long, null, 2)}\n`);
console.log(`public/songs/${outId}.mp3 + src/formats/song/songs/${outId}.json: ${long.lines.length} câu, hết tiếng ${long.endSec}s, lượt hai lệch ${Math.round(beats)} phách`);
