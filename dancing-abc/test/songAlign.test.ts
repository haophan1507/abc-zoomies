import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { validateSong } from "../src/formats/song/plan";
import { songMapSchema, type LetterLine } from "../src/formats/song/types";
import { similarity } from "../src/formats/song/import/align";
import { buildSongMap, formatReport } from "../src/formats/song/import/build";
import { parseLyrics } from "../src/formats/song/import/lyrics";
import { norm, wordsOf, type Word } from "../src/formats/song/import/parse";
import fixture from "./fixtures/zoomies-theme.transcript.json";

const words = wordsOf(fixture);
const lyrics = fs.readFileSync(path.join(__dirname, "fixtures/zoomies-theme.lyrics.txt"), "utf8");
const base = { words, bpm: 150, firstBeatSec: 0.168, endSec: 177.7, audio: "songs/zoomies-theme.mp3" };
const built = buildSongMap({ ...base, lyricsText: lyrics });
const letters = (m = built.map) => m.lines.filter((l) => l.kind === "letter") as LetterLine[];

describe("lyrics alignment (sample song)", () => {
  test("with lyrics every letter A–Z has a letter line", () => expect(validateSong(built.map).missing).toEqual([]));
  test("heard 'A, wheel' becomes apple without a guess flag", () => {
    const a = letters().find((l) => l.letter === "A")!;
    expect(a.word).toBe("apple");
    expect(a.status).toBeUndefined();
    expect(built.notes.some((n) => n.kind === "fixed-word" && /apple/.test(n.msg))).toBe(true);
  });
  test("misheard letters are corrected from the lyrics", () => {
    const tail = letters().filter((l) => l.start > 150 && l.start < 163);
    expect(tail.map((l) => [l.letter, l.word])).toEqual([["Y", "yawn"], ["Z", "zoom"]]);
    expect(built.notes.filter((n) => n.kind === "fixed-letter")).toHaveLength(3);
  });
  test("V (heard as 'B is for roll…') sits between U and W", () => {
    const ls = letters();
    const v = ls.find((l) => l.letter === "V")!;
    expect(v.word).toBe("volcano");
    expect(v.start).toBeGreaterThan(ls.find((l) => l.letter === "U")!.start);
    expect(v.start).toBeLessThan(ls.find((l) => l.letter === "W")!.start);
  });
  test("chorus written once matches all five sung choruses", () => {
    expect(letters().filter((l) => l.letter === "B" && l.word === "ball")).toHaveLength(5);
    expect(letters().filter((l) => l.letter === "A" && l.word === "apple")).toHaveLength(5);
  });
  test("multi-part words come from the lyric sheet", () => expect(letters().find((l) => l.letter === "X")!.word).toBe("x-ray"));
  test("the line nobody can place stays as heard and is flagged", () =>
    expect(built.map.lines.find((l) => l.start > 128 && l.start < 129.2)).toMatchObject({ kind: "group", status: "guess" }));
  test("only that line is a guess", () => expect(built.map.lines.filter((l) => l.status === "guess")).toHaveLength(1));
  test("starts sit on the beat grid", () =>
    built.map.lines.forEach((l) => expect(Math.abs((((l.start - 0.168) / 0.4) % 1) - 0.5)).toBeCloseTo(0.5, 2)));
  test("lyrics with a line the singer skipped: reported, not invented", () => {
    const r = buildSongMap({ ...base, lyricsText: lyrics + "\nEvery letter is a star tonight\n" });
    expect(r.notes.some((n) => n.kind === "unsung" && /star tonight/.test(n.msg))).toBe(true);
    expect(r.map.lines.length).toBe(built.map.lines.length);
  });
  test("sung line missing from the lyrics is kept as heard and flagged", () => {
    const cut = lyrics.split("\n").filter((l) => !/^K goes/.test(l)).join("\n");
    const k = letters(buildSongMap({ ...base, lyricsText: cut }).map).find((l) => l.letter === "K")!;
    expect(k.status).toBe("guess");
  });
  test("no lyrics: map still builds, words are guesses, report names the missing letters", () => {
    const r = buildSongMap(base);
    expect(letters(r.map).every((l) => l.status === "guess")).toBe(true);
    expect(formatReport(r.map, r.notes)).toMatch(/Thiếu:.*V.*Y.*Z/);
  });
  test("output passes the schema and has no errors", () => {
    expect(songMapSchema.safeParse(built.map).success).toBe(true);
    expect(validateSong(built.map).errors).toEqual([]);
    expect(formatReport(built.map, built.notes)).toMatch(/Thiếu: \(không\)/);
  });
});

describe("lyrics alignment (small cases)", () => {
  test("parseLyrics ignores tags, blank lines and curly quotes", () => {
    const p = parseLyrics("[Chorus]\n\nA is for apple, chomp!\nLet’s all shout\n");
    expect(p.map((x) => x.letter)).toEqual(["A", undefined]);
    expect(p[0].word).toBe("apple");
    expect(p[1].tokens).toEqual(["lets", "all", "shout"]);
  });
  test("a lost letter is inserted after its neighbour in the verse, not in the last chorus", () => {
    // the sample song with V's "B is for" unintelligible: V has to come out of the long U line
    const v = letters().find((l) => l.letter === "V")!;
    const k = words.findIndex((w) => Math.abs(w.start - v.start) < 0.6 && norm(w.text) === "b");
    expect(k).toBeGreaterThan(0);
    const garbled = words.map((w, j) => (j >= k && j < k + 3 ? { ...w, text: "mmh" } : w));
    const r = buildSongMap({ ...base, words: garbled, lyricsText: lyrics });
    expect(validateSong(r.map).missing).toEqual([]);
    const ls = letters(r.map);
    const got = ls.find((l) => l.letter === "V")!;
    expect(got.start).toBeGreaterThan(ls.find((l) => l.letter === "U")!.start);
    expect(got.start).toBeLessThan(ls.find((l) => l.letter === "W")!.start);
  });
  test("lyric lines keep their letter behind quotes, bullets, dashes and tags", () => {
    const ly = parseLyrics("[Chorus] A is for apple\n“B is for ball, bounce”\n1. C is for cat\nD – goes dig\n- X is for x-ray\n[Verse 2]\n1, 2, 3, 4, let’s dance");
    expect(ly.map((l) => [l.letter, l.word])).toEqual([["A", "apple"], ["B", "ball"], ["C", "cat"], ["D", "dig"], ["X", "x-ray"], [undefined, undefined]]);
    expect(ly[0].tokens).toEqual(["a", "is", "for", "apple"]);
  });
  test("a curly-quoted lyric sheet still finds all 26 letters", () => {
    const quoted = lyrics.split("\n").map((l) => (l.trim() ? `“${l.trim()}”` : l)).join("\n");
    expect(validateSong(buildSongMap({ ...base, lyricsText: quoted }).map).missing).toEqual([]);
  });
  test("a heard letter line that the lyrics call a shared line is flagged, not silently dropped", () => {
    const text = "A is for apple round and red B is for ball bounce it high";
    const w: Word[] = text.split(" ").map((t, j) => ({ text: t, start: j * 0.4, end: j * 0.4 + 0.3 }));
    const r = buildSongMap({ words: w, bpm: 150, firstBeatSec: 0, endSec: 6, audio: "x", lyricsText: "A is for apple, round and red\nBe a ball, bounce it high" });
    const second = r.map.lines[1];
    expect(second).toMatchObject({ kind: "group", status: "guess" });
    expect(r.notes.some((n) => n.kind === "fixed-letter" && /chữ B/.test(n.msg))).toBe(true);
  });
  test("similarity is 1 for equal lines and low for unrelated ones", () => {
    expect(similarity(["a", "b"], ["a", "b"])).toBe(1);
    expect(similarity(["a", "b", "c"], ["x", "y", "z"])).toBe(0);
  });
  test("a letter the transcript lost inside a double-length line is inserted where its words are heard", () => {
    const text = "P goes pop like a bright bubble gum mmm nnn wick and now beat the drum R goes run as fast as you can";
    const w: Word[] = text.split(" ").map((t, k) => ({ text: t, start: k * 0.4, end: k * 0.4 + 0.3 }));
    const r = buildSongMap({ words: w, bpm: 150, firstBeatSec: 0, endSec: 10, audio: "x", lyricsText: "P goes pop, like a bright bubble gum\nQ goes quick, and now beat the drum\nR goes run, as fast as you can" });
    const q = letters(r.map).find((l) => l.letter === "Q")!;
    expect(q).toMatchObject({ word: "quick" });
    expect(q.status).toBeUndefined(); // the words around the lost name match the sheet
    expect(q.start).toBeCloseTo(3.2, 1);
    expect(r.notes.some((n) => n.kind === "inserted")).toBe(true);
  });
});
