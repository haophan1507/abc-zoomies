// Finds where a GlyphCharacter's face, arms and legs go on a letter, from a rendered mask of it.
// Units are the 100-unit character space of glyphAnchors.ts (feet at y=100, baseline y=84).
import type { Anchors } from "./glyphAnchors";

const GLYPH_TOP = 6;
const BASELINE = 84;

/** Ink grid: cell (i, j) covers character point x = ox + i/px, y = oy + j/px. */
export type Mask = { w: number; h: number; px: number; ox: number; oy: number; ink: Uint8Array };

/** Smallest face scale allowed: toddlers need big eyes. */
export const FACE_MIN = 0.7;
/** Half width / half height of the face (eyes + mouth) at scale 1, around a center 5 below the eye line. */
const FACE_RX = 15;
const FACE_RY = 11;
/** Share of the face footprint that must lie on the letter. */
export const FACE_COVER = 0.75;

const ARM_Y = 48;
const ARM_INSET = 1.5;
const HIP_Y = BASELINE - 2;
const FLOOR_BAND = BASELINE - 8;

const r2 = (v: number) => Math.round(v * 2) / 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Ink runs [x0, x1] (character units) on the row nearest y, or across every row from y to yEnd (a column counts if any of them has ink). */
const runs = (m: Mask, y: number, yEnd = y): [number, number][] => {
  const j0 = Math.max(0, Math.floor((y - m.oy) * m.px));
  const j1 = Math.min(m.h - 1, Math.floor((yEnd - m.oy) * m.px));
  if (j0 > j1) return [];
  const colOn = (i: number) => {
    for (let j = j0; j <= j1; j++) if (m.ink[j * m.w + i] === 1) return true;
    return false;
  };
  const out: [number, number][] = [];
  let start = -1;
  for (let i = 0; i <= m.w; i++) {
    const on = i < m.w && colOn(i);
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
  const halfInk = (x1 - x0) / 2 / m.px;

  // face: the biggest scale (1 down to FACE_MIN) at which the face's footprint lies mostly on ink;
  // among the spots that qualify, the best covered, then nearest the ink center, then the highest
  const inkAt = (x: number, y: number) => {
    const i = Math.floor((x - m.ox) * m.px);
    const j = Math.floor((y - m.oy) * m.px);
    return i >= 0 && j >= 0 && i < m.w && j < m.h && m.ink[j * m.w + i] === 1;
  };
  const cover = (x: number, y: number, k: number) => {
    const rx = FACE_RX * k;
    const ry = FACE_RY * k;
    let n = 0;
    let on = 0;
    for (let dy = -ry; dy <= ry; dy += 1)
      for (let dx = -rx; dx <= rx; dx += 1)
        if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) {
          n++;
          if (inkAt(x + dx, y + dy)) on++;
        }
    return on / n;
  };
  /** Both eyes whole on the letter (with room for its outline), and the mouth on it too. Center (x, y) is 5k below the eye line. */
  const eyesOn = (x: number, y: number, k: number) => {
    const ey = y - 5 * k;
    for (const s of [-1, 1]) {
      const ex = x + s * 9.5 * k;
      if (!inkAt(ex, ey - 5.5 * k - 1.5) || !inkAt(ex, ey + 5.5 * k + 1.5) || !inkAt(x + s * (14.1 * k + 1.5), ey) || !inkAt(x + s * (4.9 * k - 1.5), ey)) return false;
    }
    return inkAt(x, ey + 9 * k);
  };
  const place = (k: number, strict: boolean) => {
    let best = { x: cx, y: (GLYPH_TOP + BASELINE) / 2, c: -1, score: -Infinity, ok: false };
    const ry = FACE_RY * k;
    for (let y = GLYPH_TOP + ry; y <= BASELINE - ry; y += 1)
      for (let x = cx - 40; x <= cx + 40; x += 1) {
        const c = cover(x, y, k);
        const ok = c >= FACE_COVER && eyesOn(x, y, k);
        if (strict && !ok) continue;
        const score = Math.min(c, FACE_COVER + 0.1) - 0.004 * Math.abs(x - cx) - 0.0005 * y;
        if (score > best.score) best = { x, y, c, score, ok };
      }
    return best;
  };
  let k = 1;
  let spot = place(k, true);
  while (!spot.ok && k > FACE_MIN + 1e-9) {
    k = Math.max(FACE_MIN, k - 0.05);
    spot = place(k, true);
  }
  // nowhere fits: the best covered spot at the smallest scale (hand-place these letters)
  if (!spot.ok) spot = place(k, false);
  const faceFits = spot.ok;
  const face: [number, number, number] = [r2(spot.x), r2(spot.y - 5 * k), Math.round(k * 100) / 100];

  // arms: outermost ink on each side at shoulder height, else on the nearest row in 38..60 that has some
  const arm = (side: -1 | 1): [number, number] => {
    // the shoulder must sit well out on its side: a stroke edge only just past the center (the inside of
    // a C's lower bowl) would hide the arm behind the body
    const reach = 0.25 * halfInk;
    for (let dy = 0; dy <= 20; dy += 0.5)
      for (const y of dy === 0 ? [ARM_Y] : [ARM_Y + dy, ARM_Y - dy]) {
        if (y < 38 || y > 68 || (dy > 12 && y < ARM_Y)) continue;
        const rs = runs(m, y);
        if (rs.length === 0) continue;
        const x = side < 0 ? rs[0][0] + ARM_INSET : rs[rs.length - 1][1] - ARM_INSET;
        if (side * (x - cx) < reach) continue;
        return [r2(x), y];
      }
    // nothing on that side of the center (L, J): the outer edge of the stroke at shoulder height
    const row = runs(m, ARM_Y);
    if (row.length > 0) return [r2(side < 0 ? row[0][0] + ARM_INSET : row[row.length - 1][1] - ARM_INSET), ARM_Y];
    return [r2(cx + side * 4), ARM_Y];
  };
  const [lx, ly] = arm(-1);
  const [rx, ry] = arm(1);

  // hips: on the strokes that reach the floor
  // strokes that reach the floor, or stop just above it (bouncy fonts lift a stem a little)
  const floor = runs(m, FLOOR_BAND, HIP_Y);
  let hips: [number, number];
  if (floor.length >= 2) {
    const c = (r: [number, number]) => (r[0] + r[1]) / 2;
    hips = [clamp(c(floor[0]), cx - 21, cx + 21), clamp(c(floor[floor.length - 1]), cx - 21, cx + 21)];
  } else if (floor.length === 1) {
    const [a, b] = floor[0];
    const q = clamp((b - a) / 2 - 2, 3, 13);
    // a wide stroke centers the hips under the whole letter, as far as the stroke allows
    const c = a + q + 2 <= b - q - 2 ? clamp(cx, a + q + 2, b - q - 2) : (a + b) / 2;
    hips = [c - q, c + q];
  } else hips = [cx - 6, cx + 6];

  return { anchors: { face, arms: [lx, ly, rx, ry], hips: [r2(hips[0]), r2(hips[1])] }, faceFits };
};
