import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import type { SongLine, SongMap } from "../src/formats/song/types";
import { SETS } from "../src/sets/registry";
import { PAIRINGS } from "../src/formats/song/songs/registry";
import { fitOf, pickSet, rankSets, type SetInfo } from "../src/formats/song/import/fit";

const L = (start: number, letter: string, word: string): SongLine => ({ kind: "letter", start, letter, word, text: `${letter} is for ${word}` });
const mk = (lines: SongLine[]): SongMap => ({ audio: "a.mp3", bpm: 120, firstBeatSec: 0, endSec: 99, lines });
const words = (over: Record<string, string>) => Array.from({ length: 26 }, (_, i) => over[String.fromCharCode(65 + i)] ?? `w${i}`);
const song = mk([L(0, "A", "apple"), L(4, "B", "ball"), L(8, "A", "apple"), L(12, "C", "cat")]);
const full: SetInfo = { id: "pics", words: words({ A: "apple", B: "Ball", C: "cat" }) };
const part: SetInfo = { id: "sea", words: words({ A: "anchor", B: "ball", C: "crab" }) };
const code = (id: string): SetInfo => ({ id, words: null });

describe("which letter set suits a song", () => {
  test("a picture set fits by how many of the song's words it was drawn for (each letter once, case ignored)", () => {
    expect(fitOf(song, full)).toMatchObject({ id: "pics", fixed: true, same: 3, total: 3, diff: [] });
    const f = fitOf(song, part);
    expect(f).toMatchObject({ same: 1, total: 3 });
    expect(f.diff).toHaveLength(2);
    expect(f.diff[0]).toMatch(/A.*apple.*anchor/);
  });
  test("a code-drawn set shows any word", () => expect(fitOf(song, code("neon"))).toMatchObject({ fixed: false, same: 3, total: 3, diff: [] }));
  test("ranking: picture sets drawn for these very words, then code-drawn sets, then picture sets that only partly fit", () =>
    expect(rankSets(song, [part, code("neon"), full, code("chalk")], "s").map((f) => f.id)).toEqual(["pics", expect.stringMatching(/neon|chalk/), expect.stringMatching(/neon|chalk/), "sea"]));
  test("the pick is stable for a song and differs between songs", () => {
    const sets = ["a", "b", "c", "d", "e", "f", "g"].map(code);
    expect(pickSet(song, sets, "song-one")).toBe(pickSet(song, sets, "song-one"));
    expect(new Set(["s1", "s2", "s3", "s4", "s5", "s6"].map((id) => pickSet(song, sets, id))).size).toBeGreaterThan(1);
  });
  test("a song without letter words still gets a pick", () => expect(pickSet(mk([{ kind: "group", start: 0, text: "la" }]), [part, code("neon")], "x")).toBe("neon"));
});

describe("picture sets publish their words for the scripts", () => {
  const dir = path.join(__dirname, "../src/sets");
  test("every sprite set has a words.ts that agrees with the set, and no code-drawn set has one", async () => {
    for (const set of SETS) {
      const file = path.join(dir, set.id, "words.ts");
      if (set.character.kind !== "sprite") {
        expect(fs.existsSync(file), set.id).toBe(false);
        continue;
      }
      const { WORDS } = await import(file);
      expect(WORDS, set.id).toEqual(set.letters.map((l) => l.word));
    }
  });
  test("the house song fits the zoomies pictures completely", async () => {
    const { WORDS } = await import(path.join(dir, "zoomies/words.ts"));
    const map = PAIRINGS.find((p) => p.song === "zoomies-song")!.map;
    expect(fitOf(map, { id: "zoomies", words: WORDS })).toMatchObject({ same: 26, total: 26 });
  });
});
