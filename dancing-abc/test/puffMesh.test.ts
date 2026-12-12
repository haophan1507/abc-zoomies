import { describe, expect, test } from "vitest";
import { buildPuffMesh, heightAt, puffHeight, windingAt, type Contours, type Pt } from "../src/engine/solid/puffMesh";

const rect = (x0: number, y0: number, x1: number, y1: number, ccw = true): Pt[] =>
  ccw
    ? [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ]
    : [
        [x0, y0],
        [x0, y1],
        [x1, y1],
        [x1, y0],
      ];

const square: Contours = [rect(0, 0, 40, 40)];
const ring: Contours = [rect(0, 0, 40, 40), rect(15, 15, 25, 25, false)];
const overlap: Contours = [rect(0, 0, 30, 20), rect(20, 0, 50, 20)];
const O = { cell: 1, R: 10, T: 8 };

describe("puffy letter mesh", () => {
  test("winding: inside, outside, hole, overlapping contours", () => {
    expect(windingAt(square, 20, 20)).not.toBe(0);
    expect(windingAt(square, 50, 20)).toBe(0);
    expect(windingAt(ring, 20, 20)).toBe(0);
    expect(windingAt(overlap, 25, 10)).not.toBe(0);
  });

  test("thickness profile: zero at the rim, full from R inward, rising in between", () => {
    expect(puffHeight(0, 10, 8)).toBe(0);
    expect(puffHeight(-3, 10, 8)).toBe(0);
    expect(puffHeight(10, 10, 8)).toBe(8);
    expect(puffHeight(30, 10, 8)).toBe(8);
    for (let d = 1; d <= 10; d++) expect(puffHeight(d, 10, 8)).toBeGreaterThan(puffHeight(d - 1, 10, 8));
  });

  test("the mesh is watertight, symmetric front/back and stays inside the outline", () => {
    const m = buildPuffMesh(square, O);
    const uses = new Map<string, number>();
    for (let t = 0; t < m.indices.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = m.indices[t + k];
        const b = m.indices[t + ((k + 1) % 3)];
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    expect(uses.size).toBeGreaterThan(1000);
    expect([...uses.values()].every((n) => n === 2)).toBe(true);
    let zMin = 0;
    let zMax = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      expect(m.positions[i]).toBeGreaterThanOrEqual(-0.01);
      expect(m.positions[i]).toBeLessThanOrEqual(40.01);
      expect(m.positions[i + 1]).toBeGreaterThanOrEqual(-0.01);
      expect(m.positions[i + 1]).toBeLessThanOrEqual(40.01);
      zMin = Math.min(zMin, m.positions[i + 2]);
      zMax = Math.max(zMax, m.positions[i + 2]);
    }
    expect(Math.abs(zMax - 8)).toBeLessThan(0.2);
    expect(Math.abs(zMin + 8)).toBeLessThan(0.2);
  });

  test("a hole in the letter stays open", () => {
    const m = buildPuffMesh(ring, O);
    for (let i = 0; i < m.positions.length; i += 3) {
      const [x, y, z] = [m.positions[i], m.positions[i + 1], m.positions[i + 2]];
      if (x > 17 && x < 23 && y > 17 && y < 23) expect(Math.abs(z)).toBeLessThanOrEqual(0.5);
    }
    expect(heightAt(m, O, 20, 20)).toBe(0);
    expect(heightAt(m, O, 7, 20)).toBeGreaterThan(5);
  });

  test("overlapping contours make one solid: no groove along the inner outlines", () => {
    const m = buildPuffMesh(overlap, O);
    expect(heightAt(m, O, 25, 10)).toBeGreaterThan(7.5);
    expect(heightAt(m, O, 20, 10)).toBeGreaterThan(7.5);
    expect(heightAt(m, O, 30, 10)).toBeGreaterThan(7.5);
  });

  test("outside the grid the height is zero", () => {
    const m = buildPuffMesh(square, O);
    expect(heightAt(m, O, -500, 3)).toBe(0);
  });
});
