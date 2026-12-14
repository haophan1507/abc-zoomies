import { describe, expect, test } from "vitest";
import { beatOf, validateSong } from "../src/formats/song/plan";
import type { SongMap } from "../src/formats/song/types";
import { PAIRINGS } from "../src/formats/song/songs/registry";
import { loopMap } from "../src/formats/song/import/loop";

const base: SongMap = {
  audio: "a.mp3",
  bpm: 60,
  firstBeatSec: 0,
  endSec: 40,
  places: [{ at: 0, place: "park" }, { at: 30, place: "party" }],
  lines: [
    { kind: "group", start: 4, text: "c" },
    { kind: "letter", letter: "A", start: 12, text: "", cues: { pose: 14 } },
    { kind: "group", start: 30, text: "end" },
  ],
};
const cut = { cutSec: 28, resumeSec: 3, padSec: 1, second: { time: "night" as const, card: "One more time!" } }; // offset 26
const out = loopMap(base, cut, "b.mp3");

describe("loopMap", () => {
  test("first pass up to the cut, second pass from the resume point, shifted", () => {
    expect(out.lines.map((l) => l.start)).toEqual([4, 12, 30, 38, 56]);
    expect(out.endSec).toBe(66);
    expect(out.audio).toBe("b.mp3");
  });
  test("cues shift with their line", () => expect(out.lines[3].cues).toEqual({ pose: 40 }));
  test("the first pass keeps its cues and has no card", () => {
    expect(out.lines[1].cues).toEqual({ pose: 14 });
    expect(out.lines[0].card).toBeUndefined();
  });
  test("the second pass opens with the card and is at night", () => {
    expect(out.lines[2].card).toBe("One more time!");
    expect(out.places).toEqual([{ at: 0, place: "park" }, { at: 29, place: "park", time: "night" }, { at: 56, place: "party", time: "night" }]);
  });
  test("a map without places stays without", () => expect(loopMap({ ...base, places: undefined }, cut, "b.mp3").places).toBeUndefined());
  test("the input map is not changed", () => expect(base.lines).toHaveLength(3));
});

describe("the looped Zoomies Sing It", () => {
  const m = PAIRINGS.find((p) => p.song === "zoomies-sing-it-x2")?.map;
  test("every letter twice, every line on the beat grid, nothing guessed", () => {
    expect(m).toBeDefined();
    const letters = m!.lines.filter((l) => l.kind === "letter");
    for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") expect(letters.filter((l) => l.letter === c), c).toHaveLength(2);
    for (const l of m!.lines) {
      const b = beatOf(m!, l.start);
      expect(Math.abs(b - Math.round(b)), `${l.start}`).toBeLessThan(0.02);
    }
    expect(validateSong(m!).errors).toEqual([]);
    expect(m!.lines.some((l) => l.status === "guess")).toBe(false);
  });
});
