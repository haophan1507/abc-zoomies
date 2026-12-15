// Join finished videos into one long video (the app's "Ghép video dài"), with ffmpeg only, nothing rendered again:
//   node scripts/join.mjs [--json] < plan.json
//   plan = { out: "out/ghep-….mp4", parts: [{ file: "out/song-….mp4", title: "…" }, …], cards: true|false }
//   (paths from dancing-abc/, or absolute)
// The videos are stream-copied one after another when they all share codec, size, frame rate and sound settings and
// their loudness is close; otherwise (or with cards) each one is scaled, padded and re-encoded to the same settings,
// its sound made exactly as long as its picture so no join drifts. Loudness is left as it is unless the videos differ
// by more than LOUDNESS_SPREAD LU: then each is brought to their middle level. cards: a plain coloured card with the
// next video's title (CARD_SEC, silent) between two videos, drawn here (opentype.js) and fed to ffmpeg as a picture.
// The result is written as <out>.part.mp4 and renamed over <out> only once whole. A stop (Ctrl+C, the app's cancel)
// removes the part file and the cards.
//   --json: progress as JSON lines (scripts/lib/events.mjs), plus { t: "joined", seconds, how, parts: [{ file, at, seconds }] }
//           before `done`: what the file was made from, for the app.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import opentype from "opentype.js";
import { emit, jsonMode, say } from "./lib/events.mjs";
import { sizeText, spaceProblem } from "./lib/disk.mjs";
import { retryHeld } from "./lib/files.mjs";
import { appendRender, codeCommit } from "./lib/renderlog.mjs";

const root = path.resolve(import.meta.dirname, "..");
const CARD_SEC = 2;
const LOUDNESS_SPREAD = 3;
const RATE = 48000;
// room kept free besides the file itself
const SPARE = 100 * 1024 ** 2;
const CARD_COLOURS = [
  [242, 116, 43],
  [47, 143, 224],
  [47, 163, 107],
  [138, 92, 240],
  [224, 80, 143],
];

let child = null;
let part = null;
let cardDir = null;
let stopping = false;

const cleanUp = () => {
  for (const p of [part, cardDir]) {
    if (!p) continue;
    try {
      retryHeld(() => fs.rmSync(p, { recursive: true, force: true }));
    } catch {
      // held a moment longer: the app removes a part file at its next start
    }
  }
};
const onSignal = (signal) => {
  stopping = true;
  child?.kill("SIGKILL");
  cleanUp();
  process.exit(signal === "SIGINT" ? 130 : 143);
};
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

const fail = (msg, detail = []) => {
  cleanUp();
  for (const line of detail) say(line);
  if (jsonMode) {
    emit({ t: "problem", text: msg });
    emit({ t: "done", ok: false, files: [], failed: [], skipped: [] });
  } else console.error(msg);
  process.exit(1);
};

/** a child process; its stdout lines to `lines`, stderr kept (the last 200 lines); missing = not installed */
const run = (cmd, args, { lines, input } = {}) =>
  new Promise((resolve) => {
    const err = [];
    let missing = false;
    child = spawn(cmd, args, { cwd: root, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"], windowsHide: true });
    if (input !== undefined) {
      child.stdin.on("error", () => {});
      child.stdin.end(input);
    }
    let out = "";
    child.stdout.setEncoding("utf8");
    if (lines) readline.createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", lines);
    else child.stdout.on("data", (d) => (out += d));
    readline.createInterface({ input: child.stderr, crlfDelay: Infinity }).on("line", (l) => {
      err.push(l);
      if (err.length > 200) err.shift();
    });
    child.on("error", (e) => {
      err.push(e.message);
      missing ||= e.code === "ENOENT";
    });
    child.on("close", (status) => {
      child = null;
      if (!stopping) resolve({ status, stdout: out, stderr: err, missing });
    });
  });

const NO_FFMPEG = "Máy chưa có ffmpeg. Mở Cài đặt để xem cách cài.";

// --- the plan ---

const startedAt = Date.now();
const plan = (() => {
  try {
    return JSON.parse(fs.readFileSync(0, "utf8"));
  } catch {
    return null;
  }
})();
if (!plan || typeof plan.out !== "string" || !Array.isArray(plan.parts) || plan.parts.length < 2) {
  fail("usage: node scripts/join.mjs [--json] < plan.json (plan = { out, parts: [{ file, title }, …] (2 trở lên), cards })");
}
const out = path.resolve(root, plan.out);
part = out.replace(/\.mp4$/i, "") + ".part.mp4";
const rel = (p) => path.relative(root, p).split(path.sep).join("/");
const parts = plan.parts.map((p) => ({ file: path.resolve(root, String(p.file)), title: String(p.title ?? "") }));
const cards = plan.cards === true;

// --- what each video is ---

emit({ t: "step", id: "probe", label: "Đọc các video" });
const ratio = (s) => {
  const [a, b] = String(s ?? "").split("/").map(Number);
  return b ? a / b : a;
};
const fpsText = (r) => String(Math.round(ratio(r) * 100) / 100).replace(".", ",");
for (const [i, p] of parts.entries()) {
  const st = fs.statSync(p.file, { throwIfNoEntry: false });
  if (!st?.isFile()) fail(`Không còn file của phần ${i + 1} (${p.title}) trên máy.`, [p.file]);
  const r = await run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-show_data", "-of", "json", p.file]);
  if (r.status !== 0) fail(r.missing ? NO_FFMPEG : `Không đọc được video của phần ${i + 1} (${p.title}).`, r.stderr);
  const info = JSON.parse(r.stdout);
  const v = info.streams.find((s) => s.codec_type === "video");
  const a = info.streams.find((s) => s.codec_type === "audio");
  if (!v) fail(`Phần ${i + 1} (${p.title}) không có hình.`);
  const hash = (s) => (s?.extradata ? crypto.createHash("sha1").update(s.extradata).digest("hex") : "");
  p.at = st.mtimeMs;
  p.size = st.size;
  p.video = { codec: v.codec_name, profile: v.profile, w: v.width, h: v.height, pix: v.pix_fmt, fps: v.r_frame_rate, sar: v.sample_aspect_ratio ?? "1:1", extra: hash(v) };
  p.audio = a ? { codec: a.codec_name, profile: a.profile, rate: a.sample_rate, channels: a.channels, layout: a.channel_layout, extra: hash(a) } : null;
  // the picture's length decides the part's length; the sound is made to match it when re-encoding
  p.seconds = Number(v.duration) || (Number(v.nb_frames) && ratio(v.r_frame_rate) ? Number(v.nb_frames) / ratio(v.r_frame_rate) : Number(info.format.duration));
  if (!(p.seconds > 0)) fail(`Không biết độ dài của phần ${i + 1} (${p.title}).`);
}

// --- loudness ---

emit({ t: "step", id: "loudness", label: "Đo âm lượng các video" });
for (const p of parts) {
  if (!p.audio) continue;
  const r = await run("ffmpeg", ["-hide_banner", "-nostdin", "-nostats", "-i", p.file, "-map", "0:a:0", "-af", "ebur128", "-f", "null", "-"]);
  if (r.status !== 0) fail(r.missing ? NO_FFMPEG : `Không đo được âm lượng của "${p.title}".`, r.stderr);
  // the summary at the end: "    I:         -14.0 LUFS"
  const m = [...r.stderr.join("\n").matchAll(/^\s*I:\s+(-?[\d.]+|-inf) LUFS/gm)].pop();
  const lufs = m ? Number(m[1]) : NaN;
  p.lufs = Number.isFinite(lufs) && lufs > -70 ? lufs : null;
}
const heard = parts.filter((p) => p.lufs !== null && p.lufs !== undefined).map((p) => p.lufs).sort((a, b) => a - b);
const spread = heard.length ? heard[heard.length - 1] - heard[0] : 0;
const level = heard.length ? heard[Math.floor(heard.length / 2)] : null;
const evenOut = spread > LOUDNESS_SPREAD;
const lu = (n) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const loudness = evenOut
  ? `âm lượng các video chênh nhau ${lu(spread)} LU nên chỉnh về cùng mức (${lu(level)} LUFS)`
  : `âm lượng giữ nguyên (các video chênh nhau ${lu(spread)} LU)`;

// --- copy or re-encode ---

const differs = (pick) => new Set(parts.map((p) => JSON.stringify(pick(p)))).size > 1;
const reasons = [];
if (cards) reasons.push("có thẻ chuyển giữa các bài");
if (differs((p) => [p.video.w, p.video.h])) reasons.push(`khác kích thước (${[...new Set(parts.map((p) => `${p.video.w}×${p.video.h}`))].join(", ")})`);
if (differs((p) => ratio(p.video.fps))) reasons.push(`khác tốc độ khung hình (${[...new Set(parts.map((p) => fpsText(p.video.fps)))].join(", ")} hình/giây)`);
// pictures of another size are encoded differently anyway: said only when nothing above says why
if (!reasons.length && differs((p) => [p.video.codec, p.video.profile, p.video.pix, p.video.sar, p.video.extra])) reasons.push("hình mã hoá khác kiểu");
if (parts.some((p) => !p.audio)) reasons.push("có video không có tiếng");
else if (differs((p) => p.audio.rate)) reasons.push(`khác tần số tiếng (${[...new Set(parts.map((p) => p.audio.rate))].join(", ")} Hz)`);
else if (differs((p) => p.audio.channels)) reasons.push("khác số kênh tiếng");
else if (differs((p) => p.audio)) reasons.push("tiếng mã hoá khác kiểu");
const copy = !reasons.length && !evenOut;

// the frame and sound every part is brought to: the biggest picture, the most common frame rate (the higher one on a tie)
const big = parts.reduce((b, p) => (p.video.w * p.video.h > b.video.w * b.video.h ? p : b), parts[0]);
const W = big.video.w + (big.video.w % 2);
const H = big.video.h + (big.video.h % 2);
const rates = new Map();
for (const p of parts) rates.set(p.video.fps, (rates.get(p.video.fps) ?? 0) + 1);
const FPS = [...rates].sort((a, b) => b[1] - a[1] || ratio(b[0]) - ratio(a[0]))[0][0];

// re-encoded, each part is a whole number of frames long, its sound cut to exactly that length: no join drifts
const F = ratio(FPS);
for (const p of parts) {
  p.frames = Math.max(1, Math.round(p.seconds * F));
  if (!copy) p.seconds = p.frames / F;
}
const total = parts.reduce((s, p) => s + p.seconds, 0) + (cards ? (parts.length - 1) * CARD_SEC : 0);
const sizes = parts.reduce((s, p) => s + p.size, 0);
// a re-encode may come out bigger than its sources (they were made at a lower quality): room for half again
const need = (copy ? sizes : sizes * 1.5) + SPARE;
const full = spaceProblem(path.dirname(out), need);
if (full) fail(full);

const how = copy
  ? `Ghép nhanh, không mã hoá lại: các video cùng thông số; ${loudness}`
  : `Mã hoá lại để ghép (${W}×${H}, ${fpsText(FPS)} hình/giây): ${[reasons.join(", "), loudness].filter(Boolean).join("; ")}`;
say(how);
say(`Độ dài: ${Math.round(total)} giây; cần khoảng ${sizeText(need)} trên ổ đĩa.`);

// --- cards ---

// The project's round font has Latin letters only: a title it cannot write (most Vietnamese) takes a bold system font
// that has every letter of it (macOS, Windows, Linux), or the round font after all.
const FONTS = [
  path.join(root, "public", "fonts", "baloo2-800.woff"),
  "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
  "/Library/Fonts/Arial Bold.ttf",
  path.join(process.env.WINDIR ?? "C:\\Windows", "Fonts", "arialbd.ttf"),
  path.join(process.env.WINDIR ?? "C:\\Windows", "Fonts", "segoeuib.ttf"),
  "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
];
const fonts = new Map();
const loadFont = (file) => {
  if (!fonts.has(file)) {
    let font = null;
    try {
      const buf = fs.readFileSync(file);
      font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    } catch {
      // not on this machine, or not a font opentype.js reads
    }
    fonts.set(file, font);
  }
  return fonts.get(file);
};
const fontFor = (text) => {
  const chars = [...text.normalize("NFC")].filter((c) => c.trim());
  for (const f of FONTS) {
    const font = loadFont(f);
    if (font && chars.every((c) => font.charToGlyph(c).index > 0)) return font;
  }
  return loadFont(FONTS[0]);
};

/** a card as a PPM picture: the colour, and `title` in white with a soft shadow, wrapped to at most 3 lines */
function drawCard(file, title, colour) {
  title = title.normalize("NFC");
  const font = fontFor(title);
  const maxW = W * 0.8;
  const words = title.trim().split(/\s+/).filter(Boolean);
  let size = H * 0.13;
  let lines = [];
  for (; size > H * 0.03; size *= 0.9) {
    lines = [];
    let line = "";
    let fits = true;
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (font.getAdvanceWidth(next, size) <= maxW) line = next;
      else {
        if (line) lines.push(line);
        line = w;
        if (font.getAdvanceWidth(w, size) > maxW) fits = false;
      }
    }
    if (line) lines.push(line);
    if (fits && lines.length <= 3) break;
  }
  const lh = size * 1.2;
  const top = H / 2 - (lines.length * lh) / 2;
  const cov = new Float32Array(W * H);
  // the outline of every line, flattened to straight edges (y down)
  const edges = [];
  const add = (x0, y0, x1, y1) => {
    if (y0 !== y1) edges.push(y0 < y1 ? [x0, y0, x1, y1, 1] : [x1, y1, x0, y0, -1]);
  };
  for (const [i, line] of lines.entries()) {
    const x = (W - font.getAdvanceWidth(line, size)) / 2;
    const y = top + i * lh + (lh + size * 0.7) / 2;
    let sx = 0;
    let sy = 0;
    let cx = 0;
    let cy = 0;
    for (const c of font.getPath(line, x, y, size).commands) {
      if (c.type === "M") [sx, sy, cx, cy] = [c.x, c.y, c.x, c.y];
      else if (c.type === "L") {
        add(cx, cy, c.x, c.y);
        [cx, cy] = [c.x, c.y];
      } else if (c.type === "Q" || c.type === "C") {
        const n = 10;
        for (let k = 1; k <= n; k++) {
          const t = k / n;
          const u = 1 - t;
          const px = c.type === "Q" ? u * u * cx + 2 * u * t * c.x1 + t * t * c.x : u ** 3 * cx + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x;
          const py = c.type === "Q" ? u * u * cy + 2 * u * t * c.y1 + t * t * c.y : u ** 3 * cy + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y;
          add(cx, cy, px, py);
          [cx, cy] = [px, py];
        }
      } else if (c.type === "Z") {
        add(cx, cy, sx, sy);
        [cx, cy] = [sx, sy];
      }
    }
  }
  // non-zero fill, SUB rows of samples per pixel row, exact cover across each row
  const SUB = 5;
  if (!edges.length) edges.push([0, 0, 0, 0, 1]);
  const y0 = Math.max(0, Math.floor(Math.min(...edges.map((e) => e[1]))));
  const y1 = Math.min(H - 1, Math.ceil(Math.max(...edges.map((e) => e[3]))));
  const span = (row, a, b, wgt) => {
    a = Math.max(0, a);
    b = Math.min(W, b);
    if (b <= a) return;
    const ia = Math.floor(a);
    const ib = Math.floor(b);
    if (ia === ib) cov[row + ia] += (b - a) * wgt;
    else {
      cov[row + ia] += (ia + 1 - a) * wgt;
      for (let x = ia + 1; x < ib; x++) cov[row + x] += wgt;
      if (ib < W) cov[row + ib] += (b - ib) * wgt;
    }
  };
  for (let y = y0; y <= y1; y++) {
    for (let s = 0; s < SUB; s++) {
      const sy = y + (s + 0.5) / SUB;
      const xs = [];
      for (const [ax, ay, bx, by, dir] of edges) if (sy >= ay && sy < by) xs.push([ax + ((sy - ay) / (by - ay)) * (bx - ax), dir]);
      xs.sort((p, q) => p[0] - q[0]);
      let wind = 0;
      let from = 0;
      for (const [x, dir] of xs) {
        if (wind === 0) from = x;
        wind += dir;
        if (wind === 0) span(y * W, from, x, 1 / SUB);
      }
    }
  }
  const head = Buffer.from(`P6\n${W} ${H}\n255\n`);
  const px = Buffer.alloc(W * H * 3);
  const shadow = Math.max(2, Math.round(size * 0.04));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const t = Math.min(1, cov[i]);
      const sh = x >= shadow && y >= shadow ? Math.min(1, cov[i - shadow * W - shadow]) * 0.25 : 0;
      for (let k = 0; k < 3; k++) {
        const bg = colour[k] * (1 - sh);
        px[i * 3 + k] = Math.round(bg * (1 - t) + 255 * t);
      }
    }
  }
  fs.writeFileSync(file, Buffer.concat([head, px]));
}

const cardFiles = [];
if (cards) {
  emit({ t: "step", id: "cards", label: "Vẽ thẻ chuyển" });
  cardDir = fs.mkdtempSync(path.join(os.tmpdir(), "abc-ghep-"));
  for (let i = 1; i < parts.length; i++) {
    const f = path.join(cardDir, `card-${i}.ppm`);
    drawCard(f, parts[i].title || `Phần ${i + 1}`, CARD_COLOURS[(i - 1) % CARD_COLOURS.length]);
    cardFiles.push(f);
  }
}

// --- join ---

emit({ t: "temp", path: rel(part) });
emit({ t: "step", id: "join", label: copy ? "Ghép nhanh, không mã hoá lại (các video cùng thông số)" : `Mã hoá lại để ghép: ${[...reasons, ...(evenOut ? ["âm lượng các video chênh nhau nhiều"] : [])].join(", ")}`, part: 1, parts: 1 });
const samples = (seconds) => Math.round(seconds * RATE);
let args;
let input;
if (copy) {
  // -copyts: each video's sound and picture keep the start the concat demuxer gives them (without it the picture
  // of the first one starts ~40 ms after its sound). The concat demuxer's list, on stdin: absolute file: paths (a bare one would be read as next to "pipe:"), forward
  // slashes, single quotes escaped
  const q = (f) => `'file:${f.split(path.sep).join("/").replace(/'/g, "'\\''")}'`;
  input = parts.map((p) => `file ${q(p.file)}\n`).join("");
  args = ["-f", "concat", "-safe", "0", "-protocol_whitelist", "file,pipe", "-i", "pipe:0", "-map", "0:v:0", "-map", "0:a:0", "-c", "copy", "-copyts"];
} else {
  args = [];
  const graph = [];
  const chain = [];
  let n = 0;
  for (const [i, p] of parts.entries()) {
    if (i > 0 && cards) {
      args.push("-loop", "1", "-framerate", FPS, "-t", String(CARD_SEC), "-i", cardFiles[i - 1]);
      const fade = Math.min(0.3, CARD_SEC / 4);
      graph.push(
        `[${n}:v]format=yuv420p,setsar=1,fade=t=in:st=0:d=${fade},fade=t=out:st=${CARD_SEC - fade}:d=${fade},trim=end_frame=${Math.round(CARD_SEC * F)},setpts=PTS-STARTPTS[v${n}]`,
        `anullsrc=r=${RATE}:cl=stereo,atrim=end_sample=${samples(CARD_SEC)},asetpts=PTS-STARTPTS[a${n}]`,
      );
      chain.push(`[v${n}][a${n}]`);
      n++;
    }
    args.push("-i", p.file);
    graph.push(
      `[${n}:v:0]setpts=PTS-STARTPTS,scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${FPS},format=yuv420p,trim=end_frame=${p.frames},setpts=PTS-STARTPTS[v${n}]`,
    );
    const gain = evenOut && p.lufs !== null && p.lufs !== undefined ? level - p.lufs : 0;
    const volume = Math.abs(gain) >= 0.1 ? `,volume=${gain.toFixed(2)}dB${gain > 0 ? ",alimiter=limit=0.97:level=false" : ""}` : "";
    graph.push(
      p.audio
        ? `[${n}:a:0]asetpts=PTS-STARTPTS,aresample=${RATE},aformat=sample_fmts=fltp:channel_layouts=stereo${volume},apad,atrim=end_sample=${samples(p.seconds)},asetpts=PTS-STARTPTS[a${n}]`
        : `anullsrc=r=${RATE}:cl=stereo,atrim=end_sample=${samples(p.seconds)},asetpts=PTS-STARTPTS[a${n}]`,
    );
    chain.push(`[v${n}][a${n}]`);
    n++;
  }
  graph.push(`${chain.join("")}concat=n=${chain.length}:v=1:a=1[v][a]`);
  args.push("-filter_complex", graph.join(";"), "-map", "[v]", "-map", "[a]");
  args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", FPS, "-c:a", "aac", "-b:a", "192k", "-ar", String(RATE), "-ac", "2");
}
const r = await run(
  "ffmpeg",
  ["-hide_banner", ...(input === undefined ? ["-nostdin"] : []), "-nostats", "-y", ...args, "-f", "mp4", "-progress", "pipe:1", part],
  {
    input,
    lines: (line) => {
      const m = /^out_time_us=(\d+)/.exec(line);
      if (m) emit({ t: "progress", pct: Math.min(1, Number(m[1]) / 1e6 / total) });
    },
  },
);
// a part the concat list could not open still lets ffmpeg end "well" (-xerror is no cure: it also stops on the harmless
// "Non-monotonic DTS" every stream copy of AAC sound prints)
if (r.status === 0 && r.stderr.some((l) => /Impossible to open/i.test(l))) fail("Có một video không mở được trong lúc ghép (có thể nó vừa bị xoá). File ghép cũ (nếu có) vẫn giữ nguyên. Ghép lại.", r.stderr);
if (r.status !== 0) {
  if (r.missing) fail(NO_FFMPEG);
  if (r.stderr.some((l) => /No space left on device|ENOSPC/i.test(l))) fail("Ổ đĩa đầy trong lúc ghép nên đã dừng. Xoá bớt video không cần (hoặc dọn ổ đĩa) rồi ghép lại.", r.stderr);
  fail("ffmpeg không ghép được các video này.", r.stderr);
}
// a part that could not be read to its end (gone, or cut short) can still leave ffmpeg "done": the file must be as long
// as planned before it replaces the one there
const length = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", part]);
const made = Number(length.stdout.trim());
if (length.status !== 0 || !Number.isFinite(made) || Math.abs(made - total) > 0.5) {
  fail(
    `Video ghép ra không đủ dài (${Number.isFinite(made) ? Math.round(made * 10) / 10 : "?"} giây, cần ${Math.round(total * 10) / 10} giây): có một video không đọc được hết, có thể nó đã bị xoá hay hỏng. File ghép cũ (nếu có) vẫn giữ nguyên. Xem lại các video rồi ghép lại.`,
    length.stderr,
  );
}
try {
  retryHeld(() => fs.renameSync(part, out));
} catch (e) {
  fail("Không thay được file video ghép cũ: nó đang được mở ở một chương trình khác (ví dụ một trình phát video). Đóng chương trình đó rồi ghép lại.", [String(e)]);
}
part = null;
cleanUp();
emit({ t: "joined", seconds: total, how, parts: parts.map((p) => ({ file: rel(p.file), at: p.at, seconds: p.seconds })) });
emit({ t: "file", path: rel(out) });
// the shared log of renders (da-render.jsonl): a note when it cannot be written or sent, never a failure
{
  const name = typeof plan.name === "string" && plan.name ? plan.name : path.basename(out, ".mp4");
  const titles = parts.map((p) => p.title || path.basename(p.file, ".mp4"));
  // the log is public: a file outside the project is written by its name only
  const inside = (p) => (rel(p).startsWith("..") ? path.basename(p) : rel(p));
  const chip = (key, label, value) => ({ key, name: label, value, text: `${label}: ${value}` });
  const note = appendRender({
    kind: "compilation",
    script: name,
    scriptTitle: name,
    options: { cards, parts: parts.map((p) => ({ file: inside(p.file), title: p.title, seconds: Math.round(p.seconds * 100) / 100 })) },
    readable: [chip("parts", "Gồm", titles.join(" + ")), chip("cards", "Thẻ tên giữa các video", cards ? "có" : "không"), chip("how", "Cách ghép", how)],
    file: inside(out),
    seconds: Math.round(total * 100) / 100,
    bytes: fs.statSync(out, { throwIfNoEntry: false })?.size ?? null,
    renderSeconds: Math.round((Date.now() - startedAt) / 100) / 10,
    commit: codeCommit(),
  });
  if (note) say(note);
}
if (!jsonMode) console.log(`Xong: ${rel(out)}`);
emit({ t: "done", ok: true, files: [rel(out)], failed: [], skipped: [] });
