import { describe, expect, test } from "vitest";
import type { SongMap } from "../src/engine/song/types";
import { compare, judge, recipeOf, wordsOf, type Recipe } from "../src/recipes/recipe";

const WORDS = Array.from({ length: 26 }, (_, k) => `a${k}`);
const rec = (over: Partial<Recipe> = {}): Recipe => ({
  id: "s1/neon",
  date: "2026-12-14",
  file: "out/s1-neon.mp4",
  song: "s1",
  format: "song-az",
  words: WORDS,
  backdrop: "neon",
  places: [],
  set: "neon",
  choreo: "mix",
  ...over,
});
/** the default words with the first n replaced */
const changed = (n: number) => WORDS.map((w, k) => (k < n ? `z${k}` : w));
const map = (over: Partial<SongMap> = {}): SongMap => ({ audio: "a.mp3", bpm: 100, firstBeatSec: 0, endSec: 60, lines: [], ...over });

describe("recipe of a video", () => {
  test("26 words: the first sung word of a letter, cleaned; the set's own word where the song has none", () => {
    const setWords = WORDS.map((w, k) => (k === 1 ? "Ball" : w));
    const w = wordsOf(
      map({
        lines: [
          { kind: "letter", start: 1, letter: "A", word: "Apple!", text: "" },
          { kind: "letter", start: 2, letter: "B", text: "" },
          { kind: "letter", start: 3, letter: "A", word: "ant", text: "" },
        ],
      }),
      setWords,
    );
    expect(w).toHaveLength(26);
    expect(w[0]).toBe("apple");
    expect(w[1]).toBe("ball");
    expect(w[2]).toBe("a2");
  });
  test("places: only the ones the set can draw, each once, in order of first use", () => {
    const m = map({ places: [{ at: 0, place: "park" }, { at: 5, place: "jungle" }, { at: 9, place: "park" }, { at: 12, place: "moon" }] });
    const a = { song: "s1", set: "neon", choreo: "mix", map: m, setWords: WORDS, file: "out/x.mp4", date: "2026-12-14" };
    const r = recipeOf({ ...a, setPlaces: ["park", "jungle"] });
    expect(r.places).toEqual(["park", "jungle"]);
    expect(r.id).toBe("s1/neon");
    expect(r.backdrop).toBe("neon");
    expect(r.format).toBe("song-az");
    expect(recipeOf({ ...a, setPlaces: [] }).places).toEqual([]);
  });
});

describe("comparing two videos", () => {
  test("content differs from 9 changed words on", () => {
    const eight = compare(rec({ words: changed(8) }), rec());
    expect(eight.differs.content).toBe(false);
    expect(eight.wordsDiff).toBe(8);
    expect(compare(rec({ words: changed(9) }), rec()).differs.content).toBe(true);
  });
  test("words typed by hand into the ledger are compared the same way as sung ones", () => {
    const typed = rec({ words: WORDS.map((w) => ` ${w.toUpperCase()}! `) });
    expect(compare(rec(), typed).wordsDiff).toBe(0);
  });
  test("another set, backdrop and choreography alone are not enough", () => {
    const c = compare(rec({ set: "chalk", backdrop: "chalk", choreo: "zoom" }), rec());
    expect(c.count).toBe(3);
    expect(c.ok).toBe(false);
  });
  test("three layers with the content among them pass; two do not", () => {
    expect(compare(rec({ words: changed(26), set: "chalk", backdrop: "chalk" }), rec()).ok).toBe(true);
    const two = compare(rec({ words: changed(26), set: "chalk" }), rec());
    expect(two.count).toBe(2);
    expect(two.ok).toBe(false);
  });
  test("the same backdrop visiting other places is another world", () =>
    expect(compare(rec({ places: ["park", "road"] }), rec({ places: ["park"] })).differs.world).toBe(true));
});

describe("judging a new video against the ledger", () => {
  const other = (k: number) => rec({ id: `o${k}/set${k}`, song: `o${k}`, words: WORDS.map((w) => `${w}x${k}`), set: `set${k}`, backdrop: `set${k}`, choreo: "zoom" });
  test("only the 5 most recent count", () => {
    const j = judge(rec(), [rec({ id: "old/neon" }), ...[1, 2, 3, 4, 5, 6].map(other)]);
    expect(j.rows).toHaveLength(5);
    expect(j.ok).toBe(true);
  });
  test("a video is not compared with its own earlier export", () => {
    const j = judge(rec(), [rec()]);
    expect(j.rows).toHaveLength(0);
    expect(j.ok).toBe(true);
  });
  test("an empty ledger accepts anything", () => expect(judge(rec(), [])).toEqual({ rows: [], ok: true, sameSong: [] }));
  test("one video too close refuses, and the same song is pointed out", () => {
    const twin = rec({ id: "s1/chalk", set: "chalk", backdrop: "chalk" });
    const j = judge(rec(), [other(1), twin]);
    expect(j.ok).toBe(false);
    expect(j.sameSong).toEqual([twin]);
  });
});
