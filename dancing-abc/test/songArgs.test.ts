import { describe, expect, test } from "vitest";
// @ts-expect-error plain .mjs helper shared by the scripts
import { expandSets, parseArgs, setInfos } from "../scripts/lib/args.mjs";

const IDS = ["chalk", "neon", "sticker"];

describe("script arguments", () => {
  test("one set, a list, or all", () => {
    expect(expandSets("neon", IDS)).toEqual(["neon"]);
    expect(expandSets("neon, chalk,neon", IDS)).toEqual(["neon", "chalk"]);
    expect(expandSets("all", IDS)).toEqual(IDS);
  });
  test("an unknown set in a list is refused before anything renders, naming the ones that exist", () =>
    expect(() => expandSets("neon,nope", IDS)).toThrow(/nope.*chalk, neon, sticker/));
  test("an empty list is refused", () => expect(() => expandSets(" , ", IDS)).toThrow());
  test("options with values are not mistaken for file arguments", () => {
    const a = parseArgs(["song.mp3", "--set", "neon", "--draft"], ["--set"]);
    expect(a.rest).toEqual(["song.mp3"]);
    expect(a.opt("--set")).toBe("neon");
    expect(a.flag("--draft")).toBe(true);
    expect(() => parseArgs(["a.mp3", "--set"], ["--set"])).toThrow(/--set/);
  });
  test("every set tells the scripts the words its pictures were drawn for and the places it can draw", async () => {
    const infos = await setInfos();
    const zoomies = infos.find((s: { id: string }) => s.id === "zoomies");
    expect(zoomies.places).toHaveLength(5);
    const neon = infos.find((s: { id: string }) => s.id === "neon");
    expect(neon.words).toBeNull();
    expect(neon.places).toEqual([]);
    expect(neon).not.toHaveProperty("shown");
  });
});
