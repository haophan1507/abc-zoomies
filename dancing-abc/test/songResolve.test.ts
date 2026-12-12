import { describe, expect, test } from "vitest";
import { resolveSong, songProps } from "../src/songs/resolve";
import { PAIRINGS } from "../src/songs/registry";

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
