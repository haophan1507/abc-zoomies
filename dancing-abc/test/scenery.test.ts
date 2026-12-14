import { describe, expect, test } from "vitest";
import { placeAt } from "../src/formats/song/places";
import { beatOf } from "../src/formats/song/plan";
import { isPlace, PLACES, sceneryColors } from "../src/sets/zoomies/sceneryColors";
import { PLACES as PLACE_LIST } from "../src/sets/zoomies/places";
import { zoomies } from "../src/sets/zoomies/set";
import { PAIRINGS } from "../src/formats/song/songs/registry";

const m = PAIRINGS.find((p) => p.song === "zoomies-sing-it-x2")!.map;
const at = (sec: number) => placeAt(m, beatOf(m, sec))!;
/** 0..1, how vivid a "#RRGGBB" is (HSV saturation × value) */
const vivid = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (Math.max(...c) - Math.min(...c)) / 255;
};

describe("Zoomies scenery", () => {
  test("every place the long song names is one Zoomies can draw", () => {
    expect(m.places!.length).toBeGreaterThanOrEqual(9);
    for (const p of m.places!) expect(isPlace(p.place), p.place).toBe(true);
  });
  test("the long song: day first, night after the join, party once at the end", () => {
    expect(at(20)).toMatchObject({ place: "park", time: "day" });
    expect(at(40)).toMatchObject({ place: "jungle", time: "day" });
    expect(at(100)).toMatchObject({ place: "park", time: "night" });
    expect(at(200)).toMatchObject({ place: "party" });
    expect(m.places!.filter((p) => p.place === "party")).toHaveLength(1);
  });
  test("an unknown place falls back to the plain backdrop", () => expect(isPlace("moon")).toBe(false));
  test("every backdrop colour is paler than the palest character", () => {
    const palest = Math.min(...zoomies.letters.filter((l) => l.word !== "zebra").map((l) => vivid(l.color)));
    for (const place of PLACES) for (const time of ["day", "night"] as const) for (const [k, c] of Object.entries(sceneryColors(place, time))) if (k !== "light") expect(vivid(c), `${place} ${time} ${k} ${c}`).toBeLessThan(palest);
  });
  test("the star hill is dark at both times", () => expect(sceneryColors("stars", "day")).toEqual(sceneryColors("stars", "night")));
});

describe("the list of places the song scripts read", () => {
  test("is the one list the scenery draws from", () => {
    expect([...PLACE_LIST]).toEqual(["park", "jungle", "road", "stars", "party"]);
    expect(PLACES).toBe(PLACE_LIST);
  });
});
