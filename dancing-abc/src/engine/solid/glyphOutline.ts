// The outline of a capital letter from a font file, laid out like the flat glyph characters:
// 100-unit character space with y up (feet at 0, baseline at 16, cap top at 94), centred like <text text-anchor="middle">.
import type { Font } from "opentype.js";
import type { FontMetrics } from "../characters/fontMetrics";
import type { Contours, Pt } from "./puffMesh";

export const SOLID_BASE_Y = 16;
const GLYPH_H = 78;
const MAX_W = 82;
const CURVE_STEPS = 12;

/** Contours of the letter and its half width (after the squeeze that keeps wide letters within MAX_W). */
export const outlineOf = (font: Font, upper: string, metrics: FontMetrics): { contours: Contours; hw: number } => {
  const size = GLYPH_H / metrics.cap;
  const k = size / font.unitsPerEm;
  const glyph = font.charToGlyph(upper);
  const w = (metrics.letters[upper]?.w ?? 0.65) * size;
  const kx = Math.min(1, MAX_W / w);
  const mid = (glyph.advanceWidth ?? 0) / 2;
  const X = (x: number) => (x - mid) * k * kx;
  const Y = (y: number) => -y * k + SOLID_BASE_Y; // opentype paths are y down
  const contours: Contours = [];
  let cur: Pt[] = [];
  let px = 0;
  let py = 0;
  const close = () => {
    if (cur.length > 2) contours.push(cur);
    cur = [];
  };
  for (const c of glyph.getPath(0, 0, font.unitsPerEm).commands) {
    if (c.type === "M") {
      close();
      cur.push([X(c.x), Y(c.y)]);
    } else if (c.type === "L") cur.push([X(c.x), Y(c.y)]);
    else if (c.type === "Q")
      for (let i = 1; i <= CURVE_STEPS; i++) {
        const t = i / CURVE_STEPS;
        const u = 1 - t;
        cur.push([X(u * u * px + 2 * u * t * c.x1 + t * t * c.x), Y(u * u * py + 2 * u * t * c.y1 + t * t * c.y)]);
      }
    else if (c.type === "C")
      for (let i = 1; i <= CURVE_STEPS; i++) {
        const t = i / CURVE_STEPS;
        const u = 1 - t;
        cur.push([
          X(u * u * u * px + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x),
          Y(u * u * u * py + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y),
        ]);
      }
    else {
      close();
      continue;
    }
    px = c.x;
    py = c.y;
  }
  close();
  // drop a closing point that repeats the first one
  for (const p of contours) {
    const [a, b] = [p[0], p[p.length - 1]];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) p.pop();
  }
  return { contours, hw: (w * kx) / 2 };
};
