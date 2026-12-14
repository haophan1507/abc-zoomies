import { describe, expect, test } from "vitest";
import { FORMATS, formatById, resolveVideo, videoProps } from "../src/formats/registry";
import { songProblems } from "../src/formats/song/import/check";
import { PAIRING_ROWS } from "../src/formats/song/songs/pairings";
import { loadMap, PAIRINGS } from "../src/formats/song/songs/registry";
import { SETS } from "../src/sets/registry";

describe("every video format", () => {
  test("ids are lower-case words, each once", () => {
    const ids = FORMATS.map((f) => f.id);
    for (const id of ids) expect(id).toMatch(/^[a-z]+$/);
    expect(new Set(ids).size).toBe(ids.length);
  });
  test.each(FORMATS.map((f) => [f.id, f] as const))("%s: default options are valid, the library is healthy", (_id, f) => {
    expect(f.options.safeParse(f.defaultOptions).success).toBe(true);
    expect(f.library.length).toBeGreaterThan(0);
    for (const item of f.library) {
      expect(SETS.map((s) => s.id)).toContain(item.set);
      const script = f.schema.parse(item.script);
      expect(f.problems(script)).toEqual([]);
      expect(f.durationFrames(script, 30)).toBeGreaterThan(0);
      expect(f.options.safeParse({ ...f.defaultOptions, ...item.options }).success).toBe(true);
    }
  });
  test("an unknown format says which ones exist", () => expect(() => formatById("nope")).toThrow(/nope.*song/s));
});

describe("the song format: any song with any letter set", () => {
  const song = formatById("song");
  const map = PAIRINGS[0].map;
  test("resolves a set by id and keeps the options", () => {
    const r = resolveVideo("song", { script: map, set: "chalk", options: { choreo: "classic" }, debug: false });
    expect(r.set.id).toBe("chalk");
    expect(r.options).toEqual({ choreo: "classic" });
  });
  test("an unknown set or choreography says which ones exist", () => {
    expect(() => resolveVideo("song", { script: map, set: "nope", options: { choreo: "mix" }, debug: false })).toThrow(/nope.*sticker/s);
    expect(() => resolveVideo("song", { script: map, set: "chalk", options: { choreo: "nope" }, debug: false })).toThrow(/nope.*classic.*mix/s);
  });
  test("a broken map is refused with the path of the bad field", () => {
    expect(song.schema.safeParse({ ...map, bpm: 5 }).success).toBe(false);
    expect(() => videoProps("song", { ...map, bpm: 5 }, "chalk", { choreo: "mix" })).toThrow(/bpm/);
  });
  test("props for the render command round-trip through JSON; options fall back to the defaults", () => {
    const p = JSON.parse(JSON.stringify(videoProps("song", map, "chalk", {})));
    expect(resolveVideo("song", p).set.id).toBe("chalk");
    expect(p.options).toEqual({ choreo: "mix" });
    expect(p.debug).toBe(false);
  });
  test("the library is the list of pairings", () => {
    expect(song.library.map((i) => ({ song: i.id, set: i.set, choreo: i.options?.choreo }))).toEqual(PAIRING_ROWS);
    expect(PAIRINGS.map(({ song: s, set, choreo }) => ({ song: s, set, choreo }))).toEqual(PAIRING_ROWS);
  });
});

describe("a hand-edited map with a mistake", () => {
  const good = PAIRINGS[0].map;
  test("is reported with the path of the bad field instead of throwing (other compositions keep working)", () => {
    const r = loadMap("x", { ...good, lines: [{ kind: "letter", start: 1, letter: "ab", text: "t" }] });
    expect(r.problem).toMatch(/src\/formats\/song\/songs\/x\.json.*lines\.0\.letter/);
    expect(r.map.lines).toEqual([]);
  });
  test("a good map has no problem", () => expect(loadMap("x", good)).toEqual({ map: good }));
  test("every registered pairing is healthy", () => expect(PAIRINGS.filter((p) => p.problem).map((p) => p.problem)).toEqual([]));
  test("problems a schema cannot see are listed for the Studio banner", () => {
    const lines = [good.lines[2], good.lines[1], ...good.lines.slice(3)];
    expect(songProblems({ ...good, lines })[0]).toMatch(/bắt đầu trước/);
    expect(songProblems(good)).toEqual([]);
    expect(songProblems({ ...good, lines: [] })[0]).toMatch(/chưa có câu nào/);
  });
});
