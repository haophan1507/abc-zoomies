// Import a song: normalise loudness, find tempo, listen to the words, write the song map.
//   node scripts/song/import.mjs <file.mp3> [--lyrics <lyrics.txt>] [--id <songId>] [--force] [--json]
// Writes public/songs/<id>.mp3 and src/formats/song/songs/<id>.json (never overwrites an existing map without --force:
// the new result goes to src/formats/song/songs/<id>.new.json instead). Needs ffmpeg and Node 24+.
// Stretches of the song where lines of the sheet were not heard are heard again on their own (at most RELISTEN_SEC in all);
// what that heard is kept in sets-src/songs/<id>/relisten.json next to the transcript.
//   --json: progress as JSON lines on stdout (scripts/lib/events.mjs); steps loudness, tempo, listen, map (part 1..4 of 4);
//           problems in words for the app (no command-line options in them); the files a stopped run removes are `temp` events
// Stopped by Ctrl+C / SIGTERM: the sound and the words of this run are dropped, what was there before stays.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { detectBpm } from "../lib/bpm.mjs";
import { setInfos } from "../lib/args.mjs";
import { emit, jsonMode, say } from "../lib/events.mjs";
import { isHeld, retryHeld } from "../lib/files.mjs";
import { originalFile } from "../lib/machine.mjs";
import { remotionBin } from "../lib/run.mjs";
import { songCli, songIdOf } from "../../src/formats/song/cli.ts";
import { buildSongMap, formatReport } from "../../src/formats/song/import/build.ts";
import { formatFits, rankSets } from "../../src/formats/song/import/fit.ts";
import { wordsOf } from "../../src/formats/song/import/parse.ts";

const r3 = (v) => Math.round(v * 1000) / 1000;
/** the most time the second listening may take, all stretches together (seconds) */
const RELISTEN_SEC = 180;

const root = path.resolve(import.meta.dirname, "../..");
const args = process.argv.slice(2);
const opt = (name) => {
  const k = args.indexOf(name);
  return k >= 0 ? args[k + 1] : undefined;
};
const valued = new Set(["--lyrics", "--id"]);
const src = args.find((a, k) => !a.startsWith("--") && !valued.has(args[k - 1]));
// set once there is something of this run to drop (the new sound, whisper's temporary file)
let dropThisRun = () => {};
const fail = (msg) => {
  dropThisRun();
  if (jsonMode) {
    emit({ t: "problem", text: msg });
    emit({ t: "done", ok: false, files: [], failed: [], skipped: [] });
  } else console.error(msg);
  process.exit(1);
};
if (!src) fail("usage: node scripts/song/import.mjs <file.mp3> [--lyrics <lyrics.txt>] [--id <songId>] [--force] [--json]");
if (!fs.existsSync(src)) fail(`không thấy file nhạc: ${src}`);
const id = songIdOf(opt("--id") ?? src);
if (!id) fail(jsonMode ? "Tên file không có chữ cái Latin nào. Hãy đặt tên cho bài hát ở ô 'Tên bài'." : "tên file không có chữ/số Latin: thêm --id <songId>");
if (args.includes("--lyrics") && (!opt("--lyrics") || opt("--lyrics").startsWith("--"))) fail("--lyrics cần đường dẫn file lời");
const force = args.includes("--force");

// what runs now and what this run has written so far, for Ctrl+C / SIGTERM
let child = null;
let stopping = false;
const audioRel = `songs/${id}.mp3`;
const audio = path.join(root, "public", audioRel);
// the new sound is written next to the old one and takes its place once the words are heard too
const audioPart = audio.replace(/\.mp3$/, ".part.mp3");
const srcDir = path.resolve(root, "../sets-src/songs", id);
const newSrcDir = !fs.existsSync(srcDir);
dropThisRun = () => {
  fs.rmSync(audioPart, { force: true });
  // whisper writes its result to a temporary file before it becomes transcript.json
  // (and the clips heard a second time)
  for (const f of fs.existsSync(srcDir) ? fs.readdirSync(srcDir) : [])
    if (/^\.remotion-transcribe-.*\.tmp$|^\.relisten-/.test(f)) fs.rmSync(path.join(srcDir, f), { force: true });
  if (newSrcDir && fs.existsSync(srcDir) && !fs.readdirSync(srcDir).length) fs.rmdirSync(srcDir);
};
const onSignal = (signal) => {
  if (stopping) return;
  stopping = true;
  const code = signal === "SIGINT" ? 130 : 143;
  const end = () => {
    dropThisRun();
    process.exit(code);
  };
  // the file a child is writing goes once the child has stopped writing it
  if (child && child.exitCode === null && child.signalCode === null) {
    child.once("close", end);
    child.kill(signal);
  } else end();
};
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

/** a child process; stdout and stderr as text, or `lines` gets each line of both as it comes; missing = the command is not installed */
const run = (cmd, args, { lines, inherit } = {}) =>
  new Promise((resolve) => {
    let out = "";
    let err = "";
    let missing = false;
    child = spawn(cmd, args, { cwd: root, stdio: inherit ? "inherit" : ["ignore", "pipe", "pipe"] });
    if (!inherit) {
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      if (lines) for (const s of [child.stdout, child.stderr]) readline.createInterface({ input: s, crlfDelay: Infinity }).on("line", lines);
      else {
        child.stdout.on("data", (d) => (out += d));
        child.stderr.on("data", (d) => (err += d));
      }
    }
    child.on("error", (e) => {
      err += e.message;
      missing ||= e.code === "ENOENT";
    });
    child.on("close", (status) => {
      child = null;
      // a stopped run ends in onSignal
      if (!stopping) resolve({ status, stdout: out, stderr: err, missing });
    });
  });
const ffmpeg = async (a) => {
  const r = await run("ffmpeg", ["-hide_banner", "-nostdin", ...a]);
  if (r.status === 0) return r.stderr;
  if (!jsonMode) fail(`ffmpeg lỗi:\n${r.stderr}`);
  // for the app: what ffmpeg said goes to the log, the problem says it in words
  for (const line of r.stderr.split(/\r?\n/)) if (line.trim()) say(line);
  fail(r.missing ? "Máy chưa có ffmpeg. Mở Cài đặt để xem cách cài." : "Không đọc được file nhạc này. Thử một file .mp3 khác.");
};
/** a file (or the start of the names of files, or a folder once empty) this run may leave behind if it is killed */
const temp = (p) => emit({ t: "temp", path: path.relative(root, p).split(path.sep).join("/") });

// 1. loudness: two-pass loudnorm to -14 LUFS, true peak -1 dB
emit({ t: "step", id: "loudness", label: "chỉnh âm lượng", part: 1, parts: 4 });
fs.mkdirSync(path.dirname(audio), { recursive: true });
if (newSrcDir) temp(srcDir);
fs.mkdirSync(srcDir, { recursive: true });
const mapFile = path.join(root, "src/formats/song/songs", `${id}.json`);
// the audio, the transcript and the map belong together: remember which source file they came from
const hashFile = path.join(srcDir, "source.sha1");
const hash = crypto.createHash("sha1").update(fs.readFileSync(src)).digest("hex");
const known = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, "utf8").trim() : null;
const changed = known !== null && known !== hash;
if (changed && fs.existsSync(mapFile) && !force)
  fail(
    jsonMode
      ? `File nhạc này khác với file đã nhập cho bài "${id}". Bài cũ được giữ nguyên. Chọn 'nhập lại từ đầu' để thay bài cũ, hoặc đặt tên khác cho bài.`
      : `file nhạc này khác với file đã nhập cho "${id}". Bản đồ, tiếng và lời nghe cũ được giữ nguyên.\nThêm --force để nhập lại từ đầu (ghi đè bản đồ), hoặc --id <tên khác> để nhập thành bài mới.`,
  );
const reuse = !force && !changed && fs.existsSync(audio) && (known !== null || fs.existsSync(mapFile));
if (reuse) say(`âm lượng: dùng lại public/${audioRel} (file nguồn không đổi)`);
else {
  const TARGET = "I=-14:TP=-1:LRA=11";
  const pass1 = await ffmpeg(["-i", src, "-af", `loudnorm=${TARGET}:print_format=json`, "-f", "null", "-"]);
  const m = JSON.parse(pass1.slice(pass1.lastIndexOf("{"), pass1.lastIndexOf("}") + 1));
  temp(audioPart);
  await ffmpeg([
    "-y",
    "-i",
    src,
    "-af",
    `loudnorm=${TARGET}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
    "-ar",
    "44100",
    "-b:a",
    "192k",
    audioPart,
  ]);
  say(`âm lượng: ${m.input_i} LUFS (đỉnh ${m.input_tp} dB) → -14 LUFS  →  public/${audioRel}`);
}
// the sound the next steps read: the new one until it takes its place
const sound = reuse ? audio : audioPart;

// 2. where the sound ends (trailing silence is cut from the video, not from the file)
emit({ t: "step", id: "tempo", label: "tìm nhịp", part: 2, parts: 4 });
const { durationSec, bpm, firstBeatSec } = detectBpm(sound);
const silence = await ffmpeg(["-i", sound, "-af", "silencedetect=noise=-40dB:d=0.5", "-f", "null", "-"]);
const sil = [...silence.matchAll(/silence_start: ([0-9.]+)/g)].map((x) => +x[1]);
const ends = [...silence.matchAll(/silence_end: ([0-9.]+)/g)].map((x) => +x[1]);
const lastSil = sil.length ? sil[sil.length - 1] : null;
const trailing = lastSil !== null && (ends.length < sil.length || ends[ends.length - 1] >= durationSec - 0.1);
const endSec = trailing ? lastSil : durationSec;
say(`nhịp: ${bpm} BPM, phách đầu ${firstBeatSec}s, hết tiếng ${endSec.toFixed(2)}s / ${durationSec}s`);

// 3. words with timestamps (cached next to the lyric sheet); no percentage: whisper tells none
emit({ t: "step", id: "listen", label: "nghe lời", part: 3, parts: 4 });
const transcript = path.join(srcDir, "transcript.json");
const relistenFile = path.join(srcDir, "relisten.json");
if (!fs.existsSync(transcript) || !reuse) {
  // what was heard again belongs to the old transcript
  fs.rmSync(relistenFile, { force: true });
  say("đang nghe lời (lần đầu sẽ tải model ~590 MB)…");
  temp(path.join(srcDir, ".remotion-transcribe-"));
  // with --json what whisper prints becomes log lines (its progress rewrites a line with \r and colours it)
  const r = await run(process.execPath, [remotionBin(), "whisper", "transcribe", sound, "--raw", "--output", transcript], {
    inherit: !jsonMode,
    lines: (line) => {
      for (const text of line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").split("\r")) if (text.trim()) say(text);
    },
  });
  if (r.status !== 0) fail("nghe lời thất bại");
}
// the sound and the words are both new now: they take the place of the old ones, with the source they came from
if (!reuse) {
  try {
    retryHeld(() => fs.renameSync(audioPart, audio));
  } catch (e) {
    // Windows: the old sound is open somewhere (a player, the app's preview of this song)
    if (!isHeld(e)) throw e;
    fail(
      jsonMode
        ? "Không thay được tiếng cũ của bài này vì nó đang được mở ở một chương trình khác. Đóng chương trình đó (hoặc rời trang đang phát bài này) rồi thêm lại bài."
        : `không thay được public/${audioRel}: ${e.message}`,
    );
  }
}
fs.writeFileSync(hashFile, hash + "\n");
const lyricsFile = path.join(srcDir, "lyrics.txt");
if (opt("--lyrics")) {
  if (!fs.existsSync(opt("--lyrics"))) fail(`không thấy file lời: ${opt("--lyrics")}`);
  if (path.resolve(opt("--lyrics")) !== lyricsFile) fs.copyFileSync(opt("--lyrics"), lyricsFile);
}
const lyricsText = fs.existsSync(lyricsFile) ? fs.readFileSync(lyricsFile, "utf8") : undefined;
if (lyricsText === undefined) say("không có lời: mọi từ lấy theo máy nghe và đánh dấu ĐOÁN");
const words = wordsOf(JSON.parse(fs.readFileSync(transcript, "utf8")));
if (!words.length) fail("máy không nghe ra từ nào trong bài này");
const build = () => {
  const relistened = fs.existsSync(relistenFile) ? JSON.parse(fs.readFileSync(relistenFile, "utf8")) : [];
  return buildSongMap({ words, lyricsText, bpm, firstBeatSec, endSec, audio: audioRel, relistened });
};
let built = build();

// the transcriber sometimes skips a stretch: lines of the sheet that belong there are listened for again, one clip each
if (built.gaps.length) {
  const relistened = fs.existsSync(relistenFile) ? JSON.parse(fs.readFileSync(relistenFile, "utf8")) : [];
  // written by this run: a stopped run drops it (what was heard again is kept only by a run that finishes)
  if (!fs.existsSync(relistenFile)) {
    temp(relistenFile);
    const before = dropThisRun;
    dropThisRun = () => {
      fs.rmSync(relistenFile, { force: true });
      before();
    };
  }
  const until = Date.now() + RELISTEN_SEC * 1000;
  for (const [k, gap] of built.gaps.entries()) {
    const left = until - Date.now();
    if (left < 15000) {
      say(`hết giờ nghe lại: còn ${built.gaps.length - k} đoạn chưa nghe lại, các câu ở đó được đặt đều theo nhịp (câu đoán)`);
      break;
    }
    // a little of the words around it too: the clip's first and last words are often cut
    const from = r3(Math.max(0, gap.from - 0.5));
    const to = r3(Math.min(durationSec, gap.to + 0.5));
    say(`nghe lại riêng đoạn ${from.toFixed(1)}–${to.toFixed(1)}s, nơi lần đầu máy không nghe ra lời…`);
    const clip = path.join(srcDir, `.relisten-${k}.wav`);
    const out = path.join(srcDir, `.relisten-${k}.json`);
    temp(path.join(srcDir, ".relisten-"));
    const cut = await run("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-ss", String(from), "-to", String(to), "-i", audio, "-ac", "1", "-ar", "16000", clip]);
    // null: not heard at all (the cut or the transcriber failed, or ran out of time): not kept, tried again next import
    let heard = null;
    if (cut.status === 0) {
      const timer = setTimeout(() => child?.kill("SIGTERM"), left);
      const r = await run(process.execPath, [remotionBin(), "whisper", "transcribe", clip, "--raw", "--output", out, "-q"]);
      clearTimeout(timer);
      if (r.status === 0 && fs.existsSync(out)) {
        try {
          heard = wordsOf(JSON.parse(fs.readFileSync(out, "utf8"))).map((w) => ({ ...w, start: r3(from + w.start), end: r3(from + w.end) }));
        } catch {
          heard = null;
        }
      }
    }
    for (const f of [clip, out]) fs.rmSync(f, { force: true });
    if (heard === null) {
      say("  không nghe lại được đoạn này (lỗi hoặc hết giờ): các câu ở đó được đặt đều theo nhịp (câu đoán); lần nhập sau sẽ thử lại");
      continue;
    }
    say(heard.length ? `  nghe thêm được ${heard.length} từ` : "  nghe lại rồi mà vẫn không nghe thêm được gì");
    relistened.push({ from, to, words: heard });
    fs.writeFileSync(relistenFile, JSON.stringify(relistened, null, 1) + "\n");
  }
  built = build();
}

// 4. the map
emit({ t: "step", id: "map", label: "lập bản đồ", part: 4, parts: 4 });
const { map, notes } = built;
fs.mkdirSync(path.dirname(mapFile), { recursive: true });
const json = songCli.stringify(map);
const newFile = mapFile.replace(/\.json$/, ".new.json");
if (fs.existsSync(mapFile) && !force && fs.readFileSync(mapFile, "utf8") === json) {
  // nothing new to compare against: one report, no side file
  fs.rmSync(newFile, { force: true });
  say(`\n=== ${path.relative(root, mapFile)} (đã có, không đổi) ===\n${formatReport(map, notes)}`);
} else if (fs.existsSync(mapFile) && !force) {
  const current = JSON.parse(fs.readFileSync(mapFile, "utf8"));
  const out = newFile;
  fs.writeFileSync(out, json);
  say(`\n=== Bản đồ hiện có (giữ nguyên): ${path.relative(root, mapFile)} ===\n${formatReport(current, [])}`);
  say(
    `\n=== Kết quả mới (chưa dùng): ${path.relative(root, out)} — ${jsonMode ? "chọn 'nhập lại từ đầu' để ghi đè" : "thêm --force để ghi đè"} ===\n${formatReport(map, notes)}`,
  );
} else {
  fs.writeFileSync(mapFile, json);
  fs.rmSync(newFile, { force: true });
  // a new machine version: the app's copy of the last one would bring back an older import
  fs.rmSync(originalFile(songCli.id, id), { force: true });
  say(`\n=== ${path.relative(root, mapFile)} ===\n${formatReport(map, notes)}`);
}

// which letter set to stage it with (the map that is in use decides)
const inUse = JSON.parse(fs.readFileSync(mapFile, "utf8"));
say(`\n${formatFits(rankSets(inUse, await setInfos(), id))}`);
// the map in use (the one a render reads), as a path from dancing-abc/
emit({ t: "done", ok: true, files: [path.relative(root, mapFile).split(path.sep).join("/")], failed: [], skipped: [] });
