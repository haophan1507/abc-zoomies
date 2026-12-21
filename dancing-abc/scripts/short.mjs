// Cut a vertical YouTube Short (1080x1920) out of a finished 16:9 video, with ffmpeg only:
//   npm run short -- <recipe.json>          (a recipe from ../sets-src/shorts/, or any path)
//   recipe = { video: "out/song-….mp4", title: "…", subtitle?: "…", pieces: [[startSec, endSec], …] }
//   (video from dancing-abc/, or absolute); the Short is written to out/shorts/<recipe name>.mp4
// The pieces are played one after another. Choose them so the music runs on at each join: a whole number of bars
// apart, or better the same point of the same tune (a song often sings a phrase twice). Each join gets a short video
// dissolve (VD) and audio crossfade (AD) centred on it, so the join stays where the recipe says; the sound fades out at
// the end. The frame: a blurred, lightened copy of the video behind, the whole 16:9 picture in a white card, the title
// above it in the project's round font. The bottom of the frame stays empty: YouTube's buttons and caption cover it.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve(import.meta.dirname, "..");
const VD = 0.3;
const AD = 0.08;
const FADE_OUT = 0.6;

const fail = (text) => {
  console.error(text);
  process.exit(1);
};

const recipeFile = process.argv[2];
if (!recipeFile) fail("Cách dùng: npm run short -- <công thức.json>   (ví dụ ../sets-src/shorts/sing-the-letters-sprout.json)");
let recipe;
try {
  recipe = JSON.parse(fs.readFileSync(path.resolve(recipeFile), "utf8"));
} catch (e) {
  fail(`Không đọc được công thức ${recipeFile}: ${e.message}`);
}
const { title, subtitle = "", pieces } = recipe;
const video = path.resolve(root, recipe.video ?? "");
if (!recipe.video || !fs.existsSync(video)) fail(`Không có video ${recipe.video}. Hãy xuất video đó trước (npm run render).`);
if (!title) fail("Công thức thiếu title (dòng chữ lớn phía trên).");
if (!Array.isArray(pieces) || !pieces.length || pieces.some((p) => !(p.length === 2 && p[0] >= 0 && p[1] > p[0] + VD))) {
  fail("pieces phải là danh sách [giây bắt đầu, giây kết thúc], mỗi đoạn dài hơn 0,3 giây.");
}
const out = path.join(root, "out", "shorts", `${path.basename(recipeFile, ".json")}.mp4`);

// ffmpeg's drawtext reads TrueType, not WOFF: unpack the project's font (WOFF 1.0 = zlib-packed sfnt tables)
function woffToSfnt(w) {
  const n = w.readUInt16BE(12);
  const tables = [];
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20;
    const [tag, off, comp, orig, sum] = [0, 4, 8, 12, 16].map((k) => w.readUInt32BE(o + k));
    const raw = w.subarray(off, off + comp);
    tables.push({ tag, sum, data: comp < orig ? zlib.inflateSync(raw) : raw });
  }
  let es = 0;
  while (1 << (es + 1) <= n) es++;
  const range = (1 << es) * 16;
  const head = Buffer.alloc(12 + 16 * n);
  head.writeUInt32BE(w.readUInt32BE(4), 0);
  head.writeUInt16BE(n, 4);
  head.writeUInt16BE(range, 6);
  head.writeUInt16BE(es, 8);
  head.writeUInt16BE(n * 16 - range, 10);
  const parts = [head];
  let at = head.length;
  for (const [i, t] of tables.entries()) {
    head.writeUInt32BE(t.tag, 12 + i * 16);
    head.writeUInt32BE(t.sum, 16 + i * 16);
    head.writeUInt32BE(at, 20 + i * 16);
    head.writeUInt32BE(t.data.length, 24 + i * 16);
    const pad = (4 - (t.data.length % 4)) % 4;
    parts.push(t.data, Buffer.alloc(pad));
    at += t.data.length + pad;
  }
  return Buffer.concat(parts);
}

// font and texts go in a folder of their own, ffmpeg runs there: no paths inside the filter, so nothing to escape
const work = fs.mkdtempSync(path.join(os.tmpdir(), "abc-short-"));
fs.writeFileSync(path.join(work, "font.ttf"), woffToSfnt(fs.readFileSync(path.join(root, "public", "fonts", "baloo2-800.woff"))));
fs.writeFileSync(path.join(work, "title.txt"), title);
fs.writeFileSync(path.join(work, "subtitle.txt"), subtitle);

const last = pieces.length - 1;
// a piece with the extra half-dissolve it needs on each side that has a join
const span = ([a, b], i, d) => [a - (i > 0 ? d / 2 : 0), b + (i < last ? d / 2 : 0)];
const args = ["-hide_banner", "-nostdin", "-y", "-v", "error", "-stats"];
for (const d of [VD, AD]) {
  for (const [i, p] of pieces.entries()) {
    const [s, e] = span(p, i, d);
    args.push("-ss", s.toFixed(3), "-t", (e - s).toFixed(3), "-i", video);
  }
}

const f = [];
for (let i = 0; i <= last; i++) f.push(`[${i}:v]fps=30,settb=AVTB,setpts=PTS-STARTPTS[v${i}]`);
for (let i = 0; i <= last; i++) f.push(`[${pieces.length + i}:a]asetpts=PTS-STARTPTS[a${i}]`);
let v = "v0";
let a = "a0";
let len = span(pieces[0], 0, VD).reduce((s, e) => e - s);
for (let i = 1; i <= last; i++) {
  f.push(`[${v}][v${i}]xfade=transition=fade:duration=${VD}:offset=${(len - VD).toFixed(3)}[x${i}]`);
  f.push(`[${a}][a${i}]acrossfade=d=${AD}:c1=tri:c2=tri[ax${i}]`);
  [v, a] = [`x${i}`, `ax${i}`];
  len += span(pieces[i], i, VD).reduce((s, e) => e - s) - VD;
}
f.push(`[${a}]afade=t=in:d=0.08,afade=t=out:st=${(len - FADE_OUT).toFixed(3)}:d=${FADE_OUT}[aout]`);
f.push(`[${v}]split[bgsrc][fgsrc]`);
f.push(`[bgsrc]scale=-2:960,crop=540:960,gblur=sigma=34,eq=saturation=1.1,drawbox=c=white@0.35:t=fill,scale=1080:1920[bg]`);
f.push(`[fgsrc]scale=1064:598,pad=1080:614:8:8:white[fg]`);
const text = (file, size, y, colour, border, bw) =>
  `drawtext=fontfile=font.ttf:textfile=${file}:fontsize=${size}:fontcolor=${colour}:borderw=${bw}:bordercolor=${border}` +
  `:shadowx=0:shadowy=6:shadowcolor=0x00000033:x=(w-text_w)/2:y=${y}`;
const texts = [text("title.txt", 112, 330, "white", "0xF0645A", 14)];
if (subtitle) texts.push(text("subtitle.txt", 68, 480, "0xFFD43B", "0x3B6FD8", 10));
f.push(`[bg][fg]overlay=0:660,${texts.join(",")},format=yuv420p[vout]`);

args.push("-filter_complex", f.join(";"), "-map", "[vout]", "-map", "[aout]");
args.push("-c:v", "libx264", "-preset", "medium", "-crf", "18", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart");
fs.mkdirSync(path.dirname(out), { recursive: true });
const part = out.replace(/\.mp4$/, ".part.mp4");
args.push(part);

console.log(`Làm Shorts dài ${len.toFixed(1)} giây từ ${path.relative(root, video)}…`);
const r = spawnSync("ffmpeg", args, { stdio: "inherit", cwd: work, windowsHide: true });
fs.rmSync(work, { recursive: true, force: true });
if (r.error) fail(`Không chạy được ffmpeg (${r.error.message}). Máy cần cài ffmpeg.`);
if (r.status !== 0) {
  fs.rmSync(part, { force: true });
  fail("ffmpeg không làm được video này.");
}
fs.renameSync(part, out);
console.log(`Xong: ${path.relative(root, out)}`);
