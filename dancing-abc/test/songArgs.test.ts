import { describe, expect, test } from "vitest";
// @ts-expect-error plain .mjs helper shared by the scripts
import { expandSets, parseArgs, songIdOf } from "../scripts/lib/song-args.mjs";

const IDS = ["chalk", "neon", "sticker"];

describe("song script arguments", () => {
  test("one set, a list, or all", () => {
    expect(expandSets("neon", IDS)).toEqual(["neon"]);
    expect(expandSets("neon, chalk,neon", IDS)).toEqual(["neon", "chalk"]);
    expect(expandSets("all", IDS)).toEqual(IDS);
  });
  test("an unknown set in a list is refused before anything renders, naming the ones that exist", () =>
    expect(() => expandSets("neon,nope", IDS)).toThrow(/nope.*chalk, neon, sticker/));
  test("an empty list is refused", () => expect(() => expandSets(" , ", IDS)).toThrow());
  test("song id comes from --id or the file name", () => {
    expect(songIdOf("/x/ABC Zoomies_Theme (v2).mp3")).toBe("abc-zoomies-theme-v2");
    expect(songIdOf("/x/a.mp3", "My Song")).toBe("my-song");
  });
  test("options with values are not mistaken for file arguments", () => {
    const a = parseArgs(["song.mp3", "--set", "neon", "--draft"], ["--set"]);
    expect(a.rest).toEqual(["song.mp3"]);
    expect(a.opt("--set")).toBe("neon");
    expect(a.flag("--draft")).toBe(true);
    expect(() => parseArgs(["a.mp3", "--set"], ["--set"])).toThrow(/--set/);
  });
});
