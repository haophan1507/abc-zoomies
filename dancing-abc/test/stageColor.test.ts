import { describe, expect, test } from "vitest";
import { shotColorKeys } from "../src/formats/song/stageColor";
import { colorAt } from "../src/kit/stageColor";
import { CHOREOS } from "../src/formats/song/choreo";
import { planShots } from "../src/formats/song/plan";

const N = "#NEUTRAL";
const stage = Array.from({ length: 26 }, (_, i) => `#L${i}`);
describe("stage color keys", () => {
  test("shotColorKeys: letter color during a letter shot, neutral elsewhere", () => {
    const shots = planShots(
      { audio: "a", bpm: 120, firstBeatSec: 0, endSec: 16, lines: [{ kind: "group", start: 0, text: "x" }, { kind: "letter", start: 4, letter: "A", text: "A" }, { kind: "group", start: 8, text: "x" }] },
      CHOREOS.classic,
    );
    const keys = shotColorKeys(shots, stage, N);
    expect(keys.map((k) => [k.at, k.c])).toEqual([[-99, N], [-0.6, N], [7.4, stage[0]], [15.4, N]]);
    expect(colorAt(keys, -50)).toBe(N);
  });
});
