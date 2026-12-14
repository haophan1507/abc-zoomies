import { describe, expect, test } from "vitest";
import type { GroupLine, LetterLine, ReciteLine } from "../src/formats/song/types";
import { norm, splitLines, wordsOf, type Word } from "../src/formats/song/import/parse";
import fixture from "./fixtures/zoomies-theme.transcript.json";

const words = wordsOf(fixture);
const lines = splitLines(words, 0.4);
const letterLines = lines.filter((l) => l.kind === "letter") as (LetterLine & { end: number })[];

describe("song parse (real transcript of the sample song)", () => {
  test("finds the A–Z recital at the top and spreads all 26 names over it", () => {
    expect(lines[0].kind).toBe("recite");
    const r = lines[0] as ReciteLine;
    expect(r.letters.map((x) => x.letter).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(r.start).toBeCloseTo(0.44, 1);
    expect(r.letters[25].at).toBeCloseTo(7.6, 1);
    expect(r.status).toBe("guess"); // 25 names heard, not 26
  });
  test("the count-in after the recital is a group line", () => expect(lines[1]).toMatchObject({ kind: "group", text: "1 3 4 Let's dance!" }));
  test("finds five choruses of A, B, C", () => expect(letterLines.map((l) => l.letter).join("").match(/ABC/g)).toHaveLength(5));
  test("certain letter lines cover 23 letters; V, Y and Z are not among them", () => {
    const got = new Set(letterLines.filter((l) => l.status !== "guess").map((l) => l.letter));
    expect(got.size).toBe(23);
    for (const c of "VYZ") expect(got.has(c)).toBe(false);
  });
  test("glued words still start a line", () => expect(letterLines.filter((l) => l.letter === "A")[1].start).toBeCloseTo(51.68, 1));
  test("a letter that goes backwards outside a repeated chorus is a guess", () => {
    const late = letterLines.filter((l) => l.start > 150 && l.start < 163);
    expect(late.map((l) => l.letter)).toEqual(["I", "C"]); // sung: "Y goes yawn", "Z goes zoom"
    expect(late.every((l) => l.status === "guess")).toBe(true);
    expect(letterLines.find((l) => l.start > 122 && l.start < 123)).toMatchObject({ letter: "B", status: "guess" }); // sung: V
  });
  test("repeated chorus letters are not guesses", () =>
    expect(letterLines.filter((l) => "ABC".includes(l.letter) && l.status === "guess").map((l) => l.start)).toEqual([122.06, 157.36]));
  test("the shout line is a group, five times", () =>
    expect(lines.filter((l) => l.kind === "group" && /shout/.test((l as GroupLine).text))).toHaveLength(5));
  test("a chorus letter line keeps its sound effects; the tag line starts at 'Let's'", () => {
    const c = lines.find((l) => l.kind === "letter" && l.start > 19 && l.start < 20)!;
    expect(c.heard).toBe("C is for cat meow meow meow");
    expect(lines[lines.indexOf(c) + 1]).toMatchObject({ kind: "group", start: 22.76 });
    expect(letterLines.filter((l) => l.letter === "A").every((l) => l.end - l.start > 2.8)).toBe(true);
  });
  test("'<unclear> is for …' still starts a line, flagged as a guess", () =>
    expect(lines.find((l) => l.start > 128 && l.start < 129)).toMatchObject({ kind: "group", status: "guess" }));
  test("the word is the one after 'is for' / 'goes'", () => {
    expect(letterLines.find((l) => l.letter === "D")!.word).toBe("dine");
    expect(letterLines.find((l) => l.letter === "M")!.word).toBe("monkey");
  });
  test("lines are ordered and each ends where the next starts", () =>
    lines.forEach((l, k) => {
      if (k) expect(l.start).toBe(lines[k - 1].end);
    }));
});

describe("song parse (small cases)", () => {
  const W = (s: string, gap = 0.4): Word[] => s.split(" ").map((text, k) => ({ text, start: k * gap, end: k * gap + 0.3 }));
  test("norm strips punctuation and curly quotes", () => expect(norm("Let’s, GO!")).toBe("lets go"));
  test("a song with no recital starts with its first letter line", () => {
    const l = splitLines(W("A is for ant B is for bee"), 0.4);
    expect(l.map((x) => x.kind)).toEqual(["letter", "letter"]);
  });
  test("a short run of letters is not a recital", () => expect(splitLines(W("A B C go"), 0.4)[0].kind).not.toBe("recite"));
  test("a full 26-name recital is certain", () =>
    expect(splitLines(W("A B C D E F G H I J K L M N O P Q R S T U V W X Y Z now A is for ant"), 0.4)[0].status).toBeUndefined());
});

describe("song parse (letter names the transcriber spelled out or glued)", () => {
  const mkWords = (text: string): Word[] => text.split(" ").map((t, k) => ({ text: t, start: k * 0.4, end: k * 0.4 + 0.3 }));
  test("'Dee goes dig' starts its own flagged line instead of folding into the line before", () => {
    const ls = splitLines(mkWords("C goes cat meow meow meow now Dee goes dig in the sand E goes eat a big lunch"), 0.4);
    expect(ls.map((l) => l.kind)).toEqual(["letter", "group", "letter"]);
    expect(ls[1]).toMatchObject({ status: "guess" });
    expect(ls[1].start).toBeCloseTo(2.8);
  });
  test("glued 'D-goes' and 'E-is for' are letter lines", () => {
    const ls = splitLines(mkWords("C goes cat meow meow meow now D-goes dig in the sand E-is for eat a big lunch"), 0.4);
    expect(ls.map((l) => (l.kind === "letter" ? l.letter + ":" + l.word : l.kind))).toEqual(["C:cat", "D:dig", "E:eat"]);
  });
  test("'it goes' inside a letter line does not cut it", () =>
    expect(splitLines(mkWords("F goes fly up it goes so high G goes grow"), 0.4).map((l) => l.kind)).toEqual(["letter", "letter"]));
});
