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
});
