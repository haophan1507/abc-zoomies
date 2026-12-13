// Loop a song: play it up to a cut, then again from a resume point to the end. The song map of the result. Pure.
import type { SongLine, SongMap, TimeOfDay } from "../engine/song/types";

/** second = what marks the second pass: its places take this time of day, its first line this card */
export type LoopCut = { cutSec: number; resumeSec: number; padSec: number; second?: { time?: TimeOfDay; card?: string } };

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/**
 * The audio is [0, cutSec) + padSec of silence + [resumeSec, end). Lines and places before the cut stay;
 * those from the resume point on are repeated, shifted by cutSec + padSec - resumeSec (cues with them).
 */
export const loopMap = (map: SongMap, cut: LoopCut, audio: string): SongMap => {
  const offset = cut.cutSec + cut.padSec - cut.resumeSec;
  const shift = (l: SongLine): SongLine => {
    const out = { ...l, start: round3(l.start + offset) };
    if (l.cues) out.cues = Object.fromEntries(Object.entries(l.cues).map(([k, v]) => [k, round3(v + offset)]));
    if (out.kind === "recite") out.letters = out.letters.map((x) => ({ ...x, at: round3(x.at + offset) }));
    return out;
  };
  const again = map.lines.filter((l) => l.start >= cut.resumeSec).map(shift);
  if (again.length && cut.second?.card) again[0] = { ...again[0], card: cut.second.card };
  const out: SongMap = { ...map, audio, endSec: round3(map.endSec + offset), lines: [...map.lines.filter((l) => l.start < cut.cutSec), ...again] };
  if (map.places) {
    const time = cut.second?.time;
    const mark = (at: number, place: string, t?: TimeOfDay) => ({ at: round3(at), place, ...(time ?? t ? { time: time ?? t } : {}) });
    // the place the song is in at the resume point opens the second pass
    const open = [...map.places].reverse().find((p) => p.at < cut.resumeSec);
    out.places = [
      ...map.places.filter((p) => p.at < cut.cutSec),
      ...(open ? [mark(cut.cutSec + cut.padSec, open.place, open.time)] : []),
      ...map.places.filter((p) => p.at >= cut.resumeSec).map((p) => mark(p.at + offset, p.place, p.time)),
    ];
  }
  return out;
};
