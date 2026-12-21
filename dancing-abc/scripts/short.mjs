// Cut a vertical YouTube Short (1080x1920) out of a finished 16:9 video, with ffmpeg only:
//   npm run short -- <recipe.json>          (a recipe from ../sets-src/shorts/, or any path)
//   recipe = { video: "out/song-….mp4", title: "…", subtitle?: "…", pieces: [[startSec, endSec], …] }
//   (video from dancing-abc/, or absolute); the Short is written to out/shorts/<recipe name>.mp4
//   node scripts/short.mjs --json < recipe.json   the app's way (app/server/shorts.ts): the recipe on stdin, with
//   out = the file to write; progress as JSON lines (lib/events.mjs), plus { t: "shortened", seconds, videoAt } before `done`
// The pieces are played one after another. Choose them so the music runs on at each join: a whole number of bars
// apart, or better the same point of the same tune (a song often sings a phrase twice). Each join gets a short video
// dissolve (VD) and audio crossfade (AD) centred on it, so the join stays where the recipe says; the sound fades out at
// the end. The frame: a blurred, lightened copy of the video behind, the whole 16:9 picture in a white card, the title
// above it in the project's round font. The bottom of the frame stays empty: YouTube's buttons and caption cover it.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { root } from "./lib/args.mjs";
import { emit, jsonMode, say } from "./lib/events.mjs";
import { retryHeld } from "./lib/files.mjs";
import { appendRender, codeCommit } from "./lib/renderlog.mjs";
import { coverage, fontFor, png, widened } from "./lib/textpicture.mjs";

const VD = 0.3;
const AD = 0.08;
const FADE_OUT = 0.6;
// YouTube takes a vertical video up to three minutes long as a Short
const MAX_SEC = 180;
const NO_FFMPEG = "Máy chưa có ffmpeg. Mở Cài đặt của ứng dụng để xem cách cài.";
const startedAt = Date.now();

const fail = (text, detail = []) => {
  for (const line of detail) say(line);
  if (jsonMode) {
    emit({ t: "problem", text });
    emit({ t: "done", ok: false, files: [], failed: [], skipped: [] });
  } else console.error(text);
  process.exit(1);
};

// --- the recipe ---

const recipeFile = process.argv.slice(2).find((x) => !x.startsWith("--"));
if (!recipeFile && !jsonMode) fail("Cách dùng: npm run short -- <công thức.json>   (ví dụ ../sets-src/shorts/sing-the-letters-sprout.json)");
let recipe;
try {
  recipe = JSON.parse(fs.readFileSync(recipeFile ? path.resolve(recipeFile) : 0, "utf8"));
} catch (e) {
  fail(`Không đọc được công thức ${recipeFile ?? ""}: ${e.message}`);
}
const { title, subtitle = "", pieces } = recipe;
const video = path.resolve(root, recipe.video ?? "");
if (!recipe.video || !fs.existsSync(video)) fail(`Không có video ${recipe.video}. Hãy làm bản đẹp của video đó trước.`);
if (!recipeFile && !recipe.out) fail("Công thức thiếu out (file để ghi).");
if (!title) fail("Công thức thiếu title (dòng chữ lớn phía trên).");
if (!Array.isArray(pieces) || !pieces.length || pieces.some((p) => !(p?.length === 2 && p[0] >= 0 && p[1] > p[0] + VD))) {
  fail("pieces phải là danh sách [giây bắt đầu, giây kết thúc], mỗi đoạn dài hơn 0,3 giây.");
}
emit({ t: "step", id: "check", label: "Đọc video" });
const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], { encoding: "utf8", windowsHide: true });
if (probe.error) fail(probe.error.code === "ENOENT" ? NO_FFMPEG : `Không đọc được ${recipe.video}: ${probe.error.message}`);
const videoSec = Number(probe.stdout.trim());
if (!(videoSec > 0)) fail(`Không đọc được ${recipe.video}: file có thể bị hỏng.`);
const beyond = pieces.find((p) => p[1] > videoSec);
if (beyond) fail(`Đoạn từ giây ${beyond[0].toFixed(1)} đến ${beyond[1].toFixed(1)} vượt quá video (dài ${videoSec.toFixed(1)} giây).`);
const len = pieces.reduce((s, [a, b]) => s + b - a, 0);
if (len > MAX_SEC) fail(`Các đoạn dài tổng cộng ${Math.round(len)} giây; Shorts chỉ được tối đa ${MAX_SEC} giây.`);
const videoAt = fs.statSync(video).mtimeMs;
const out = recipe.out ? path.resolve(root, recipe.out) : path.join(root, "out", "shorts", `${path.basename(recipeFile, ".json")}.mp4`);

// --- the title and the line under it, as one picture laid over every frame ---

const W = 1080;
const TEXT_TOP = 200;
const TEXT_H = 440;
const MARGIN = 50;

/** the title on one line, smaller when it is long, on two lines when it would get too small */
function titleLines(font) {
  const fit = (lines, size) => Math.min(size, ...lines.map((l) => (size * (W - 2 * MARGIN)) / font.getAdvanceWidth(l, size)));
  const one = fit([title], 112);
  const words = title.split(/\s+/).filter(Boolean);
  if (one >= 76 || words.length < 2) return { lines: [title], size: one };
  const width = (l) => font.getAdvanceWidth(l, 100);
  const halves = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const lines = halves.reduce((a, b) => (Math.max(...b.map(width)) < Math.max(...a.map(width)) ? b : a));
  return { lines, size: fit(lines, 96) };
}

function drawText() {
  const px = Buffer.alloc(W * TEXT_H * 4);
  const lay = (cov, [r, g, b], alpha = 1, down = 0) => {
    for (let i = 0; i + down * W < cov.length; i++) {
      const a = Math.min(1, cov[i]) * alpha;
      if (!a) continue;
      const o = (i + down * W) * 4;
      const under = (px[o + 3] / 255) * (1 - a);
      const all = a + under;
      for (const [k, c] of [r, g, b].entries()) px[o + k] = Math.round((c * a + px[o + k] * under) / all);
      px[o + 3] = Math.round(all * 255);
    }
  };
  // lines centred, `bottom` = the baseline of the last one, from the top of the frame
  const write = (font, lines, size, bottom, fill, outline, r) => {
    const placed = lines.map((text, i) => ({ text, size, x: (W - font.getAdvanceWidth(text, size)) / 2, y: bottom - TEXT_TOP - (lines.length - 1 - i) * size * 1.08 }));
    const cov = coverage(font, placed, W, TEXT_H);
    const wide = widened(cov, W, TEXT_H, r);
    lay(wide, [0, 0, 0], 0.2, 6);
    lay(wide, outline);
    lay(cov, fill);
  };
  const font = fontFor(title);
  const t = titleLines(font);
  write(font, t.lines, t.size, 405, [255, 255, 255], [240, 100, 90], 14);
  if (subtitle) {
    const f = fontFor(subtitle);
    write(f, [subtitle], Math.min(68, (68 * (W - 2 * MARGIN)) / f.getAdvanceWidth(subtitle, 68)), 525, [255, 212, 59], [59, 111, 216], 10);
  }
  return png(px, W, TEXT_H);
}

// --- the video ---

const last = pieces.length - 1;
// a piece with the extra half-dissolve it needs on each side that has a join
const span = ([a, b], i, d) => [Math.max(0, a - (i > 0 ? d / 2 : 0)), b + (i < last ? d / 2 : 0)];
// the picture of the text comes on stdin, as input 0
const args = ["-hide_banner", "-y", "-v", "error", ...(jsonMode ? ["-progress", "pipe:1"] : ["-stats"]), "-f", "png_pipe", "-i", "pipe:0"];
for (const [d, other] of [[VD, "-an"], [AD, "-vn"]]) {
  for (const [i, p] of pieces.entries()) {
    const [s, e] = span(p, i, d);
    args.push("-ss", s.toFixed(3), "-t", (e - s).toFixed(3), other, "-i", video);
  }
}

const f = [];
// brought to the card's size first: the dissolve and the backdrop are then made from the small picture
for (let i = 0; i <= last; i++) f.push(`[${1 + i}:v]fps=30,scale=1064:598:flags=lanczos,setsar=1,format=yuv420p,settb=AVTB,setpts=PTS-STARTPTS[v${i}]`);
for (let i = 0; i <= last; i++) f.push(`[${1 + pieces.length + i}:a]asetpts=PTS-STARTPTS[a${i}]`);
let v = "v0";
let a = "a0";
let made = span(pieces[0], 0, VD).reduce((s, e) => e - s);
for (let i = 1; i <= last; i++) {
  f.push(`[${v}][v${i}]xfade=transition=fade:duration=${VD}:offset=${(made - VD).toFixed(3)}[x${i}]`);
  f.push(`[${a}][a${i}]acrossfade=d=${AD}:c1=tri:c2=tri[ax${i}]`);
  [v, a] = [`x${i}`, `ax${i}`];
  made += span(pieces[i], i, VD).reduce((s, e) => e - s) - VD;
}
f.push(`[${a}]afade=t=in:d=0.08,afade=t=out:st=${Math.max(0, len - FADE_OUT).toFixed(3)}:d=${FADE_OUT}[aout]`);
f.push(`[${v}]split[bgsrc][fgsrc]`);
// blurred at a quarter of the size: nothing of it is sharp enough to show the difference
f.push(`[bgsrc]scale=-2:480,crop=270:480,gblur=sigma=17,eq=saturation=1.1,drawbox=c=white@0.35:t=fill,scale=1080:1920[bg]`);
f.push(`[fgsrc]pad=1080:614:8:8:white[fg]`);
f.push(`[bg][fg]overlay=0:660[both]`, `[both][0:v]overlay=0:${TEXT_TOP},format=yuv420p[vout]`);

args.push("-filter_complex", f.join(";"), "-map", "[vout]", "-map", "[aout]");
args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart");
fs.mkdirSync(path.dirname(out), { recursive: true });
const part = out.replace(/\.mp4$/, ".part.mp4");
args.push(part);

const rel = (p) => path.relative(root, p).split(path.sep).join("/");
const inside = (p) => (rel(p).startsWith("..") ? path.basename(p) : rel(p));
emit({ t: "temp", path: rel(part) });
emit({ t: "step", id: "short", label: "Cắt và ghép thành video dọc" });
say(`Làm Shorts dài ${len.toFixed(1)} giây từ ${inside(video)}…`);

let child = null;
const removePart = () => {
  try {
    retryHeld(() => fs.rmSync(part, { force: true }));
  } catch {
    // held a moment longer: the app removes a part file at its next start
  }
};
for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]]) {
  process.on(signal, () => {
    child?.kill("SIGKILL");
    removePart();
    process.exit(code);
  });
}
const r = await new Promise((resolve) => {
  const err = [];
  let missing = false;
  child = spawn("ffmpeg", args, { stdio: ["pipe", jsonMode ? "pipe" : "inherit", jsonMode ? "pipe" : "inherit"], windowsHide: true });
  child.stdin.on("error", () => {});
  child.stdin.end(drawText());
  if (jsonMode) {
    readline.createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", (line) => {
      const m = /^out_time_us=(\d+)/.exec(line);
      if (m) emit({ t: "progress", pct: Math.min(1, Number(m[1]) / 1e6 / len) });
    });
    readline.createInterface({ input: child.stderr, crlfDelay: Infinity }).on("line", (l) => {
      err.push(l);
      if (err.length > 200) err.shift();
    });
  }
  child.on("error", (e) => {
    err.push(e.message);
    missing ||= e.code === "ENOENT";
  });
  child.on("close", (status) => resolve({ status, err, missing }));
});
if (r.status !== 0) {
  removePart();
  if (r.missing) fail(NO_FFMPEG);
  if (r.err.some((l) => /No space left on device|ENOSPC/i.test(l))) fail("Ổ đĩa đầy nên đã dừng. Xoá bớt video không cần rồi làm lại.", r.err);
  fail("ffmpeg không làm được video này.", r.err);
}
try {
  retryHeld(() => fs.renameSync(part, out));
} catch (e) {
  removePart();
  fail(`Không thay được ${path.basename(out)}: file đang được mở ở một chương trình khác. Đóng nó rồi làm lại.`, [String(e)]);
}
emit({ t: "shortened", seconds: len, videoAt });
emit({ t: "file", path: rel(out) });
const note = appendRender({
  kind: "short",
  script: title,
  scriptTitle: title,
  options: { video: inside(video), pieces },
  readable: [{ key: "video", name: "Cắt từ", value: inside(video), text: `Cắt từ: ${inside(video)}` }],
  file: inside(out),
  seconds: Math.round(len * 100) / 100,
  bytes: fs.statSync(out, { throwIfNoEntry: false })?.size ?? null,
  renderSeconds: Math.round((Date.now() - startedAt) / 100) / 10,
  commit: codeCommit(),
});
if (note) say(note);
if (!jsonMode) console.log(`Xong: ${rel(out)}`);
emit({ t: "done", ok: true, files: [rel(out)], failed: [], skipped: [] });
