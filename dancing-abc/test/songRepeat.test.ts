// A second song style: "A, A, apple, reach up high" (letter name said twice, then its word).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { validateSong } from "../src/formats/song/plan";
import type { LetterLine } from "../src/formats/song/types";
import { buildSongMap } from "../src/formats/song/import/build";
import { parseLyrics } from "../src/formats/song/import/lyrics";
import { splitLines, wordsOf, type Word } from "../src/formats/song/import/parse";
import fixture from "./fixtures/zoomies-song.transcript.json";

const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const words = wordsOf(fixture);
const lyrics = fs.readFileSync(path.join(__dirname, "fixtures/zoomies-song.lyrics.txt"), "utf8");
const base = { words, bpm: 100, firstBeatSec: 0.603, endSec: 106.8, audio: "songs/zoomies-song.mp3" };
const mkWords = (text: string): Word[] => text.split(" ").map((t, k) => ({ text: t, start: k * 0.4, end: k * 0.4 + 0.3 }));
const lettersOf = (ls: { kind: string }[]) => ls.filter((l) => l.kind === "letter") as LetterLine[];

describe("repeat-style songs: transcript", () => {
  test("a stretch the transcriber said twice is kept once (time never runs backwards)", () => {
    expect(fixture.words.some((w, k) => k > 0 && w.startInSeconds < fixture.words[k - 1].startInSeconds)).toBe(true);
    expect(words.some((w, k) => k > 0 && w.start < words[k - 1].start)).toBe(false);
    expect(words.filter((w) => /^jelly/i.test(w.text))).toHaveLength(1);
  });
  test("'X, X, word' starts a letter line, also tripled and glued", () => {
    const ls = lettersOf(splitLines(mkWords("B, B, ball bounce to the sky C C C cat curl up small QQ Queen bow down low A-A apple reach up"), 0.6));
    expect(ls.map((l) => `${l.letter}:${l.word}`)).toEqual(["B:ball", "C:cat", "Q:queen", "A:apple"]);
  });
  test("a doubled sound is not a letter ('mm good', 'I, B, C')", () =>
    expect(lettersOf(splitLines(mkWords("mm good soup zoom zoom I B C say it move it"), 0.6))).toHaveLength(0));
  test("without lyrics most letters of the real song are found", () => {
    const got = new Set(lettersOf(splitLines(words, 0.6)).filter((l) => l.status !== "guess").map((l) => l.letter));
    for (const c of "BCDHJKLMNOPQRSUVWXY") expect(got.has(c), c).toBe(true);
  });
});

describe("repeat-style songs: lyric sheet", () => {
  test("'A, A, apple…' lines carry their letter and word", () => {
    const ly = parseLyrics("A, A, apple, reach up high\nY, Y, yo-yo, up and down\nZoom, zoom, A, B, C\nZoom, zoom, A to Z");
    expect(ly.map((l) => [l.letter, l.word])).toEqual([["A", "apple"], ["Y", "yo-yo"], [undefined, undefined], [undefined, undefined]]);
  });
  const built = buildSongMap({ ...base, lyricsText: lyrics });
  const ls = lettersOf(built.map.lines);
  test("with lyrics all 26 letters have a line, each once, in order", () => {
    expect(validateSong(built.map).missing).toEqual([]);
    expect(ls.map((l) => l.letter).join("")).toBe(ALPHA);
    expect(validateSong(built.map).errors).toEqual([]);
  });
  test("letters whose name was misheard sit where they were sung", () => {
    const at = (c: string) => ls.find((l) => l.letter === c)!;
    expect(at("A")).toMatchObject({ word: "apple" });
    expect(at("A").start).toBeGreaterThan(13.5);
    expect(at("A").start).toBeLessThan(15.5);
    expect(at("E").start).toBeGreaterThan(23.5);
    expect(at("E").start).toBeLessThan(25);
    expect(at("T")).toMatchObject({ word: "tiger" });
    expect(at("Z")).toMatchObject({ word: "zebra" });
    expect(at("Z").start).toBeGreaterThan(92);
  });
  test("few lines are left as guesses", () => expect(built.map.lines.filter((l) => l.status === "guess").length).toBeLessThanOrEqual(4));
  test("only the letter nobody could hear (Z, heard as 'c c c brow') is a guess", () =>
    expect(built.map.lines.filter((l) => l.status === "guess").map((l) => (l as LetterLine).letter)).toEqual(["Z"]));
  test("the outro is cut off the last letter line and becomes the closing shared line", () => {
    const last = built.map.lines.at(-1)!;
    expect(last).toMatchObject({ kind: "group" });
    expect((last as { text: string }).text).toMatch(/Now we know.*zoom with me/);
    expect(built.notes.filter((n) => n.kind === "unsung")).toEqual([]);
  });
  test("choruses stay shared lines", () => expect(built.map.lines.filter((l) => l.kind === "group").length).toBeGreaterThanOrEqual(3));
});
