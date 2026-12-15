// Loop a song: play it up to a cut, then again from a resume point to the end. The song map of the result. Pure.
import type { SongLine, SongMap, TimeOfDay } from "../types";

/**
 * second = what marks the second pass: its places take this time of day, its first line this card.
 * keep = how many lines the first pass sings (default: those starting before cutSec).
 * fadeOut / fadeIn = seconds the sound fades at the cut and at the resume point (a hand cut joins the two with padSec of
 * silence between); absent = the two are cross-faded over CROSSFADE seconds around the join.
 */
export type LoopCut = {
  cutSec: number;
  resumeSec: number;
  padSec: number;
  keep?: number;
  fadeOut?: number;
  fadeIn?: number;
  second?: { time?: TimeOfDay; card?: string };
};

/** what marks the second pass of a song sung twice */
export const SECOND = { time: "night", card: "One more time!" } as const;
/** seconds over which the end of the first pass and the start of the second are cross-faded (a cut found from the map) */
export const CROSSFADE = 0.04;

/**
 * Cut points measured by ear, per song, in seconds of public/songs/<id>.mp3: they win over the ones found from the map.
 * The pad keeps the second pass on the beat grid: cutSec + padSec - resumeSec must be a whole number of beats.
 * zoomies-sing-it: measured on the source file 2026-12-13 (bridge fades out at 95.09; the drum fill into the first chorus
 * starts right after the spoken "go!" at 6.52; shift = 88.601 s = 164 beats at 111.06 BPM). The normalised mp3 is within
 * 10 ms of the source at the beat-12 downbeat, so the same numbers are used. The owner approved this join by ear.
 */
export const HAND_CUTS: Record<string, LoopCut> = {
  "zoomies-sing-it": { cutSec: 95.09, resumeSec: 6.52, padSec: 0.031, fadeOut: 0.05, fadeIn: 0.02, second: SECOND },
};

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** the second pass starts on a beat at least this much before the first sung word (its pickup), so nothing sung is cut */
const PICKUP = 0.25;
const BAR = 4;
/** a line starting this little after a beat still counts as on it (a line is placed by its first sung word) */
const SLACK = 0.15;

/**
 * The cut points of a song with none measured by ear, from its map, both on the beat grid so the second pass lands on it:
 * resume on a beat before the first sung word (after the intro), a whole number of bars before the cut; cut where
 * the closing shared line starts (the goodbye: the song's ending, sung once, at the very end), or at the end of the song
 * when it closes on a letter line.
 * null = the song is too short to sing twice.
 */
export const autoCut = (map: SongMap): LoopCut | null => {
  if (!map.lines.length) return null;
  const period = 60 / map.bpm;
  const beat = (sec: number) => (sec - map.firstBeatSec) / period;
  const at = (b: number) => map.firstBeatSec + b * period;
  const last = map.lines[map.lines.length - 1];
  const ending = last.kind === "group" && map.lines.length > 1;
  const end = ending ? last.start : map.endSec;
  // the beat at or just before a moment (a line that starts a hair after a beat belongs to it)
  const on = (sec: number) => Math.floor(beat(sec) + SLACK);
  const cutBeat = on(end);
  // never before the start of the sound, minding the cross-fade
  const first = Math.ceil(beat(CROSSFADE / 2));
  // a whole number of bars back from the cut, so the second pass keeps the bar where the first left it (4 beats a bar,
  // as children's songs go); a song sung from its very first beat has no room for that and keeps only the beat
  const latest = Math.floor(beat(map.lines[0].start) - PICKUP);
  const bars = cutBeat - BAR * Math.ceil((cutBeat - latest) / BAR);
  const resumeBeat = bars >= first ? bars : Math.max(first, latest);
  // at least a few lines' worth between the two
  if (cutBeat - resumeBeat < 8) return null;
  return { cutSec: round3(at(cutBeat)), resumeSec: round3(at(resumeBeat)), padSec: 0, keep: ending ? map.lines.length - 1 : map.lines.length, second: SECOND };
};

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
  const before = cut.keep !== undefined ? map.lines.slice(0, cut.keep) : map.lines.filter((l) => l.start < cut.cutSec);
  const out: SongMap = { ...map, audio, endSec: round3(map.endSec + offset), lines: [...before, ...again], secondAt: round3(cut.cutSec + cut.padSec) };
  if (map.places) {
    const time = cut.second?.time;
    const mark = (at: number, place: string, t?: TimeOfDay) => ({ at: round3(at), place, ...(time ?? t ? { time: time ?? t } : {}) });
    // the first pass ends at the cut, or where the first line it leaves out starts if that is before
    const until = cut.keep !== undefined && cut.keep < map.lines.length ? Math.min(cut.cutSec, map.lines[cut.keep].start) : cut.cutSec;
    // the place the song is in at the resume point opens the second pass
    const open = [...map.places].reverse().find((p) => p.at < cut.resumeSec);
    out.places = [
      ...map.places.filter((p) => p.at < until),
      ...(open ? [mark(cut.cutSec + cut.padSec, open.place, open.time)] : []),
      ...map.places.filter((p) => p.at >= cut.resumeSec).map((p) => mark(p.at + offset, p.place, p.time)),
    ];
  }
  return out;
};

/**
 * The ffmpeg filter that makes the looped sound from the song's ([0:a] in, [o] out): a hand cut fades out, pads and
 * fades in as measured; a cut from the map cross-fades over CROSSFADE seconds centred on the join, so the resume point
 * is heard exactly at the cut.
 */
export const loopFilter = (cut: LoopCut, out = "o"): string => {
  if (cut.fadeOut !== undefined || cut.fadeIn !== undefined) {
    const fadeOut = cut.fadeOut ?? 0.02;
    return [
      `[0:a]atrim=0:${cut.cutSec},afade=t=out:st=${(cut.cutSec - fadeOut).toFixed(3)}:d=${fadeOut},apad=pad_dur=${cut.padSec}[la]`,
      `[0:a]atrim=start=${cut.resumeSec},asetpts=PTS-STARTPTS,afade=t=in:d=${cut.fadeIn ?? 0.02}[lb]`,
      `[la][lb]concat=n=2:v=0:a=1[${out}]`,
    ].join(";");
  }
  const half = CROSSFADE / 2;
  return [
    `[0:a]atrim=0:${(cut.cutSec + half).toFixed(4)},asetpts=PTS-STARTPTS${cut.padSec ? `,apad=pad_dur=${cut.padSec}` : ""}[la]`,
    `[0:a]atrim=start=${(cut.resumeSec - half).toFixed(4)},asetpts=PTS-STARTPTS[lb]`,
    `[la][lb]acrossfade=d=${CROSSFADE}:c1=tri:c2=tri[${out}]`,
  ].join(";");
};
