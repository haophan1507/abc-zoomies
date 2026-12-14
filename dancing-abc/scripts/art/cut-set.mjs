// Cut character sheets (3x2 grid: stand, wave, jump, lean, spin, action) into transparent PNGs + meta.json.
// Usage: node scripts/art/cut-set.mjs <id> [letters...] [--out=<dir>]
// In:  ../sets-src/<id>/raw/<id>_<L>.png (zoomies also accepts legacy zm_<L>.png)
//      ../sets-src/<id>/prompts.json -> optional "cut": { keepHoles: ["Z"], minHole: { T: 400 }, keepLargest: { B: 1 } }
// Out: public/sets/<id>/<L>_<pose>.png and meta.json (merged when letters are given; --out writes there instead)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const POSES = ["stand", "wave", "jump", "lean", "spin", "action"];
const args = process.argv.slice(2);
const outArg = args.find((a) => a.startsWith("--out="));
const [id, ...only] = args.filter((a) => !a.startsWith("--"));
if (!id) { console.error("Usage: node scripts/art/cut-set.mjs <id> [letters...] [--out=<dir>]"); process.exit(1); }
const SRC = `../sets-src/${id}`;
const RAW = `${SRC}/raw`;
const OUT = outArg ? outArg.slice(6) : `public/sets/${id}`;
const promptsFile = `${SRC}/prompts.json`;
const cut = fs.existsSync(promptsFile) ? (JSON.parse(fs.readFileSync(promptsFile, "utf8").replace(/^\uFEFF/, "")).cut ?? {}) : {};
// Letters whose enclosed white areas are drawn parts (zebra stripes).
const KEEP_HOLES = new Set(cut.keepHoles ?? []);
// Smallest enclosed white area (px) treated as a hole; bigger for T so its white ear tufts stay.
const MIN_HOLE = cut.minHole ?? {};
// Letters whose N largest enclosed white areas per pose are drawn parts (B: white beach-ball centre).
const KEEP_LARGEST = cut.keepLargest ?? {};

const readPng = (file) => {
  const [w, h] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file]).toString().trim().split(",").map(Number);
  const data = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 28 });
  return { w, h, data };
};
const writePng = (file, w, h, data) =>
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", "-", "-compression_level", "9", file], { input: data, maxBuffer: 1 << 28 });

// Background-like: white paper, light grey/beige ground shadows, faint motion smudges.
const isBgLike = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mn > 200 && mx - mn < 40) return true;
  if (mn > 175 && r > 215 && r >= g && g >= b && mx - mn < 62) return true; // beige shadow
  return mn > 185 && mx - mn < 14; // neutral grey shadow
};
const isPureWhite = (r, g, b) => Math.min(r, g, b) > 238 && Math.max(r, g, b) - Math.min(r, g, b) < 14;

function removeBackground(img, letter) {
  const { w, h, data } = img;
  const N = w * h;
  const bg = new Uint8Array(N);
  const stack = [];
  const push = (i) => {
    if (bg[i]) return;
    const p = i * 4;
    if (!isBgLike(data[p], data[p + 1], data[p + 2])) return;
    bg[i] = 1; stack.push(i);
  };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop(); const x = i % w;
    if (x > 0) push(i - 1); if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w); if (i < N - w) push(i + w);
  }
  if (!KEEP_HOLES.has(letter)) {
    const seen = new Uint8Array(N);
    const found = [];
    for (let s = 0; s < N; s++) {
      if (bg[s] || seen[s]) continue;
      const p0 = s * 4;
      if (!isPureWhite(data[p0], data[p0 + 1], data[p0 + 2])) continue;
      const region = [s]; seen[s] = 1;
      for (let k = 0; k < region.length; k++) {
        const i = region[k]; const x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
          if (j < 0 || j >= N || seen[j] || bg[j]) continue;
          const p = j * 4;
          if (!isPureWhite(data[p], data[p + 1], data[p + 2])) continue;
          seen[j] = 1; region.push(j);
        }
      }
      if (region.length <= (MIN_HOLE[letter] ?? 70)) continue;
      // Letter counters are solid blobs; a thin white rim around a pupil is a ring that fills
      // little of its bounding box. Keep those rings (they are eye whites, not see-through).
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (const i of region) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (region.length / ((x1 - x0 + 1) * (y1 - y0 + 1)) < 0.4) continue;
      found.push(region);
    }
    const keep = KEEP_LARGEST[letter];
    let holes = found;
    if (keep) {
      const cellOf = (i) => Math.min(2, Math.floor((i % w) / (w / 3))) + 3 * Math.min(1, Math.floor(((i / w) | 0) / (h / 2)));
      const byCell = {};
      for (const r of found) (byCell[cellOf(r[0])] ||= []).push(r);
      holes = Object.values(byCell).flatMap((rs) => rs.sort((a, b) => b.length - a.length).slice(keep));
    }
    for (const r of holes) for (const i of r) bg[i] = 1;
  }
  restoreEyeWhites(img, bg);
  return bg;
}

// An eye drawn on the letter's edge has its white rim touching the paper, so the flood fill eats
// the rim. Find pupils (small, round, near-black blobs) and give back white pixels around them.
function restoreEyeWhites({ w, h, data }, bg) {
  const N = w * h;
  const isPupil = (p) => Math.max(data[p], data[p + 1], data[p + 2]) < 70;
  const seen = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (seen[s] || bg[s] || !isPupil(s * 4)) continue;
    const q = [s]; seen[s] = 1;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, sx = 0, sy = 0;
    for (let k = 0; k < q.length && q.length < 4000; k++) {
      const i = q[k], x = i % w, y = (i / w) | 0;
      sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= N || seen[j] || bg[j] || !isPupil(j * 4)) continue;
        seen[j] = 1; q.push(j);
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (q.length < 80 || q.length > 2500 || bw / bh > 1.6 || bh / bw > 1.6 || q.length / (bw * bh) < 0.55) continue;
    // Real pupils carry a white sparkle inside their box; wheels and buttons do not.
    let sparkle = false;
    for (let y = y0; y <= y1 && !sparkle; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x, p = i * 4;
        if (!bg[i] && !seen[i] && isPureWhite(data[p], data[p + 1], data[p + 2])) { sparkle = true; break; }
      }
    if (!sparkle) continue;
    const cx = sx / q.length, cy = sy / q.length, r = Math.max(bw, bh) / 2 + 10;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
        const i = y * w + x, p = i * 4;
        if (bg[i] && (x - cx) ** 2 + (y - cy) ** 2 <= r * r && isBgLike(data[p], data[p + 1], data[p + 2])) bg[i] = 0;
      }
  }
}

function components(bg, w, h) {
  const N = w * h; const comp = new Int32Array(N).fill(-1); const list = [];
  for (let s = 0; s < N; s++) {
    if (bg[s] || comp[s] >= 0) continue;
    const id = list.length; const q = [s]; comp[s] = id;
    let sx = 0, sy = 0, minX = w, minY = h, maxX = 0, maxY = 0;
    for (let k = 0; k < q.length; k++) {
      const i = q[k]; const x = i % w, y = (i / w) | 0;
      sx += x; sy += y; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx; if (bg[j] || comp[j] >= 0) continue; comp[j] = id; q.push(j);
      }
    }
    list.push({ id, size: q.length, cx: sx / q.length, cy: sy / q.length, minX, minY, maxX, maxY });
  }
  return { comp, list };
}

// Gemini stamps a translucent white sparkle 144px in from the bottom-right corner. Its alpha map
// (../sets-src/_watermark/alpha.png, measured on a plain black render) lets us undo the blend:
// orig = (obs - 255·a) / (1 - a). Opt in per set with cut.unwatermark; cut.keepWatermark lists keys
// whose raw was already cleaned by hand.
function unwatermark(img) {
  const file = "../sets-src/_watermark/alpha.png";
  if (!fs.existsSync(file)) return;
  const al = readPng(file); // rgba; gray stored in r
  const x0 = img.w - 144, y0 = img.h - 144;
  for (let y = 0; y < al.h; y++)
    for (let x = 0; x < al.w; x++) {
      const a = al.data[(y * al.w + x) * 4] / 255;
      if (a <= 0.01) continue;
      const p = ((y0 + y) * img.w + (x0 + x)) * 4;
      for (let c = 0; c < 3; c++) img.data[p + c] = Math.max(0, Math.min(255, Math.round((img.data[p + c] - 255 * a) / (1 - a))));
    }
}

fs.mkdirSync(OUT, { recursive: true });
const metaFile = path.join(OUT, "meta.json");
const meta = only.length && fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) : {};
const rawRe = new RegExp(`^(?:${id}${id === "zoomies" ? "|zm" : ""})_(\\w+)\\.png$`);
const files = fs.readdirSync(RAW).map((f) => [f, f.match(rawRe)?.[1]]).filter(([, k]) => k && (!only.length || only.includes(k))).sort((a, b) => a[1].localeCompare(b[1]));
for (const [f, key] of files) {
  const letter = key[0];
  const img = readPng(path.join(RAW, f));
  if (cut.unwatermark && !(cut.keepWatermark ?? []).includes(key)) unwatermark(img);
  const { w, h, data } = img;
  const bg = removeBackground(img, letter);
  const { comp, list } = components(bg, w, h);
  const cw = w / 3, ch = h / 2;
  const cellOf = (c) => Math.min(2, Math.floor(c.cx / cw)) + 3 * Math.min(1, Math.floor(c.cy / ch));
  const cells = POSES.map(() => []);
  for (const c of list) cells[cellOf(c)].push(c);
  meta[key] = {};
  cells.forEach((cs, k) => {
    const biggest = Math.max(...cs.map((c) => c.size));
    const keep = new Set(cs.filter((c) => c.size >= Math.max(40, biggest * 0.003)).map((c) => c.id));
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (const c of cs) if (keep.has(c.id)) { minX = Math.min(minX, c.minX); minY = Math.min(minY, c.minY); maxX = Math.max(maxX, c.maxX); maxY = Math.max(maxY, c.maxY); }
    const PAD = 4;
    minX = Math.max(0, minX - PAD); minY = Math.max(0, minY - PAD); maxX = Math.min(w - 1, maxX + PAD); maxY = Math.min(h - 1, maxY + PAD);
    const ow = maxX - minX + 1, oh = maxY - minY + 1; const out = Buffer.alloc(ow * oh * 4);
    let mass = 0, mx = 0;
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const i = (minY + y) * w + (minX + x); const p = i * 4; const o = (y * ow + x) * 4;
      if (bg[i] || !keep.has(comp[i])) continue;
      let a = 255;
      const X = minX + x, Y = minY + y;
      const edge = (X > 0 && bg[i - 1]) || (X < w - 1 && bg[i + 1]) || (Y > 0 && bg[i - w]) || (Y < h - 1 && bg[i + w]);
      if (edge) { const mn = Math.min(data[p], data[p + 1], data[p + 2]); a = Math.max(0, Math.min(255, Math.round((255 - mn) * 255 / 90))); }
      out[o] = data[p]; out[o + 1] = data[p + 1]; out[o + 2] = data[p + 2]; out[o + 3] = a;
      mass += a; mx += a * x;
    }
    const name = `${key}_${POSES[k]}.png`;
    writePng(path.join(OUT, name), ow, oh, out);
    // comX: horizontal centre of mass (px from left) so poses line up when swapped; feet = bottom edge.
    meta[key][POSES[k]] = { file: `sets/${id}/${name}`, w: ow, h: oh, comX: Math.round(mx / Math.max(1, mass)), cellBottom: Math.round((Math.floor(k / 3) + 1) * ch - maxY) };
  });
  process.stdout.write(key + " ");
}
fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
console.log("\nmeta.json written");


