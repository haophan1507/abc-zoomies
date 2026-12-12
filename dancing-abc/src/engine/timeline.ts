// Cue timeline: where each section of an alphabet video sits, in beats.
export type Seg = { start: number; beats: number };
export type Cues = { intro: Seg; groups: Seg[]; letters: Seg[]; finale: Seg };

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
export const DEFAULT_GROUPS: number[][] = [range(0, 6), range(7, 15), range(16, 21), range(22, 25)];

// Letter on-stage window constants (match the original ZoomiesABC).
const FALL = 0.5; // beats a letter falls in before its start
const EXIT = 0.75; // beats before the end of its segment that it springs away
const LEAVE_T = 0.6; // beats the leave animation lasts

const MIN = { letter: 2, group: 8, intro: 4, finale: 8 };
const name = (i: number) => String.fromCharCode(65 + i);

export const defaultCues = (
  groups: number[][] = DEFAULT_GROUPS,
  shape: { intro?: number; group?: number; letter?: number; finale?: number } = {},
): Cues => {
  const { intro = 8, group = 16, letter = 4, finale = 22 } = shape;
  let cursor = intro;
  const gs: Seg[] = [];
  const letters: Seg[] = [];
  for (const g of groups) {
    gs.push({ start: cursor, beats: group });
    cursor += group;
    for (const i of g) {
      letters[i] = { start: cursor, beats: letter };
      cursor += letter;
    }
  }
  return { intro: { start: 0, beats: intro }, groups: gs, letters, finale: { start: cursor, beats: finale } };
};

export const validateCues = (c: Cues, groups: number[][]): string[] => {
  const errs: string[] = [];
  if (c.letters.length !== 26 || c.letters.some((l) => !l)) errs.push("need cues for all 26 letters");
  if (c.groups.length !== groups.length) errs.push(`need ${groups.length} group cues`);
  if (errs.length) return errs;

  const seq: { label: string; seg: Seg; min: number }[] = [{ label: "intro", seg: c.intro, min: MIN.intro }];
  groups.forEach((g, gi) => {
    seq.push({ label: `group ${gi + 1}`, seg: c.groups[gi], min: MIN.group });
    for (const i of g) seq.push({ label: `letter ${name(i)}`, seg: c.letters[i], min: MIN.letter });
  });
  seq.push({ label: "finale", seg: c.finale, min: MIN.finale });

  for (const s of seq) if (s.seg.beats < s.min) errs.push(`${s.label} is too short (min ${s.min} beats)`);
  for (let k = 1; k < seq.length; k++) {
    const prev = seq[k - 1];
    const cur = seq[k];
    if (cur.seg.start < prev.seg.start + prev.seg.beats) {
      errs.push(
        cur.seg.start < prev.seg.start
          ? `${cur.label} starts before ${prev.label}`
          : `${cur.label} overlaps ${prev.label}`,
      );
    }
  }
  return errs;
};

export const cueEnd = (c: Cues) => c.finale.start + c.finale.beats;

export const timedDurationFrames = (c: Cues, bpm: number, firstBeatSec: number, fps: number) =>
  Math.ceil(firstBeatSec + (cueEnd(c) * 60) / bpm + 0.5) * fps;

export const musicCutWarning = (c: Cues, bpm: number, firstBeatSec: number, musicSec: number): string | null => {
  const endSec = firstBeatSec + (cueEnd(c) * 60) / bpm;
  return musicSec < endSec
    ? `Music ends at ${musicSec.toFixed(1)}s but the finale runs until ${endSec.toFixed(1)}s; it will be cut off.`
    : null;
};

export type Active = { kind: "intro" | "group" | "letter" | "finale"; index: number; t: number; len: number };

export const activeAt = (c: Cues, beat: number, groups: number[][]): Active[] => {
  const out: Active[] = [];
  const firstGroup = c.groups[0]?.start ?? c.finale.start;
  if (beat < firstGroup) out.push({ kind: "intro", index: 0, t: beat - c.intro.start, len: c.intro.beats });
  c.groups.forEach((g, gi) => {
    if (beat >= g.start && beat < g.start + g.beats) out.push({ kind: "group", index: gi, t: beat - g.start, len: g.beats });
  });
  for (const g of groups) {
    for (const i of g) {
      const l = c.letters[i];
      if (beat >= l.start - FALL && beat < l.start + (l.beats - EXIT) + LEAVE_T) {
        out.push({ kind: "letter", index: i, t: beat - l.start, len: l.beats });
      }
    }
  }
  if (beat >= c.finale.start) out.push({ kind: "finale", index: 0, t: beat - c.finale.start, len: c.finale.beats });
  return out;
};
