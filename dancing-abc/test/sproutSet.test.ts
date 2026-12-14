import { describe, expect, test } from "vitest";
import { POSES } from "../src/engine/poses";
import { SETS } from "../src/sets/registry";
import { LETTERS, poseOf } from "../src/sets/sprout/data";

describe("set sprout", () => {
  const set = () => {
    const s = SETS.find((x) => x.id === "sprout");
    if (!s) throw new Error("set sprout not registered");
    return s;
  };

  test("keeps the Sprout words and colors", () => {
    const { letters } = set();
    expect(letters).toHaveLength(26);
    expect(letters.map((l) => l.word)).toEqual(LETTERS.map((l) => l.word.toLowerCase()));
    expect(letters.map((l) => l.color)).toEqual(LETTERS.map((l) => l.color));
    for (const l of letters) expect(l.action.length).toBeGreaterThan(0);
  });

  test("uses the Sprout pose images for every engine pose", () => {
    const { character } = set();
    expect(character.kind).toBe("sprite");
    if (character.kind !== "sprite") return;
    for (const { upper } of LETTERS) {
      for (const pose of POSES) expect(character.meta[upper][pose].file).toMatch(/^letters\/actions\//);
      expect(character.meta[upper].stand).toEqual(poseOf(upper, "stand"));
      expect(character.meta[upper].lean).toEqual(poseOf(upper, "blink"));
      expect(character.meta[upper].action).toEqual(poseOf(upper, "wink"));
    }
  });
});
