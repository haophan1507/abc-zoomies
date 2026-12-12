import { describe, expect, test } from "vitest";
import { anchorsFor } from "../src/engine/characters/glyphAnchors";
import { lerpRig, rigFor } from "../src/engine/characters/glyphPoses";
import { PIXEL_FONT } from "../src/engine/characters/pixelFont";
import { POSES } from "../src/engine/poses";
import type { GlyphStyle } from "../src/engine/types";

describe("glyph poses", () => {
  test("every pose has its own rig", () => {
    const keys = POSES.map((p) => JSON.stringify(rigFor(p)));
    expect(new Set(keys).size).toBe(POSES.length);
  });

  test("wave raises the right arm high", () => {
    expect(rigFor("wave").armR).toBeLessThanOrEqual(-100);
  });

  test("jump closes the eyes and tucks both legs", () => {
    const j = rigFor("jump");
    const s = rigFor("stand");
    expect(j.eyesClosed).toBe(true);
    expect(Math.abs(j.legL)).toBeGreaterThan(Math.abs(s.legL));
    expect(Math.abs(j.legR)).toBeGreaterThan(Math.abs(s.legR));
  });

  test("lean tilts the body", () => {
    expect(rigFor("lean").tilt).not.toBe(0);
  });

  test("lerpRig blends angles and switches flags at the midpoint", () => {
    const a = rigFor("stand");
    const b = rigFor("wave");
    expect(lerpRig(a, b, 0)).toEqual(a);
    expect(lerpRig(a, b, 1)).toEqual(b);
    expect(lerpRig(a, b, 0.5).armR).toBeCloseTo((a.armR + b.armR) / 2);
  });
});

describe("pixel font", () => {
  test("has a 7x9 bitmap for every letter A-Z", () => {
    for (let i = 0; i < 26; i++) {
      const rows = PIXEL_FONT[String.fromCharCode(65 + i)];
      expect(rows).toHaveLength(9);
      for (const r of rows) expect(r).toMatch(/^[#.]{7}$/);
    }
  });
});

describe("glyph anchors", () => {
  test("every letter has face, shoulders and hips inside the glyph box, for text and pixel bodies", () => {
    for (const body of ["flat", "pixel"] as const) {
      const style = { body } as GlyphStyle;
      for (let i = 0; i < 26; i++) {
        const a = anchorsFor(String.fromCharCode(65 + i), style, 0);
        const [lx, ly, rx, ry] = a.arms;
        expect(Math.abs(lx)).toBeLessThanOrEqual(42);
        expect(Math.abs(rx)).toBeLessThanOrEqual(42);
        expect(lx).toBeLessThan(rx);
        for (const y of [ly, ry]) expect(y).toBeGreaterThanOrEqual(30);
        expect(a.hips[0]).toBeLessThan(a.hips[1]);
        expect(a.face[2]).toBeGreaterThanOrEqual(0.7);
      }
    }
  });
});
