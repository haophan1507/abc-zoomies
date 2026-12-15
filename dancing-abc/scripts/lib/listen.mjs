// The steps that listen to a sound file, shared by the importers (a song, a quiz): run ffmpeg and the transcriber as child
// processes that Ctrl+C / SIGTERM stop cleanly, bring the loudness to -14 LUFS, find where the sound really ends, and
// transcribe it to words with times. What a step writes to disk and which files a stopped run drops is the importer's.
import { spawn } from "node:child_process";
import readline from "node:readline";
import { say } from "./events.mjs";
import { remotionBin } from "./run.mjs";

/**
 * root = the project folder (children run there); jsonMode = progress for the app (--json: no console output of
 * its own, the problems say it in words); fail(msg) = ends the importer (never returns)
 */
export const listener = ({ root, jsonMode, fail }) => {
  // what runs now, for Ctrl+C / SIGTERM
  let child = null;
  let stopping = false;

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
        // a stopped run ends in interrupt
        if (!stopping) resolve({ status, stdout: out, stderr: err, missing });
      });
    });

  /** ffmpeg's stderr; a failure ends the importer */
  const ffmpeg = async (a) => {
    const r = await run("ffmpeg", ["-hide_banner", "-nostdin", ...a]);
    if (r.status === 0) return r.stderr;
    if (!jsonMode) fail(`ffmpeg lỗi:\n${r.stderr}`);
    // for the app: what ffmpeg said goes to the log, the problem says it in words
    for (const line of r.stderr.split(/\r?\n/)) if (line.trim()) say(line);
    fail(r.missing ? "Máy chưa có ffmpeg. Mở Cài đặt để xem cách cài." : "Không đọc được file nhạc này. Thử một file .mp3 khác.");
  };

  /** two-pass loudnorm of `src` to -14 LUFS, true peak -1 dB, into `dest` (mp3, 44.1 kHz, 192k); returns what was measured */
  const normalise = async (src, dest) => {
    const TARGET = "I=-14:TP=-1:LRA=11";
    const pass1 = await ffmpeg(["-i", src, "-af", `loudnorm=${TARGET}:print_format=json`, "-f", "null", "-"]);
    const m = JSON.parse(pass1.slice(pass1.lastIndexOf("{"), pass1.lastIndexOf("}") + 1));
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
      dest,
    ]);
    return m;
  };

  /** where the sound ends: trailing silence is cut from the video, not from the file (durationSec = its whole length) */
  const soundEnd = async (sound, durationSec) => {
    const silence = await ffmpeg(["-i", sound, "-af", "silencedetect=noise=-40dB:d=0.5", "-f", "null", "-"]);
    const sil = [...silence.matchAll(/silence_start: ([0-9.]+)/g)].map((x) => +x[1]);
    const ends = [...silence.matchAll(/silence_end: ([0-9.]+)/g)].map((x) => +x[1]);
    const lastSil = sil.length ? sil[sil.length - 1] : null;
    const trailing = lastSil !== null && (ends.length < sil.length || ends[ends.length - 1] >= durationSec - 0.1);
    return trailing ? lastSil : durationSec;
  };

  /** the words with times of `sound`, written to `out` (whisper's raw result); no percentage: whisper tells none. A failure ends the importer */
  const transcribe = async (sound, out) => {
    // with --json what whisper prints becomes log lines (its progress rewrites a line with \r and colours it)
    const r = await run(process.execPath, [remotionBin(), "whisper", "transcribe", sound, "--raw", "--output", out], {
      inherit: !jsonMode,
      lines: (line) => {
        for (const text of line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").split("\r")) if (text.trim()) say(text);
      },
    });
    if (r.status !== 0) fail("nghe lời thất bại");
  };

  /** Ctrl+C / SIGTERM: stops the child, then calls end(exit code); the file a child is writing goes once it has stopped writing it */
  const interrupt = (signal, end) => {
    if (stopping) return;
    stopping = true;
    const code = signal === "SIGINT" ? 130 : 143;
    if (child && child.exitCode === null && child.signalCode === null) {
      child.once("close", () => end(code));
      child.kill(signal);
    } else end(code);
  };

  return {
    run,
    ffmpeg,
    normalise,
    soundEnd,
    transcribe,
    interrupt,
    /** the child running now, for a caller that stops it itself (a time limit) */
    stopChild: (signal) => child?.kill(signal),
  };
};
