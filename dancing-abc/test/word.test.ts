import { describe, expect, it } from "vitest";
import { highlightIndex, wordFontSize } from "../src/engine/word";

describe("word helpers", () => {
  it("highlightIndex", () => {
    expect(highlightIndex("apple", "A")).toBe(0);
    expect(highlightIndex("fox", "X")).toBe(2);
    expect(highlightIndex("box", "X", 2)).toBe(2);
    expect(highlightIndex("xylophone", "X", -1)).toBe(-1);
    expect(highlightIndex("ship", "Q")).toBe(-1);
  });
  it("wordFontSize", () => {
    expect(wordFontSize("cat")).toBe(150);
    expect(wordFontSize("kangaroo")).toBe(126);
    expect(wordFontSize("watermelon") * 10 * 0.56).toBeLessThanOrEqual(640);
  });
});
