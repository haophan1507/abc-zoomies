// Import a quiz: normalise loudness, find tempo, listen to the words, find when each question is asked, write the script.
//   node scripts/quiz/import.mjs <file.mp3> [--questions <questions.txt>] [--id <quizId>] [--force] [--json]
// The sound is one file for the whole video (voice and music already mixed). Writes public/quiz/<id>.mp3 and
// src/formats/quiz/scripts/<id>.json; never overwrites an existing script without --force. Needs ffmpeg and Node 24+.
// What was heard and the questions are kept in sets-src/quiz/<id>/ (transcript.json, questions.txt).
//   --json: progress as JSON lines on stdout (scripts/lib/events.mjs); steps loudness, tempo, listen, script (part 1..4 of 4);
//           problems in words for the app (no command-line options in them); the files a stopped run removes are `temp` events
// Stopped by Ctrl+C / SIGTERM: the sound and the words of this run are dropped, what was there before stays.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { detectBpm } from "../lib/bpm.mjs";
import { emit, jsonMode, say } from "../lib/events.mjs";
import { isHeld, retryHeld } from "../lib/files.mjs";
import { listener } from "../lib/listen.mjs";
import { originalFile } from "../lib/machine.mjs";
import { quizCli, quizIdOf } from "../../src/formats/quiz/cli.ts";
import { buildQuiz, formatReport, wordsOf } from "../../src/formats/quiz/import.ts";

const root = path.resolve(import.meta.dirname, "../..");
const args = process.argv.slice(2);
const opt = (name) => {
  const k = args.indexOf(name);
  return k >= 0 ? args[k + 1] : undefined;
};
const valued = new Set(["--questions", "--id"]);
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
if (!src) fail("usage: node scripts/quiz/import.mjs <file.mp3> [--questions <questions.txt>] [--id <quizId>] [--force] [--json]");
if (!fs.existsSync(src)) fail(`không thấy file tiếng: ${src}`);
const id = quizIdOf(opt("--id") ?? src);
if (!id) fail(jsonMode ? "Tên file không có chữ cái Latin nào. Hãy đặt tên cho bộ câu đố ở ô 'Tên bộ đố'." : "tên file không có chữ/số Latin: thêm --id <quizId>");
if (args.includes("--questions") && (!opt("--questions") || opt("--questions").startsWith("--"))) fail("--questions cần đường dẫn file các câu hỏi");
const force = args.includes("--force");

const audioRel = `quiz/${id}.mp3`;
const audio = path.join(root, "public", audioRel);
// the new sound is written next to the old one and takes its place once the words are heard too
const audioPart = audio.replace(/\.mp3$/, ".part.mp3");
const srcDir = path.resolve(root, "../sets-src/quiz", id);
const newSrcDir = !fs.existsSync(srcDir);
const scriptFile = path.join(root, quizCli.scriptsDir, `${id}.json`);
if (fs.existsSync(scriptFile) && !force)
  fail(
    jsonMode
      ? `Đã có bộ đố "${id}". Chọn 'nhập lại từ đầu' để thay bộ cũ, hoặc đặt tên khác cho bộ đố.`
      : `đã có ${path.relative(root, scriptFile)}: được giữ nguyên. Thêm --force để nhập lại từ đầu (ghi đè), hoặc --id <tên khác> để nhập thành bộ mới.`,
  );

const { normalise, soundEnd, transcribe, interrupt } = listener({ root, jsonMode, fail });
dropThisRun = () => {
  fs.rmSync(audioPart, { force: true });
  // whisper writes its result to a temporary file before it becomes transcript.json
  for (const f of fs.existsSync(srcDir) ? fs.readdirSync(srcDir) : []) if (/^\.remotion-transcribe-.*\.tmp$/.test(f)) fs.rmSync(path.join(srcDir, f), { force: true });
  if (newSrcDir && fs.existsSync(srcDir) && !fs.readdirSync(srcDir).length) fs.rmdirSync(srcDir);
};
const onSignal = (signal) =>
  interrupt(signal, (code) => {
    dropThisRun();
    process.exit(code);
  });
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

/** a file (or the start of the names of files, or a folder once empty) this run may leave behind if it is killed */
const temp = (p) => emit({ t: "temp", path: path.relative(root, p).split(path.sep).join("/") });

// 1. loudness: two-pass loudnorm to -14 LUFS, true peak -1 dB
emit({ t: "step", id: "loudness", label: "chỉnh âm lượng", part: 1, parts: 4 });
fs.mkdirSync(path.dirname(audio), { recursive: true });
if (newSrcDir) temp(srcDir);
fs.mkdirSync(srcDir, { recursive: true });
// the sound, the words heard and the script belong together: remember which source file they came from
const hashFile = path.join(srcDir, "source.sha1");
const hash = crypto.createHash("sha1").update(fs.readFileSync(src)).digest("hex");
const known = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, "utf8").trim() : null;
const transcript = path.join(srcDir, "transcript.json");
const reuse = known === hash && fs.existsSync(audio) && fs.existsSync(transcript);
if (reuse) say(`âm lượng: dùng lại public/${audioRel} (file nguồn không đổi)`);
else {
  temp(audioPart);
  const m = await normalise(src, audioPart);
  say(`âm lượng: ${m.input_i} LUFS (đỉnh ${m.input_tp} dB) → -14 LUFS  →  public/${audioRel}`);
}
// the sound the next steps read: the new one until it takes its place
const sound = reuse ? audio : audioPart;

// 2. tempo (the background music's) and where the sound ends
emit({ t: "step", id: "tempo", label: "tìm nhịp", part: 2, parts: 4 });
const { durationSec, bpm } = detectBpm(sound);
const endSec = await soundEnd(sound, durationSec);
say(`nhịp: ${bpm} BPM, hết tiếng ${endSec.toFixed(2)}s / ${durationSec}s`);

// 3. words with timestamps; no percentage: whisper tells none
emit({ t: "step", id: "listen", label: "nghe file tiếng", part: 3, parts: 4 });
if (!reuse) {
  say("đang nghe (lần đầu sẽ tải model ~590 MB)…");
  temp(path.join(srcDir, ".remotion-transcribe-"));
  await transcribe(sound, transcript);
}
// the sound and the words are both new now: they take the place of the old ones, with the source they came from
if (!reuse) {
  try {
    retryHeld(() => fs.renameSync(audioPart, audio));
  } catch (e) {
    // Windows: the old sound is open somewhere (a player, the app's preview)
    if (!isHeld(e)) throw e;
    fail(
      jsonMode
        ? "Không thay được tiếng cũ của bộ đố này vì nó đang được mở ở một chương trình khác. Đóng chương trình đó (hoặc rời trang đang phát) rồi thêm lại bộ đố."
        : `không thay được public/${audioRel}: ${e.message}`,
    );
  }
}
fs.writeFileSync(hashFile, hash + "\n");
const questionsFile = path.join(srcDir, "questions.txt");
if (opt("--questions")) {
  if (!fs.existsSync(opt("--questions"))) fail(`không thấy file câu hỏi: ${opt("--questions")}`);
  if (path.resolve(opt("--questions")) !== questionsFile) fs.copyFileSync(opt("--questions"), questionsFile);
}
const questions = fs.existsSync(questionsFile) ? fs.readFileSync(questionsFile, "utf8") : undefined;
if (questions === undefined) say("không có câu hỏi: các câu lấy theo những gì máy nghe được và đánh dấu ĐOÁN");
const words = wordsOf(JSON.parse(fs.readFileSync(transcript, "utf8")));
if (!words.length) fail("máy không nghe ra từ nào trong file tiếng này");

// 4. the script
emit({ t: "step", id: "script", label: "tìm lúc hỏi từng câu", part: 4, parts: 4 });
const { script, infos } = buildQuiz({ words, questions, endSec, audio: audioRel, bpm });
if (!script.rounds.length) fail(jsonMode ? "Máy không tìm ra câu hỏi nào. Hãy dán các câu hỏi vào ô 'Các câu hỏi'." : "không có câu hỏi nào: thêm --questions <file>");
fs.mkdirSync(path.dirname(scriptFile), { recursive: true });
fs.writeFileSync(scriptFile, quizCli.stringify?.(script) ?? JSON.stringify(script, null, 2) + "\n");
// a new machine version: the app's copy of the last one would bring back an older import
fs.rmSync(originalFile(quizCli.id, id), { force: true });
say(`\n=== ${path.relative(root, scriptFile)} ===\n${formatReport(script, infos)}`);
// the script in use (the one a render reads), as a path from dancing-abc/
emit({ t: "done", ok: true, files: [path.relative(root, scriptFile).split(path.sep).join("/")], failed: [], skipped: [] });
