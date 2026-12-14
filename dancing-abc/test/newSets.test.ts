import { describe, expect, test } from "vitest";
import { FONT_METRICS } from "../src/engine/characters/fonts";
import { SETS } from "../src/sets/registry";

const NEW: [string, string, string][] = [
  ["sticker", "titan-one", "sticker"],
  ["cloud", "dynapuff", "soft"],
  ["comic", "luckiest-guy", "comic"],
  ["chalk", "grandstander", "chalk"],
];

describe.each(NEW)("set %s", (id, fontId, body) => {
  const set = () => {
    const s = SETS.find((x) => x.id === id);
    if (!s) throw new Error(`set ${id} not registered`);
    return s;
  };

  test("draws its letters with the measured metrics of its font", () => {
    const { character } = set();
    expect(character.kind).toBe("glyph");
    if (character.kind !== "glyph") return;
    expect(character.style.body).toBe(body);
    expect(character.style.metrics).toEqual(FONT_METRICS[fontId]);
    expect(character.style.font).toBe(FONT_METRICS[fontId].family);
    expect(character.style.weight).toBe(FONT_METRICS[fontId].weight);
  });

  test("has 26 letters with distinct colors", () => {
    const { letters } = set();
    expect(letters).toHaveLength(26);
    expect(new Set(letters.map((l) => l.color.toLowerCase())).size).toBe(26);
  });
});

describe("sets carry no fields of the removed hand-cue engine", () => {
  test.each(SETS.map((s) => [s.id, s] as const))("%s", (_id, set) => {
    for (const key of ["cues", "groups", "music"]) expect(set).not.toHaveProperty(key);
  });
});
