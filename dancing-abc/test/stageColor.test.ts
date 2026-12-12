import { describe, expect, test } from "vitest";
import { defaultCues, type Cues } from "../src/engine/timeline";
import { colorKeys } from "../src/engine/stageColor";

const N = "#NEUTRAL";
const stage = Array.from({ length: 26 }, (_, i) => `#L${i}`);
const neutralAt = (c: Cues) => colorKeys(c, stage, N).filter((k) => k.c === N).map((k) => k.at);
/** default cues with everything from letter `from` on shifted by `d` beats */
const shifted = (from: number, d: number): Cues => {
  const c = defaultCues();
  const s0 = c.letters[from].start;
  for (const seg of [...c.groups, ...c.letters, c.finale]) if (seg.start >= s0) seg.start += d;
  return c;
};

describe("stage color keys", () => {
  test("default cues: no extra neutral keys", () => {
    const c = defaultCues();
    expect(neutralAt(c)).toEqual([-99, ...c.groups.map((g) => g.start - 0.6), c.finale.start - 0.6]);
  });
  test("gap 0.3 between letters -> no neutral key", () => {
    const c = shifted(1, 0.3);
    expect(neutralAt(c)).not.toContain(c.letters[0].start + c.letters[0].beats);
    expect(neutralAt(c)).toEqual(neutralAt(defaultCues()).map((a, k) => (k > 1 ? a + 0.3 : a)));
  });
  test("contiguous fractional cues -> no neutral key", () => {
    const c = defaultCues();
    c.letters[0] = { start: 10.1, beats: 3.2 };
    c.letters[1] = { start: 13.3, beats: 4 };
    expect(neutralAt(c).some((a) => Math.abs(a - 13.3) < 1e-3)).toBe(false);
  });
  test("gap 4 -> neutral key at the previous letter's end", () => {
    const c = shifted(1, 4);
    expect(neutralAt(c)).toContain(c.letters[0].start + c.letters[0].beats);
  });
});
