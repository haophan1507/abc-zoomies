// Cut Gemini letter sheets into 26 transparent PNGs.
// Usage: node scripts/art/cut-letters.mjs   (reads public/letters/raw, writes public/letters/A.png ...)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const RAW = "public/letters/raw";
const OUT = "public/letters";

// [file, cols, rows, letters in reading order ('' = skip)]
const SHEETS = [
  ["sprout_01_A-D.png", 2, 2, "ABCD"],
  ["sprout_02_E-H.png", 2, 2, "EFGH"],
  ["sprout_03_I-L.png", 2, 2, "IJKL"],
  ["sprout_04_M-P.png", 2, 2, "MNOP"],
  ["sprout_05_Q-T.png", 2, 2, "QRS_"],
  ["sprout_06_U-X.png", 2, 2, "_VWX"],
  ["sprout_07_Y-Z.png", 2, 1, "Y_"],
  ["sprout_08_Z-zebra.png", 1, 1, "Z"],
  ["sprout_09_T-U-fix.png", 2, 1, "TU"],
];
// Letters whose big enclosed white area is part of the character (O = orange slice with white face).
const KEEP_HOLES = new Set(["O"]);

const readPng = (file) => {
  const probe = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file]).toString().trim();
  const [w, h] = probe.split(",").map(Number);
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 28 });
  return { w, h, data: buf };
};
const writePng = (file, w, h, data) => {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", "-", "-compression_level", "9", file], { input: data, maxBuffer: 1 << 28 });
};

// Background-like: light and unsaturated (white paper + the soft beige ground shadows).
const isBgLike = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mn > 200 && mx - mn < 40) return true;
  // soft beige ground shadow, e.g. rgb(235,218,200)
  return mn > 175 && r > 215 && r >= g && g >= b && mx - mn < 62;
};
const isPureWhite = (r, g, b) => Math.min(r, g, b) > 238 && Math.max(r, g, b) - Math.min(r, g, b) < 14;

function cutOne(img, x0, y0, cw, ch, letter) {
  const { w, data } = img;
  const px = (x, y) => ((y0 + y) * w + (x0 + x)) * 4;
  const N = cw * ch;
  const bg = new Uint8Array(N); // 1 = background
  // 1) flood fill from the crop border through background-like pixels
  const stack = [];
  const push = (x, y) => {
    const i = y * cw + x;
    if (bg[i]) return;
    const p = px(x, y);
    if (!isBgLike(data[p], data[p + 1], data[p + 2])) return;
    bg[i] = 1; stack.push(i);
  };
  for (let x = 0; x < cw; x++) { push(x, 0); push(x, ch - 1); }
  for (let y = 0; y < ch; y++) { push(0, y); push(cw - 1, y); }
  while (stack.length) {
    const i = stack.pop(); const x = i % cw, y = (i / cw) | 0;
    if (x > 0) push(x - 1, y); if (x < cw - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1); if (y < ch - 1) push(x, y + 1);
  }
  // 2) enclosed pure-white regions (letter counters, gaps between arm and prop); keep small ones (eye shine)
  if (!KEEP_HOLES.has(letter)) {
    const seen = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      if (bg[s] || seen[s]) continue;
      const p0 = px(s % cw, (s / cw) | 0);
      if (!isPureWhite(data[p0], data[p0 + 1], data[p0 + 2])) continue;
      const region = [s]; seen[s] = 1;
      for (let k = 0; k < region.length; k++) {
        const i = region[k]; const x = i % cw, y = (i / cw) | 0;
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const j = ny * cw + nx; if (seen[j] || bg[j]) continue;
          const p = px(nx, ny);
          if (!isPureWhite(data[p], data[p + 1], data[p + 2])) continue;
          seen[j] = 1; region.push(j);
        }
      }
      if (region.length > 350) for (const i of region) bg[i] = 1;
    }
  }
  // 3) drop tiny specks (watermark sparkle, noise) but keep sizable separate parts (sun rays)
  const comp = new Int32Array(N).fill(-1); const sizes = [];
  for (let s = 0; s < N; s++) {
    if (bg[s] || comp[s] >= 0) continue;
    const id = sizes.length; const q = [s]; comp[s] = id;
    for (let k = 0; k < q.length; k++) {
      const i = q[k]; const x = i % cw, y = (i / cw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const j = ny * cw + nx; if (bg[j] || comp[j] >= 0) continue; comp[j] = id; q.push(j);
      }
    }
    sizes.push(q.length);
  }
  const biggest = Math.max(...sizes);
  for (let i = 0; i < N; i++) if (!bg[i] && sizes[comp[i]] < Math.max(60, biggest * 0.004)) bg[i] = 1;
  // 4) alpha with a soft 1px edge: edge pixels fade by how white they are
  const alpha = new Uint8Array(N);
  let minX = cw, minY = ch, maxX = -1, maxY = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x; if (bg[i]) continue;
    let edge = false;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]])
      if (nx < 0 || ny < 0 || nx >= cw || ny >= ch || bg[ny * cw + nx]) { edge = true; break; }
    let a = 255;
    if (edge) { const p = px(x, y); const mn = Math.min(data[p], data[p + 1], data[p + 2]); a = Math.max(0, Math.min(255, Math.round((255 - mn) * 255 / 90))); }
    alpha[i] = a;
    if (a > 0) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  }
  const PAD = 10;
  minX = Math.max(0, minX - PAD); minY = Math.max(0, minY - PAD); maxX = Math.min(cw - 1, maxX + PAD); maxY = Math.min(ch - 1, maxY + PAD);
  const ow = maxX - minX + 1, oh = maxY - minY + 1; const out = Buffer.alloc(ow * oh * 4);
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    const i = (minY + y) * cw + (minX + x); const p = px(minX + x, minY + y); const o = (y * ow + x) * 4;
    out[o] = data[p]; out[o + 1] = data[p + 1]; out[o + 2] = data[p + 2]; out[o + 3] = alpha[i];
  }
  return { ow, oh, out };
}

fs.mkdirSync(OUT, { recursive: true });
const report = [];
for (const [file, cols, rows, letters] of SHEETS) {
  const img = readPng(path.join(RAW, file));
  const cw = Math.floor(img.w / cols), ch = Math.floor(img.h / rows);
  [...letters].forEach((L, k) => {
    if (L === "_") return;
    const cx = k % cols, ry = Math.floor(k / cols);
    const { ow, oh, out } = cutOne(img, cx * cw, ry * ch, cw, ch, L);
    writePng(path.join(OUT, `${L}.png`), ow, oh, out);
    report.push(`${L} ${ow}x${oh}`);
  });
}
console.log(report.join("  "));
