// The edits of the lyric review screen, as pure functions: each returns a new map and marks the line it touched as
// checked by a person (status "edited"). Nothing here refuses a value: the server says what is wrong with the result.
import type { LetterLine, LineBase, SongLine, SongMap } from "../types";

// times are kept to the millisecond, so ±0.1 steps do not pile up float noise
const ms = (sec: number) => Math.round(sec * 1000) / 1000;

const withLine = (map: SongMap, i: number, line: SongLine): SongMap => ({ ...map, lines: map.lines.map((l, k) => (k === i ? line : l)) });

/** the fields every kind of line has, without the ones that are undefined */
const baseOf = (l: SongLine): LineBase => {
  const { start, scene, cues, card } = l;
  return { start, ...(scene !== undefined && { scene }), ...(cues !== undefined && { cues }), ...(card !== undefined && { card }) };
};

/** sets when line i starts, then puts the lines back in order of time (equal times keep their order); index = where line i went */
export const setStart = (map: SongMap, i: number, sec: number): { map: SongMap; index: number } => {
  const l = map.lines[i];
  const start = ms(sec);
  const shift = start - l.start;
  // cues are seconds of the song too: they move with the line (as import/loop.ts shifts them), never before 0
  const cues = l.cues && Object.fromEntries(Object.entries(l.cues).map(([k, v]) => [k, Math.max(0, ms(v + shift))]));
  const shifted = { ...l, start, status: "edited" as const, ...(cues && { cues }) };
  const moved: SongLine = shifted.kind === "recite" ? { ...shifted, letters: shifted.letters.map((x) => ({ ...x, at: ms(x.at + shift) })) } : shifted;
  const lines = map.lines.map((x, k) => (k === i ? moved : x));
  // Array.prototype.sort is stable
  const sorted = [...lines].sort((a, b) => a.start - b.start);
  return { map: { ...map, lines: sorted }, index: sorted.indexOf(moved) };
};

/** a recited line keeps its kind; a line that becomes a letter line has no letter yet */
export const setKind = (map: SongMap, i: number, kind: "letter" | "group"): SongMap => {
  const l = map.lines[i];
  if (l.kind === "recite" || l.kind === kind) return map;
  const base = { ...baseOf(l), status: "edited" as const };
  return withLine(map, i, kind === "letter" ? { ...base, kind, letter: "", text: l.text } : { ...base, kind, text: l.text });
};

export const setLetter = (map: SongMap, i: number, letter: string): SongMap => {
  const l = map.lines[i];
  return l.kind === "letter" ? withLine(map, i, { ...l, letter, status: "edited" }) : map;
};

/** an empty word removes it; the highlighted letter of the old word goes with it */
export const setWord = (map: SongMap, i: number, word: string): SongMap => {
  const l = map.lines[i];
  if (l.kind !== "letter") return map;
  const next: LetterLine = { ...l, word, status: "edited" };
  delete next.hi;
  if (!word.trim()) delete next.word;
  return withLine(map, i, next);
};

export const setText = (map: SongMap, i: number, text: string): SongMap => {
  const l = map.lines[i];
  return l.kind === "recite" ? map : withLine(map, i, { ...l, text, status: "edited" });
};

/** the user says line i is right as it is */
export const confirm = (map: SongMap, i: number): SongMap => withLine(map, i, { ...map.lines[i], status: "edited" });

export const remove = (map: SongMap, i: number): SongMap => ({ ...map, lines: map.lines.filter((_, k) => k !== i) });

/** a new line that belongs to no letter, starting at sec, right after line i */
export const insertAfter = (map: SongMap, i: number, sec: number): SongMap => {
  const lines = [...map.lines];
  lines.splice(i + 1, 0, { kind: "group", start: ms(sec), text: "", status: "edited" });
  return { ...map, lines };
};

/** the second line i ends: when the next line starts, or when the song ends for the last one */
export const lineEnd = (map: SongMap, i: number): number => (i + 1 < map.lines.length ? map.lines[i + 1].start : map.endSec);
