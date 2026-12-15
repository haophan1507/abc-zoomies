// Where a video is at a beat: the place and time of day its script names, cross-fading for one beat at each change. Pure.
// A letter set's backdrop decides what a place looks like; a set that cannot draw a place ignores it.
export type TimeOfDay = "day" | "night" | "sunset";
/** from second `at` on the video is at `place` */
export type PlaceMark = { at: number; place: string; time?: TimeOfDay };
export type PlaceNow = { place: string; time: TimeOfDay; prev: { place: string; time: TimeOfDay } | null; mix: number };

const FADE = 1; // beats

/** beatOf turns a mark's second into a beat. null without marks, or before the first. Outside a change: prev = null, mix = 1. */
export const placeAtBeat = (marks: PlaceMark[] | undefined, beat: number, beatOf: (sec: number) => number): PlaceNow | null => {
  if (!marks || !marks.length) return null;
  let k = -1;
  for (let j = 0; j < marks.length; j++) if (beat >= beatOf(marks[j].at)) k = j;
  if (k < 0) return null;
  const now = { place: marks[k].place, time: marks[k].time ?? ("day" as const) };
  const since = beat - beatOf(marks[k].at);
  if (k === 0 || since >= FADE) return { ...now, prev: null, mix: 1 };
  return { ...now, prev: { place: marks[k - 1].place, time: marks[k - 1].time ?? "day" }, mix: since / FADE };
};
