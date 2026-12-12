import { describe, expect, test } from "vitest";
import { anchorsFor, type Anchors } from "../src/engine/characters/glyphAnchors";
import { glyphBox } from "../src/engine/characters/glyphBodies";
import type { GlyphStyle } from "../src/engine/types";

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const base: GlyphStyle = {
  font: "Fredoka",
  weight: 700,
  body: "jelly",
  outline: "#333333",
  outlineW: 0.03,
  face: { eye: "dot", blush: null, mouth: "smile" },
  limbs: { color: "#333333", shoe: "#ff0000", width: 0.03 },
};

describe("glyph layout without font metrics (existing sets)", () => {
  test.each([
    ["text", base],
    ["pixel", { ...base, body: "pixel" } as GlyphStyle],
  ])("%s bodies keep their boxes and anchors", (_, style) => {
    const out = LETTERS.map((u) => {
      const box = glyphBox(u, style);
      return [u, box, anchorsFor(u, style, box.hw)];
    });
    expect(out).toMatchSnapshot();
  });
});

describe("glyph layout with font metrics", () => {
  const X: Anchors = { face: [3, 30, 0.8], arms: [-40, 48, 40, 50], hips: [-15, 15] };

  test("a wide letter is squeezed to fit and uses its measured anchors", async () => {
    const { withOverrides } = await import("../src/engine/characters/fontMetrics");
    const metrics = { family: "Wide", weight: 400, cap: 0.7, letters: { M: { w: 1.2, anchors: X } } };
    const style: GlyphStyle = { ...base, metrics: withOverrides(metrics, {}) };
    const box = glyphBox("M", style);
    expect(box.kx).toBeLessThan(1);
    expect(box.hw).toBeLessThanOrEqual(41);
    expect(anchorsFor("M", style, box.hw)).toEqual(X);
  });

  test("a letter missing from the metrics falls back to the guess", () => {
    const style: GlyphStyle = { ...base, metrics: { family: "Wide", weight: 400, cap: 0.7, letters: {} } };
    expect(anchorsFor("?", style, 20).face).toEqual([0, 34, 1]);
  });

  test("overrides replace only the fields given", async () => {
    const { withOverrides } = await import("../src/engine/characters/fontMetrics");
    const m = withOverrides({ family: "F", weight: 400, cap: 0.7, letters: { M: { w: 1, anchors: X } } }, { M: { face: [0, 20, 1] } });
    expect(m.letters.M.anchors).toEqual({ ...X, face: [0, 20, 1] });
    expect(m.letters.M.w).toBe(1);
  });
});
