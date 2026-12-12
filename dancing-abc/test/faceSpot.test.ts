import { describe, expect, test } from "vitest";
import { EYE_X, faceSpot, MOUTH_Y } from "../src/engine/solid/faceSpot";
import { buildPuffMesh, distAt, type Contours, type Pt } from "../src/engine/solid/puffMesh";

const O = { cell: 1, R: 10, T: 8 };
const poly = (...p: Pt[]): Contours => [p];
const onLetter = (c: Contours) => {
  const m = buildPuffMesh(c, O);
  const [x, y, k] = faceSpot(m);
  return { x, y, k, eyeL: distAt(m, x - EYE_X * k, y), eyeR: distAt(m, x + EYE_X * k, y), mouth: distAt(m, x, y + MOUTH_Y * k) };
};

describe("where the face goes on a solid letter", () => {
  test("a big block takes a full-size face, centred", () => {
    const f = onLetter(poly([0, 0], [60, 0], [60, 60], [0, 60]));
    expect(f.k).toBe(1);
    expect(Math.abs(f.x - 30)).toBeLessThanOrEqual(1.5);
    expect(Math.min(f.eyeL, f.eyeR)).toBeGreaterThanOrEqual(3.49);
  });

  test("an L keeps both eyes and the mouth on the letter (on the foot, not hanging off the corner)", () => {
    // stem 20 wide, foot 20 tall and 55 long
    const f = onLetter(poly([0, 0], [55, 0], [55, 20], [20, 20], [20, 78], [0, 78]));
    expect(f.eyeL).toBeGreaterThan(2.4);
    expect(f.eyeR).toBeGreaterThan(2.4);
    expect(f.mouth).toBeGreaterThan(1.7);
    expect(f.y).toBeLessThan(20);
  });

  test("a P-like shape never puts an eye over the hole", () => {
    const c: Contours = [
      [[0, 0], [20, 0], [20, 30], [55, 30], [55, 78], [0, 78]],
      [[20, 46], [20, 62], [38, 62], [38, 46]],
    ];
    const f = onLetter(c);
    expect(f.eyeL).toBeGreaterThan(2.4);
    expect(f.eyeR).toBeGreaterThan(2.4);
    expect(f.mouth).toBeGreaterThan(1.7);
  });

  test("a stem too narrow for any face gets the smallest one, centred on it", () => {
    const f = onLetter(poly([0, 0], [16, 0], [16, 78], [0, 78]));
    expect(f.k).toBe(0.7);
    expect(Math.abs(f.x - 8)).toBeLessThanOrEqual(1);
    expect(Math.abs(f.eyeL - f.eyeR)).toBeLessThanOrEqual(1.1);
  });
});
