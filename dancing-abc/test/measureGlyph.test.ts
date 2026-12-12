import { describe, expect, test } from "vitest";
import { FACE_MIN, measureAnchors, type Mask } from "../src/engine/characters/measureGlyph";

const PX = 4;
const blank = (): Mask => ({ w: 120 * PX, h: 100 * PX, px: PX, ox: -60, oy: 0, ink: new Uint8Array(120 * PX * 100 * PX) });
const paint = (m: Mask, inside: (x: number, y: number) => boolean): Mask => {
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++) if (inside(m.ox + (i + 0.5) / m.px, m.oy + (j + 0.5) / m.px)) m.ink[j * m.w + i] = 1;
  return m;
};
const inRect = (x0: number, y0: number, x1: number, y1: number) => (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const inRing = (cx: number, cy: number, rx: number, ry: number, t: number) => (x: number, y: number) => {
  const o = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  const i = ((x - cx) / (rx - t)) ** 2 + ((y - cy) / (ry - t)) ** 2;
  return o <= 1 && i > 1;
};
const isInk = (m: Mask, x: number, y: number) => {
  const i = Math.floor((x - m.ox) * m.px);
  const j = Math.floor((y - m.oy) * m.px);
  return m.ink[j * m.w + i] === 1;
};
const scaleOk = (s: number) => {
  expect(s).toBeGreaterThanOrEqual(FACE_MIN);
  expect(s).toBeLessThanOrEqual(1);
};

describe("measureAnchors", () => {
  test("I: a bar gets arms on its sides, hips inside, no room for a face", () => {
    const { anchors, faceFits } = measureAnchors(paint(blank(), inRect(-6, 6, 6, 84)));
    expect(anchors.arms[0]).toBeGreaterThanOrEqual(-7);
    expect(anchors.arms[0]).toBeLessThanOrEqual(-4);
    expect(anchors.arms[2]).toBeGreaterThanOrEqual(4);
    expect(anchors.arms[2]).toBeLessThanOrEqual(7);
    expect(anchors.arms[1]).toBe(48);
    expect(anchors.arms[3]).toBe(48);
    expect(anchors.hips[0]).toBe(-anchors.hips[1]);
    expect(anchors.hips[1]).toBeGreaterThanOrEqual(3);
    expect(anchors.hips[1]).toBeLessThanOrEqual(6);
    expect(Math.abs(anchors.face[0])).toBeLessThanOrEqual(1);
    expect(faceFits).toBe(false);
    scaleOk(anchors.face[2]);
  });

  test("O: a thick ring holds the face on its stroke, arms on the outer edges", () => {
    const m = paint(blank(), inRing(0, 45, 35, 39, 16));
    const { anchors, faceFits } = measureAnchors(m);
    expect(faceFits).toBe(true);
    const [fx, fy, k] = anchors.face;
    expect(isInk(m, fx, fy + 5 * k)).toBe(true);
    expect(Math.abs(anchors.arms[0])).toBeGreaterThanOrEqual(32);
    expect(Math.abs(anchors.arms[0])).toBeLessThanOrEqual(36);
    expect(Math.abs(anchors.arms[2])).toBeGreaterThanOrEqual(32);
    expect(Math.abs(anchors.arms[2])).toBeLessThanOrEqual(36);
    scaleOk(k);
  });

  test("F: one stem on the floor keeps both hips inside it", () => {
    const m = paint(blank(), (x, y) => inRect(-20, 6, -8, 84)(x, y) || inRect(-20, 6, 22, 18)(x, y) || inRect(-20, 38, 14, 50)(x, y));
    const { anchors } = measureAnchors(m);
    for (const h of anchors.hips) {
      expect(h).toBeGreaterThanOrEqual(-20);
      expect(h).toBeLessThanOrEqual(-8);
    }
  });

  test("C: no stroke on the right at y=48 puts the right arm on the nearest stroke", () => {
    const m = paint(blank(), (x, y) => inRing(0, 45, 32, 39, 14)(x, y) && !(x > 5 && y > 36 && y < 57));
    const { anchors } = measureAnchors(m);
    expect(anchors.arms[3]).toBeGreaterThanOrEqual(38);
    expect(anchors.arms[3]).toBeLessThanOrEqual(60);
    expect(isInk(m, anchors.arms[2], anchors.arms[3])).toBe(true);
  });

  test("an off-center glyph moves every anchor with it", () => {
    const a = measureAnchors(paint(blank(), inRing(0, 45, 35, 39, 16))).anchors;
    const b = measureAnchors(paint(blank(), inRing(10, 45, 35, 39, 16))).anchors;
    expect(Math.abs(b.face[0] - a.face[0] - 10)).toBeLessThanOrEqual(2);
    expect(Math.abs(b.arms[0] - a.arms[0] - 10)).toBeLessThanOrEqual(2);
    expect(Math.abs(b.arms[2] - a.arms[2] - 10)).toBeLessThanOrEqual(2);
    expect(Math.abs(b.hips[0] - a.hips[0] - 10)).toBeLessThanOrEqual(2);
    expect(Math.abs(b.hips[1] - a.hips[1] - 10)).toBeLessThanOrEqual(2);
  });

  test("a wide floor stroke that is off-center keeps the hips around the ink center", () => {
    // stem from -30, bottom bar ends early on the right (rounded corner): floor run -30..18, ink -30..30
    const m = paint(blank(), (x, y) => inRect(-30, 6, -18, 84)(x, y) || inRect(-30, 6, 30, 20)(x, y) || inRect(-30, 72, 18, 84)(x, y) || inRect(18, 20, 30, 70)(x, y));
    const { anchors } = measureAnchors(m);
    expect(anchors.hips).toEqual([-13, 13]);
  });

  test("A: the whole of both eyes sits on the letter, clear of a flat apex", () => {
    // Fredoka-like A: flat top 20 wide, a counter, legs split below the crossbar
    const half = (y: number) => 10 + ((y - 6) / 78) * 28;
    const m = paint(
      blank(),
      (x, y) => y >= 6 && y <= 84 && Math.abs(x) <= half(y) && !(y >= 30 && y <= 46 && Math.abs(x) <= ((y - 30) / 16) * 7) && !(y > 60 && Math.abs(x) <= ((y - 60) / 24) * 14),
    );
    const [fx, fy, k] = measureAnchors(m).anchors.face;
    for (const s of [-1, 1]) {
      expect(isInk(m, fx + s * 9.5 * k, fy - 5.5 * k - 1.5)).toBe(true); // top of the eye, with room for the outline
      expect(isInk(m, fx + s * (14.1 * k + 1.5), fy)).toBe(true); // outer edge of the eye
    }
    expect(isInk(m, fx, fy + 9 * k)).toBe(true);
  });

  test("L: with no stroke right of center near the shoulders, the right arm holds the stem", () => {
    const m = paint(blank(), (x, y) => inRect(-26, 6, -10, 84)(x, y) || inRect(-26, 70, 26, 84)(x, y));
    const { anchors } = measureAnchors(m);
    expect(isInk(m, anchors.arms[2] - 0.3, anchors.arms[3])).toBe(true);
    expect(anchors.arms[2]).toBeGreaterThan(anchors.arms[0]);
  });

  test("bouncy M: a stem that stops just above the floor still gets a leg", () => {
    // left stem ends at y=78, right stem reaches the baseline
    const m = paint(blank(), (x, y) => inRect(-34, 6, -20, 78)(x, y) || inRect(20, 6, 34, 84)(x, y) || inRect(-34, 6, 34, 22)(x, y));
    const { anchors } = measureAnchors(m);
    expect(anchors.hips[0]).toBeGreaterThanOrEqual(-34);
    expect(anchors.hips[0]).toBeLessThanOrEqual(-20);
    expect(anchors.hips[1]).toBeGreaterThanOrEqual(20);
    expect(anchors.hips[1]).toBeLessThanOrEqual(34);
  });

  test("C whose lower bowl only just crosses the center: the right arm goes on the outer terminal", () => {
    // stem, top bar, a lower bowl ending at x=1, and a terminal on the right from y=62
    const m = paint(blank(), (x, y) => inRect(-30, 6, -14, 84)(x, y) || inRect(-30, 6, 28, 20)(x, y) || inRect(-30, 56, 1, 84)(x, y) || inRect(10, 62, 28, 84)(x, y));
    const { anchors } = measureAnchors(m);
    expect(anchors.arms[2]).toBeGreaterThan(10);
    expect(isInk(m, anchors.arms[2], anchors.arms[3])).toBe(true);
  });
});
