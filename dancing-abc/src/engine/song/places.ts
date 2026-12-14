// Where the song is at a beat: the places its map names (see kit/places.ts). Pure.
import { placeAtBeat, type PlaceNow } from "../../kit/places";
import { beatOf } from "./plan";
import type { SongMap } from "./types";

export const placeAt = (map: SongMap, beat: number): PlaceNow | null => placeAtBeat(map.places, beat, (sec) => beatOf(map, sec));
