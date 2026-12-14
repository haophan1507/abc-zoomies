// Import a song: normalise loudness, find tempo, listen to the words, write the song map.
//   node scripts/song/import.mjs <file.mp3> [--lyrics <lyrics.txt>] [--id <songId>] [--force]
// Writes public/songs/<id>.mp3 and src/formats/song/songs/<id>.json (never overwrites an existing map without --force:
// the new result goes to src/formats/song/songs/<id>.new.json instead). Needs ffmpeg and Node 24+.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { detectBpm } from "../lib/bpm.mjs";
import { setInfos } from "../lib/args.mjs";
import { runRemotion } from "../lib/run.mjs";
import { songIdOf } from "../../src/formats/song/cli.ts";
import { buildSongMap, formatReport } from "../../src/formats/song/import/build.ts";
import { formatFits, rankSets } from "../../src/formats/song/import/fit.ts";
import { wordsOf } from "../../src/formats/song/import/parse.ts";

const root = path.resolve(import.meta.dirname, "../..");
const args = process.argv.slice(2);
const opt = (name) => {
  const k = args.indexOf(name);
  return k >= 0 ? args[k + 1] : undefined;
};
const valued = new Set(["--lyrics", "--id"]);
const src = args.find((a, k) => !a.startsWith("--") && !valued.has(args[k - 1]));
if (!src) {
  console.error("usage: node scripts/song/import.mjs <file.mp3> [--lyrics <lyrics.txt>] [--id <songId>] [--force]");
  process.exit(1);
}
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!fs.existsSync(src)) fail(`không thấy file nhạc: ${src}`);
const id = songIdOf(opt("--id") ?? src);
if (!id) fail("tên file không có chữ/số Latin: thêm --id <songId>");
if (args.includes("--lyrics") && (!opt("--lyrics") || opt("--lyrics").startsWith("--"))) fail("--lyrics cần đường dẫn file lời");
const force = args.includes("--force");
const ffmpeg = (a) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", ...a], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) fail(`ffmpeg lỗi:\n${r.stderr}`);
  return r.stderr;
};

// 1. loudness: two-pass loudnorm to -14 LUFS, true peak -1 dB
const audioRel = `songs/${id}.mp3`;
const audio = path.join(root, "public", audioRel);
fs.mkdirSync(path.dirname(audio), { recursive: true });
const srcDir = path.resolve(root, "../sets-src/songs", id);
fs.mkdirSync(srcDir, { recursive: true });
const mapFile = path.join(root, "src/formats/song/songs", `${id}.json`);
// the audio, the transcript and the map belong together: remember which source file they came from
const hashFile = path.join(srcDir, "source.sha1");
const hash = crypto.createHash("sha1").update(fs.readFileSync(src)).digest("hex");
const known = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, "utf8").trim() : null;
const changed = known !== null && known !== hash;
if (changed && fs.existsSync(mapFile) && !force)
  fail(`file nhạc này khác với file đã nhập cho "${id}". Bản đồ, tiếng và lời nghe cũ được giữ nguyên.\nThêm --force để nhập lại từ đầu (ghi đè bản đồ), hoặc --id <tên khác> để nhập thành bài mới.`);
const reuse = !force && !changed && fs.existsSync(audio) && (known !== null || fs.existsSync(mapFile));
if (reuse) console.log(`âm lượng: dùng lại public/${audioRel} (file nguồn không đổi)`);
else {
  const TARGET = "I=-14:TP=-1:LRA=11";
  const pass1 = ffmpeg(["-i", src, "-af", `loudnorm=${TARGET}:print_format=json`, "-f", "null", "-"]);
  const m = JSON.parse(pass1.slice(pass1.lastIndexOf("{"), pass1.lastIndexOf("}") + 1));
  ffmpeg([
    "-y", "-i", src,
    "-af", `loudnorm=${TARGET}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
    "-ar", "44100", "-b:a", "192k", audio,
  ]);
  console.log(`âm lượng: ${m.input_i} LUFS (đỉnh ${m.input_tp} dB) → -14 LUFS  →  public/${audioRel}`);
}

// 2. where the sound ends (trailing silence is cut from the video, not from the file)
const { durationSec, bpm, firstBeatSec } = detectBpm(audio);
const silence = ffmpeg(["-i", audio, "-af", "silencedetect=noise=-40dB:d=0.5", "-f", "null", "-"]);
const sil = [...silence.matchAll(/silence_start: ([0-9.]+)/g)].map((x) => +x[1]);
const ends = [...silence.matchAll(/silence_end: ([0-9.]+)/g)].map((x) => +x[1]);
const lastSil = sil.length ? sil[sil.length - 1] : null;
const trailing = lastSil !== null && (ends.length < sil.length || ends[ends.length - 1] >= durationSec - 0.1);
const endSec = trailing ? lastSil : durationSec;
console.log(`nhịp: ${bpm} BPM, phách đầu ${firstBeatSec}s, hết tiếng ${endSec.toFixed(2)}s / ${durationSec}s`);

// 3. words with timestamps (cached next to the lyric sheet)
const transcript = path.join(srcDir, "transcript.json");
if (!fs.existsSync(transcript) || !reuse) {
  console.log("đang nghe lời (lần đầu sẽ tải model ~590 MB)…");
  const r = runRemotion(["whisper", "transcribe", audio, "--raw", "--output", transcript], { stdio: "inherit" });
  if (r.status !== 0) fail("nghe lời thất bại");
}
fs.writeFileSync(hashFile, hash + "\n");
const lyricsFile = path.join(srcDir, "lyrics.txt");
if (opt("--lyrics")) {
  if (!fs.existsSync(opt("--lyrics"))) fail(`không thấy file lời: ${opt("--lyrics")}`);
  if (path.resolve(opt("--lyrics")) !== lyricsFile) fs.copyFileSync(opt("--lyrics"), lyricsFile);
}
const lyricsText = fs.existsSync(lyricsFile) ? fs.readFileSync(lyricsFile, "utf8") : undefined;
if (lyricsText === undefined) console.log("không có lời: mọi từ lấy theo máy nghe và đánh dấu ĐOÁN");

// 4. the map
const words = wordsOf(JSON.parse(fs.readFileSync(transcript, "utf8")));
if (!words.length) fail("máy không nghe ra từ nào trong bài này");
const { map, notes } = buildSongMap({ words, lyricsText, bpm, firstBeatSec, endSec, audio: audioRel });
fs.mkdirSync(path.dirname(mapFile), { recursive: true });
const json = JSON.stringify(map, null, 2).replace(/\{\n\s+"letter": "(.)",\n\s+"at": ([0-9.]+)\n\s+\}/g, '{ "letter": "$1", "at": $2 }') + "\n";
const newFile = mapFile.replace(/\.json$/, ".new.json");
if (fs.existsSync(mapFile) && !force && fs.readFileSync(mapFile, "utf8") === json) {
  // nothing new to compare against: one report, no side file
  fs.rmSync(newFile, { force: true });
  console.log(`\n=== ${path.relative(root, mapFile)} (đã có, không đổi) ===\n${formatReport(map, notes)}`);
} else if (fs.existsSync(mapFile) && !force) {
  const current = JSON.parse(fs.readFileSync(mapFile, "utf8"));
  const out = newFile;
  fs.writeFileSync(out, json);
  console.log(`\n=== Bản đồ hiện có (giữ nguyên): ${path.relative(root, mapFile)} ===\n${formatReport(current, [])}`);
  console.log(`\n=== Kết quả mới (chưa dùng): ${path.relative(root, out)} — thêm --force để ghi đè ===\n${formatReport(map, notes)}`);
} else {
  fs.writeFileSync(mapFile, json);
  fs.rmSync(newFile, { force: true });
  console.log(`\n=== ${path.relative(root, mapFile)} ===\n${formatReport(map, notes)}`);
}

// which letter set to stage it with (the map that is in use decides)
const inUse = JSON.parse(fs.readFileSync(mapFile, "utf8"));
console.log(`\n${formatFits(rankSets(inUse, await setInfos(), id))}`);
