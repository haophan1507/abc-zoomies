// Finds where a GlyphCharacter's face, arms and legs go on a letter, from a rendered mask of it.
// Units are the 100-unit character space of glyphAnchors.ts (feet at y=100, baseline y=84).
import type { Anchors } from "./glyphAnchors";

const GLYPH_TOP = 6;
const BASELINE = 84;

/** Ink grid: cell (i, j) covers character point x = ox + i/px, y = oy + j/px. */
export type Mask = { w: number; h: number; px: number; ox: number; oy: number; ink: Uint8Array };

/** Smallest face scale allowed: toddlers need big eyes. */
export const FACE_MIN = 0.7;
/** Inscribed radius (character units) that holds a face at scale 1. */
export const FACE_R = 9;

const ARM_Y = 48;
const ARM_INSET = 1.5;
const HIP_Y = BASELINE - 2;

const r2 = (v: number) => Math.round(v * 2) / 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Chamfer distance from every ink cell to the nearest background cell, in cells. */
const distanceMap = (m: Mask): Float32Array => {
  const { w, h, ink } = m;
  const d = new Float32Array(w * h);
  for (let k = 0; k < w * h; k++) d[k] = ink[k] ? 1e9 : 0;
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : d[j * w + i]);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (ink[k]) d[k] = Math.min(d[k], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.414, at(i + 1, j - 1) + 1.414);
    }
  for (let j = h - 1; j >= 0; j--)
    for (let i = w - 1; i >= 0; i--) {
      const k = j * w + i;
      if (ink[k]) d[k] = Math.min(d[k], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.414, at(i - 1, j + 1) + 1.414);
    }
  return d;
};

/** Ink runs [x0, x1] (character units) on the row nearest y. */
const runs = (m: Mask, y: number): [number, number][] => {
  const j = Math.floor((y - m.oy) * m.px);
  if (j < 0 || j >= m.h) return [];
  const out: [number, number][] = [];
  let start = -1;
  for (let i = 0; i <= m.w; i++) {
    const on = i < m.w && m.ink[j * m.w + i] === 1;
    if (on && start < 0) start = i;
    if (!on && start >= 0) {
      out.push([m.ox + start / m.px, m.ox + i / m.px]);
      start = -1;
    }
  }
  return out;
};

export const measureAnchors = (m: Mask): { anchors: Anchors; faceFits: boolean } => {
  // horizontal center of the ink
  let x0 = Infinity;
  let x1 = -Infinity;
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++)
      if (m.ink[j * m.w + i]) {
        x0 = Math.min(x0, i);
        x1 = Math.max(x1, i + 1);
      }
  const cx = m.ox + (x0 + x1) / 2 / m.px;

  // face: largest inscribed circle in the body band; among near-largest, the highest
  const d = distanceMap(m);
  const jTop = Math.ceil((GLYPH_TOP + 8 - m.oy) * m.px);
  const jBot = Math.floor((BASELINE - 10 - m.oy) * m.px);
  let rMax = 0;
  for (let j = Math.max(0, jTop); j <= Math.min(m.h - 1, jBot); j++) for (let i = 0; i < m.w; i++) rMax = Math.max(rMax, d[j * m.w + i]);
  let best: [number, number] = [cx, (GLYPH_TOP + BASELINE) / 2];
  let bestR = 0;
  search: for (let j = Math.max(0, jTop); j <= Math.min(m.h - 1, jBot); j++)
    for (let i = 0; i < m.w; i++) {
      const r = d[j * m.w + i];
      if (r > 0 && r >= 0.9 * rMax) {
        // highest row wins; on that row take the widest spot (ties -> nearest the ink center)
        let bi = i;
        for (let k = i; k < m.w; k++) {
          const rk = d[j * m.w + k];
          const x = (k + 0.5) / m.px + m.ox;
          const bx = (bi + 0.5) / m.px + m.ox;
          if (rk > d[j * m.w + bi] || (rk === d[j * m.w + bi] && Math.abs(x - cx) < Math.abs(bx - cx))) bi = k;
        }
        best = [m.ox + (bi + 0.5) / m.px, m.oy + (j + 0.5) / m.px];
        bestR = d[j * m.w + bi] / m.px;
        break search;
      }
    }
  const raw = Math.min(1, bestR / FACE_R);
  const faceFits = raw >= FACE_MIN;
  const k = Math.max(raw, FACE_MIN);
  const face: [number, number, number] = [r2(best[0]), r2(best[1] - 5 * k), r2(k * 100) / 100];

  // arms: outermost ink on each side at shoulder height, else on the nearest row in 38..60 that has some
  const arm = (side: -1 | 1): [number, number] => {
    for (let dy = 0; dy <= 12; dy += 0.5)
      for (const y of dy === 0 ? [ARM_Y] : [ARM_Y + dy, ARM_Y - dy]) {
        if (y < 38 || y > 60) continue;
        const rs = runs(m, y).filter(([a, b]) => (side < 0 ? a < cx : b > cx));
        if (rs.length === 0) continue;
        const x = side < 0 ? rs[0][0] + ARM_INSET : rs[rs.length - 1][1] - ARM_INSET;
        return [r2(x), y];
      }
    return [r2(cx + side * 4), ARM_Y];
  };
  const [lx, ly] = arm(-1);
  const [rx, ry] = arm(1);

  // hips: on the strokes that reach the floor
  const floor = runs(m, HIP_Y);
  let hips: [number, number];
  if (floor.length >= 2) {
    const c = (r: [number, number]) => (r[0] + r[1]) / 2;
    hips = [clamp(c(floor[0]), cx - 21, cx + 21), clamp(c(floor[floor.length - 1]), cx - 21, cx + 21)];
  } else if (floor.length === 1) {
    const [a, b] = floor[0];
    const q = clamp((b - a) / 2 - 2, 3, 13);
    hips = [(a + b) / 2 - q, (a + b) / 2 + q];
  } else hips = [cx - 6, cx + 6];

  return { anchors: { face, arms: [lx, ly, rx, ry], hips: [r2(hips[0]), r2(hips[1])] }, faceFits };
};
