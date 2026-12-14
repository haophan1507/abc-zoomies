// Make the looped long version of a song: node scripts/song/loop.mjs <songId>
//   reads  public/songs/<id>.mp3 and src/formats/song/songs/<id>.json (the hand-checked map of the short song)
//   writes public/songs/<id>-x2.mp3 and src/formats/song/songs/<id>-x2.json (always overwritten: both are derived)
// The song plays up to the cut, then again from the resume point to its end, so it has one opening and one ending.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loopMap } from "../../src/formats/song/import/loop.ts";

// Cut points per song, in seconds of public/songs/<id>.mp3. The pad keeps the second pass on the beat grid:
// cutSec + padSec - resumeSec must be a whole number of beats.
// zoomies-sing-it: measured on the source file 2026-12-13 (bridge fades out at 95.09; the drum fill into the first chorus
// starts right after the spoken "go!" at 6.52; shift = 88.601 s = 164 beats at 111.06 BPM). The normalised mp3 is within
// 10 ms of the source at the beat-12 downbeat, so the same numbers are used. The owner approved this join by ear.
const CUTS = {
  "zoomies-sing-it": { cutSec: 95.09, resumeSec: 6.52, padSec: 0.031, fadeOut: 0.05, fadeIn: 0.02, second: { time: "night", card: "One more time!" } },
};

const root = path.resolve(import.meta.dirname, "../..");
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const id = process.argv[2];
const cut = CUTS[id];
if (!cut) fail(`usage: node scripts/song/loop.mjs <songId>   (có điểm cắt cho: ${Object.keys(CUTS).join(", ")})`);
const src = path.join(root, "public/songs", `${id}.mp3`);
const mapFile = path.join(root, "src/formats/song/songs", `${id}.json`);
for (const f of [src, mapFile]) if (!fs.existsSync(f)) fail(`không thấy ${path.relative(root, f)} — nhập bài trước: npm run song -- <file.mp3> --id ${id}`);
const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const beats = ((cut.cutSec + cut.padSec - cut.resumeSec) * map.bpm) / 60;
if (Math.abs(beats - Math.round(beats)) > 0.02) fail(`điểm cắt lệch lưới phách: lượt hai lệch ${beats.toFixed(3)} phách (phải là số nguyên)`);

const outId = `${id}-x2`;
const out = path.join(root, "public/songs", `${outId}.mp3`);
const filter = [
  `[0:a]atrim=0:${cut.cutSec},afade=t=out:st=${(cut.cutSec - cut.fadeOut).toFixed(3)}:d=${cut.fadeOut},apad=pad_dur=${cut.padSec}[a]`,
  `[0:a]atrim=start=${cut.resumeSec},asetpts=PTS-STARTPTS,afade=t=in:d=${cut.fadeIn}[b]`,
  `[a][b]concat=n=2:v=0:a=1[o]`,
].join(";");
const r = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-i", src, "-filter_complex", filter, "-map", "[o]", "-c:a", "libmp3lame", "-b:a", "256k", out], { encoding: "utf8" });
if (r.status !== 0) fail(`ffmpeg lỗi:\n${r.stderr}`);

const long = loopMap(map, cut, `songs/${outId}.mp3`);
fs.writeFileSync(path.join(root, "src/formats/song/songs", `${outId}.json`), `${JSON.stringify(long, null, 2)}\n`);
console.log(`public/songs/${outId}.mp3 + src/formats/song/songs/${outId}.json: ${long.lines.length} câu, hết tiếng ${long.endSec}s, lượt hai lệch ${Math.round(beats)} phách`);
