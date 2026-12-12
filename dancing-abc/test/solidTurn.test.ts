import { describe, expect, test } from "vitest";
import type { Look } from "../src/engine/poses";
import { turnFor } from "../src/engine/solid/turn";

const spin = (since?: number): Look => ({ pose: "spin", prev: "stand", fade: 1, since });

describe("turn of a solid character", () => {
  test("spin is one full turn over 1.5 beats, then faces front", () => {
    expect(turnFor(spin(0), 0, 0)).toBe(0);
    expect(turnFor(spin(0.75), 0, 0)).toBeCloseTo(Math.PI, 2);
    for (const s of [1.5, 3]) {
      expect(Math.cos(turnFor(spin(s), 7.3, 1))).toBeCloseTo(1, 5);
      expect(Math.sin(turnFor(spin(s), 7.3, 1))).toBeCloseTo(0, 5);
    }
  });
  test("the action pose turns too (the scenes never schedule spin)", () => {
    expect(turnFor({ pose: "action", prev: "wave", fade: 1, since: 0.75 }, 0, 0)).toBeCloseTo(Math.PI, 2);
  });
  test("a turn cut short by the next pose is finished, not snapped to the front", () => {
    // action held for 1 beat: about 267 degrees done when the wave begins
    const cut = (since: number) => turnFor({ pose: "wave", prev: "action", fade: 1, since, prevLen: 1 }, 0, 0);
    const atCut = turnFor({ pose: "action", prev: "wave", fade: 1, since: 1, prevLen: 1 }, 0, 0);
    expect(cut(0)).toBeCloseTo(atCut, 5);
    expect(cut(0.3)).toBeGreaterThan(atCut);
    expect(cut(0.3)).toBeLessThan(2 * Math.PI);
    expect(Math.cos(cut(2))).toBeCloseTo(1, 5);
    // a turn that had time to finish adds nothing afterwards
    expect(turnFor({ pose: "wave", prev: "action", fade: 1, since: 0.2, prevLen: 2 }, 0, 0)).toBeCloseTo(2 * Math.PI, 5);
  });
  test("other poses and stills only sway a little", () => {
    for (const t of [0, 0.4, 1.1, 2.2, 9.9]) {
      expect(Math.abs(turnFor({ pose: "stand", prev: "wave", fade: 1, since: 2 }, t, 0.7))).toBeLessThanOrEqual(0.2);
      expect(Math.abs(turnFor(spin(undefined), t, 0.7))).toBeLessThanOrEqual(0.2);
    }
  });
  test("the sway comes back smoothly after a spin", () => {
    const a = turnFor({ pose: "stand", prev: "spin", fade: 0, since: 0, prevLen: 4 }, 0.6, 0);
    expect(Math.cos(a)).toBeCloseTo(1, 5);
    expect(Math.sin(a)).toBeCloseTo(0, 5);
  });
});
