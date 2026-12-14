import { expect, test } from "vitest";
import { placeAt } from "../src/formats/song/places";

const map = { audio: "", bpm: 60, firstBeatSec: 0, endSec: 60, lines: [], places: [{ at: 0, place: "park" }, { at: 10, place: "jungle", time: "night" as const }] };
test("no places -> null", () => expect(placeAt({ ...map, places: undefined }, 5)).toBeNull());
test("before the first mark -> null", () => expect(placeAt({ ...map, places: [{ at: 4, place: "park" }] }, 2)).toBeNull());
test("holds a place, defaults to day", () => expect(placeAt(map, 5)).toEqual({ place: "park", time: "day", prev: null, mix: 1 }));
test("cross-fades for one beat", () => expect(placeAt(map, 10.5)).toEqual({ place: "jungle", time: "night", prev: { place: "park", time: "day" }, mix: 0.5 }));
test("settled after the beat", () => expect(placeAt(map, 11.5)).toMatchObject({ place: "jungle", prev: null, mix: 1 }));
