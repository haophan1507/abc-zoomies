import { describe, expect, test } from "vitest";
import { FONT_METRICS } from "../src/engine/characters/fonts";
import { SETS } from "../src/sets/registry";

describe("set puffy", () => {
  const set = SETS.find((s) => s.id === "puffy");

  test("is registered as a solid 3D set on the measured Baloo 2 metrics", () => {
    expect(set).toBeDefined();
    expect(set?.character.kind).toBe("solid");
    if (set?.character.kind !== "solid") return;
    expect(set.character.style.metrics).toBe(FONT_METRICS["baloo2-800"]);
    expect(Object.keys(set.character.style.metrics.letters)).toHaveLength(26);
    expect(set.character.style.fontFile).toBe("fonts/baloo2-800.woff");
  });

  test("has 26 letters with distinct colors", () => {
    expect(set?.letters).toHaveLength(26);
    expect(new Set(set?.letters.map((l) => l.color.toLowerCase())).size).toBe(26);
  });
});
