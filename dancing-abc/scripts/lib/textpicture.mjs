// Text drawn as pixels, for the videos ffmpeg puts together (join.mjs's cards, short.mjs's title): ffmpeg's own drawtext is
// missing from some builds (Homebrew's), so the letters come from opentype.js and are filled here.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import opentype from "opentype.js";
import { root } from "./args.mjs";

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
/** the font to write `text` with */
export const fontFor = (text) => {
  const chars = [...text.normalize("NFC")].filter((c) => c.trim());
  for (const f of FONTS) {
    const font = loadFont(f);
    if (font && chars.every((c) => font.charToGlyph(c).index > 0)) return font;
  }
  return loadFont(FONTS[0]);
};

/** how much of each pixel of a W×H picture the lines cover (0 to 1); each line = { text, size, x, y } (y = its baseline) */
export function coverage(font, lines, W, H) {
  const cov = new Float32Array(W * H);
  // the outline of every line, flattened to straight edges (y down)
  const edges = [];
  const add = (x0, y0, x1, y1) => {
    if (y0 !== y1) edges.push(y0 < y1 ? [x0, y0, x1, y1, 1] : [x1, y1, x0, y0, -1]);
  };
  for (const { text, size, x, y } of lines) {
    let sx = 0;
    let sy = 0;
    let cx = 0;
    let cy = 0;
    for (const c of font.getPath(text, x, y, size).commands) {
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
  return cov;
}

/** a coverage made `r` pixels wider all round: the outline behind the letters */
export function widened(cov, W, H, r) {
  const at = new Set();
  for (const k of [r, r * 0.66, r * 0.33]) {
    const n = Math.max(8, Math.ceil(2 * Math.PI * k));
    for (let i = 0; i < n; i++) at.add(Math.round(k * Math.sin((2 * Math.PI * i) / n)) * 4096 + Math.round(k * Math.cos((2 * Math.PI * i) / n)));
  }
  const offsets = [...at].map((v) => [v - Math.round(v / 4096) * 4096, Math.round(v / 4096)]);
  const out = Float32Array.from(cov);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = cov[y * W + x];
      if (!c) continue;
      for (const [dx, dy] of offsets) {
        const px = x + dx;
        const py = y + dy;
        if (px >= 0 && px < W && py >= 0 && py < H && out[py * W + px] < c) out[py * W + px] = c;
      }
    }
  }
  return out;
}

/** RGBA pixels as a PNG file's bytes */
export function png(rgba, W, H) {
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, "latin1");
    data.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) rgba.copy(rows, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}
