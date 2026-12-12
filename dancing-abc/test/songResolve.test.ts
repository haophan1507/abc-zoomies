import { describe, expect, test } from "vitest";
import { resolveSong, songProps } from "../src/songs/resolve";
import { loadMap, PAIRINGS } from "../src/songs/registry";
import { songProblems } from "../src/songtools/check";

describe("any song with any letter set", () => {
  const map = PAIRINGS[0].map;
  test("resolves a set and a choreography by id", () => {
    const r = resolveSong({ map, set: "chalk", choreo: "classic", showCues: false });
    expect(r.set.id).toBe("chalk");
    expect(r.choreo.id).toBe("classic");
  });
  test("an unknown set or choreography says which ones exist", () => {
    expect(() => resolveSong({ map, set: "nope", choreo: "mix", showCues: false })).toThrow(/nope.*sticker/s);
    expect(() => resolveSong({ map, set: "chalk", choreo: "nope", showCues: false })).toThrow(/nope.*classic.*mix/s);
  });
  test("a broken map is refused with the path of the bad field", () =>
    expect(() => songProps({ ...map, bpm: 5 }, "chalk", "mix")).toThrow(/bpm/));
  test("props for the render command round-trip through JSON", () => {
    const p = JSON.parse(JSON.stringify(songProps(map, "chalk", "mix")));
    expect(resolveSong(p).set.id).toBe("chalk");
    expect(p.showCues).toBe(false);
  });
});

describe("a hand-edited map with a mistake", () => {
  const good = PAIRINGS[0].map;
  test("is reported with the path of the bad field instead of throwing (other compositions keep working)", () => {
    const r = loadMap("x", { ...good, lines: [{ kind: "letter", start: 1, letter: "ab", text: "t" }] });
    expect(r.problem).toMatch(/src\/songs\/x\.json.*lines\.0\.letter/);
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
