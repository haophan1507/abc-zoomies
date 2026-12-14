import { describe, expect, test } from "vitest";
// @ts-expect-error plain .mjs helper shared by the scripts
import { choreoFor, expandSets, pairingRows, parseArgs, setInfos, songIdOf } from "../scripts/lib/song-args.mjs";
import { PAIRINGS } from "../src/songs/registry";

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
  test("render picks the choreography of the pairing, else mix", () => {
    expect(choreoFor("zoomies-sing-it-x2", "zoomies")).toBe("zoom");
    expect(choreoFor("zoomies-song", "neon")).toBe("mix");
    expect(choreoFor("no-such-song", "zoomies")).toBe("mix");
    // the script reads the registry's source; it must see every pairing the app has
    expect(pairingRows()).toEqual(PAIRINGS.map(({ song, set, choreo }) => ({ song, set, choreo })));
  });
  test("every set tells the scripts the 26 words it shows and the places it can draw", async () => {
    const infos = await setInfos();
    const zoomies = infos.find((s: { id: string }) => s.id === "zoomies");
    expect(zoomies.shown).toHaveLength(26);
    expect(zoomies.shown).toEqual(zoomies.words);
    expect(zoomies.places).toHaveLength(5);
    const neon = infos.find((s: { id: string }) => s.id === "neon");
    expect(neon.words).toBeNull();
    expect(neon.shown).toHaveLength(26);
    expect(neon.shown[0]).toBe("apple");
    expect(neon.places).toEqual([]);
  });
});
