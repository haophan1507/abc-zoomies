import { describe, expect, test } from "vitest";
import type { SongLine, SongMap } from "../src/formats/song/types";
import { renderGate, wordMismatches } from "../src/formats/song/import/check";

const L = (start: number, letter: string, word = "w"): SongLine => ({ kind: "letter", start, letter, word, text: `${letter} is for ${word}` });
const G = (start: number): SongLine => ({ kind: "group", start, text: "dance" });
const mk = (lines: SongLine[], endSec: number): SongMap => ({ audio: "a.mp3", bpm: 120, firstBeatSec: 0, endSec, lines });

describe("render checks", () => {
  test("full render is blocked while a letter is missing; draft and --allow-missing pass", () => {
    const m = mk([L(0, "A"), G(4)], 12);
    expect(renderGate(m, false, false).ok).toBe(false);
    expect(renderGate(m, false, false).messages.join()).toMatch(/B/);
    expect(renderGate(m, true, false).ok).toBe(true);
    expect(renderGate(m, false, true).ok).toBe(true);
  });
  test("errors block even a draft", () => expect(renderGate(mk([L(0, "A"), L(0.5, "B")], 4), true, true).ok).toBe(false));
  test("guessed lines are mentioned but do not block", () => {
    const all = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((c, k) => (k === 3 ? ({ ...L(k * 2, c), status: "guess" } as SongLine) : L(k * 2, c)));
    const g = renderGate(mk(all, 60), false, false);
    expect(g.ok).toBe(true);
    expect(g.messages.join()).toMatch(/1 câu máy đoán/);
  });
  test("wordMismatches lists letters whose song word differs from the set's", () => {
    const words = Array.from({ length: 26 }, () => "x");
    words[0] = "apple";
    words[3] = "dog";
    expect(wordMismatches(mk([L(0, "A", "apple"), L(4, "D", "dig"), L(8, "D", "dig"), G(12)], 20), words)).toEqual([expect.stringMatching(/^D: .*dig.*dog/)]);
  });
});
