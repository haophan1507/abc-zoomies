// Where the song is at a beat: the place and time of day its map names, cross-fading for one beat at each change. Pure.
import { beatOf } from "./plan";
import type { SongMap, TimeOfDay } from "./types";

export type PlaceNow = { place: string; time: TimeOfDay; prev: { place: string; time: TimeOfDay } | null; mix: number };

const FADE = 1; // beats

/** null when the map names no places, or before its first mark. Outside a change: prev = null, mix = 1. */
export const placeAt = (map: SongMap, beat: number): PlaceNow | null => {
  const marks = map.places;
  if (!marks || !marks.length) return null;
  let k = -1;
  for (let j = 0; j < marks.length; j++) if (beat >= beatOf(map, marks[j].at)) k = j;
  if (k < 0) return null;
  const now = { place: marks[k].place, time: marks[k].time ?? ("day" as const) };
  const since = beat - beatOf(map, marks[k].at);
  if (k === 0 || since >= FADE) return { ...now, prev: null, mix: 1 };
  return { ...now, prev: { place: marks[k - 1].place, time: marks[k - 1].time ?? "day" }, mix: since / FADE };
};
