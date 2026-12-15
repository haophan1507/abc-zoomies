// Shot planner: a song map + a choreography -> the list of scenes to draw, in beats. Pure (no React).
import type { MoveDef } from "../../kit/moves";
import type { Choreo, ShotKind } from "./choreo";
import type { SongLine, SongMap } from "./types";

export type Shot = {
  /** `${kind}-${n}`, unique within the video */
  id: string;
  kind: ShotKind;
  /** scene style name, looked up in scenes/registry.ts */
  scene: string;
  start: number;
  beats: number;
  /** letters taking part (0–25) */
  ids: number[];
  /** recite: beat (from start) each letter name is sung */
  calls: { i: number; at: number }[];
  letter?: number;
  word?: string;
  hi?: number;
  text?: string;
  status?: "guess" | "edited";
  /** named moments of the line, in beats from the shot start */
  cues?: Record<string, number>;
  /** short text shown as the shot starts */
  card?: string;
  /** letter shots: how many letter lines this letter had before this one (0 = its first) */
  round?: number;
  /** first shot of a song with no room for an intro: the title rides on top of it */
  titleBanner?: boolean;
  /** beat (from start) the goodbye text pops */
  goodbyeAt?: number;
  /** letter shots: the move the character acts out (the line's own, or one the options add; absent = as the scene does) */
  move?: MoveDef;
};

const ALL = Array.from({ length: 26 }, (_, i) => i);
const idx = (letter: string) => letter.charCodeAt(0) - 65;
const MIN_GROUP = 4;
/** the shortest a letter line may last, in beats (validateSong) */
export const MIN_LETTER = 2;
const MIN_INTRO = 4;
const MAX_GROUP_IDS = 9;
const LONG_FINALE = 16;
/** a letter shows this many beats before its line (it falls in) and after it (it finishes leaving) */
const LETTER_LEAD = 0.5;
const LETTER_TAIL = 0.35;
export const EPS = 1e-6;

export const beatOf = (map: SongMap, sec: number) => ((sec - map.firstBeatSec) * map.bpm) / 60;
export const songDurationFrames = (map: SongMap, fps: number) => Math.ceil((map.endSec + (map.tailSec ?? 0.5)) * fps);

type Raw = { line: SongLine; start: number; end: number };

export const planShots = (map: SongMap, choreo: Choreo): Shot[] => {
  const endBeat = beatOf(map, map.endSec);
  let raw: Raw[] = map.lines.map((line, k) => ({
    line,
    start: beatOf(map, line.start),
    end: k + 1 < map.lines.length ? beatOf(map, map.lines[k + 1].start) : endBeat,
  }));

  // short group lines melt into their neighbour
  const kept: Raw[] = [];
  let pendingStart: number | null = null;
  for (const r of raw) {
    if (r.line.kind === "group" && r.end - r.start < MIN_GROUP - EPS) {
      if (kept.length) kept[kept.length - 1].end = r.end;
      else if (pendingStart === null) pendingStart = r.start;
      continue;
    }
    if (pendingStart !== null) {
      r.start = pendingStart;
      pendingStart = null;
    }
    kept.push(r);
  }
  raw = kept;

  // a tag line right after a recital ("1, 2, 3, 4, let's dance!") keeps the recital's 26 on stage
  raw = raw.filter((r, k) => {
    const prev = raw[k - 1];
    if (r.line.kind !== "group" || !prev || prev.line.kind !== "recite" || k === raw.length - 1) return true;
    prev.end = r.end;
    return false;
  });

  const shots: Shot[] = [];
  const count: Partial<Record<ShotKind, number>> = {};
  /** per letter: style index -> when it last used that style */
  const used: Record<number, number>[] = Array.from({ length: 26 }, () => ({}));
  const push = (kind: ShotKind, r: { start: number; end: number; line: SongLine | null }, extra: Partial<Shot>, rot: number) => {
    const n = count[kind] ?? 0;
    count[kind] = n + 1;
    const names = choreo[kind];
    shots.push({
      id: `${kind}-${n}`,
      kind,
      scene: r.line?.scene ?? names[rot % names.length],
      start: r.start,
      beats: r.end - r.start,
      ids: [],
      calls: [],
      ...(r.line?.status ? { status: r.line.status } : {}),
      ...(r.line?.cues ? { cues: Object.fromEntries(Object.entries(r.line.cues).map(([k, sec]) => [k, beatOf(map, sec) - r.start])) } : {}),
      ...(r.line?.card ? { card: r.line.card } : {}),
      ...extra,
    });
  };

  if (raw.length && raw[0].start >= MIN_INTRO - EPS) push("intro", { start: 0, end: raw[0].start, line: null }, {}, 0);
  let block: number[] = [];
  let lastLetterScene = "";
  const rounds = new Array<number>(26).fill(0);
  const groupMax = choreo.groupMax ?? MAX_GROUP_IDS;
  /** letters of the letter lines right after line k, in sung order, up to the next line of another kind */
  const upcoming = (k: number) => {
    const out: number[] = [];
    for (let j = k + 1; j < raw.length; j++) {
      const l = raw[j].line;
      if (l.kind !== "letter") break;
      const i = idx(l.letter);
      if (!out.includes(i)) out.push(i);
    }
    return out.slice(0, groupMax);
  };
  raw.forEach((r, k) => {
    const { line } = r;
    if (line.kind === "recite") {
      block = [];
      push(
        "recite",
        r,
        { ids: ALL, calls: line.letters.map((l) => ({ i: idx(l.letter), at: beatOf(map, l.at) - r.start })) },
        count.recite ?? 0,
      );
    } else if (line.kind === "letter") {
      const i = idx(line.letter);
      block = [...block.filter((x) => x !== i), i];
      // each letter takes the style it has gone longest without (A starts on the 1st, B on the 2nd, …),
      // skipping the one the letter before it just used, so two letters in a row never look the same
      const names = choreo.letter;
      const age = (k: number) => used[i][k] ?? -names.length + ((k - i + 26 * names.length) % names.length);
      const order = names.map((_, k) => k).sort((x, y) => age(x) - age(y));
      const rot = order.find((k) => names.length === 1 || names[k] !== lastLetterScene) ?? order[0];
      push("letter", r, { ids: [i], letter: i, word: line.word, hi: line.hi, text: line.text, round: rounds[i]++, ...(line.move ? { move: line.move } : {}) }, rot);
      lastLetterScene = shots[shots.length - 1].scene;
      used[i][rot] = shots.length;
    } else if (k === raw.length - 1) {
      // only a shared line that closes the song is the finale: a finale never leaves the stage
      const beats = r.end - r.start;
      push("finale", r, { ids: ALL, text: line.text, goodbyeAt: beats < LONG_FINALE ? beats * 0.4 : beats - 3.1 }, count.finale ?? 0);
    } else {
      const ids = choreo.groupIds === "upcoming" ? upcoming(k) : block.slice(-groupMax);
      push("group", r, { ids: ids.length ? ids : ALL, text: line.text }, count.group ?? 0);
      block = [];
    }
  });

  const first = shots[0];
  if (first && first.kind !== "intro") first.titleBanner = true;
  const last = shots[shots.length - 1];
  if (last && last.kind === "letter") last.goodbyeAt = Math.max(0, last.beats - 4);
  return shots;
};

/** A line from its start to `end` has a length to judge (any other is reported as another mistake). */
export const lasts = (map: SongMap, k: number, end: number): boolean => end > map.lines[k].start || (end === map.lines[k].start && k + 1 < map.lines.length);

export const validateSong = (map: SongMap): { errors: string[]; warnings: string[]; missing: string[] } => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const have = new Set<string>();
  map.lines.forEach((l, k) => {
    const at = `${l.start.toFixed(1)}s`;
    const end = k + 1 < map.lines.length ? map.lines[k + 1].start : map.endSec;
    if (k && l.start < map.lines[k - 1].start) errors.push(`câu ở ${at} bắt đầu trước câu ngay trên nó (start phải tăng dần)`);
    // a letter named in a row ("L, M, N, O, P") is sung and comes on stage there: the song has it
    if (l.kind === "recite") for (const r of l.letters) if (/^[A-Z]$/.test(r.letter)) have.add(r.letter);
    if (l.kind !== "letter") return;
    if (!/^[A-Z]$/.test(l.letter)) {
      errors.push(`câu ở ${at}: "${l.letter}" không phải một chữ A–Z`);
      return;
    }
    have.add(l.letter);
    const beats = ((end - l.start) * map.bpm) / 60;
    // (a line that ends before it starts is the wrong-order mistake, reported on the line below it;
    // a last line that ends as it starts is the endSec mistake below; one the next line starts with lasts 0 beats)
    if (lasts(map, k, end) && beats < MIN_LETTER - EPS) errors.push(`chữ ${l.letter} ở ${at} quá ngắn (${beats.toFixed(1)} phách, tối thiểu ${MIN_LETTER})`);
  });
  const lastStart = map.lines.length ? map.lines[map.lines.length - 1].start : 0;
  if (map.endSec <= lastStart) errors.push(`endSec ${map.endSec} phải sau câu cuối (${lastStart}s)`);
  const guesses = map.lines.filter((l) => l.status === "guess").length;
  if (guesses) warnings.push(`${guesses} guessed line${guesses > 1 ? "s" : ""}`);
  const missing = ALL.map((i) => String.fromCharCode(65 + i)).filter((c) => !have.has(c));
  if (missing.length) warnings.push(`no letter line for ${missing.join(", ")}`);
  return { errors, warnings, missing };
};

/** Shots on screen at `beat`, each with t = beats since its start. */
export const shotsAt = (shots: Shot[], beat: number): { shot: Shot; t: number }[] => {
  const out: { shot: Shot; t: number }[] = [];
  for (const shot of shots) {
    const lead = shot.kind === "letter" || shot.kind === "recite" ? LETTER_LEAD : 0;
    const tail = shot.kind === "letter" ? LETTER_TAIL : 0;
    const from = shot.kind === "intro" ? -Infinity : shot.start - lead;
    const to = shot.kind === "finale" ? Infinity : shot.start + shot.beats + tail;
    if (beat >= from && beat < to) out.push({ shot, t: beat - shot.start });
  }
  return out;
};

/** For each letter: the beat its first letter line ends (null = it never gets one). */
export const firstDoneBeat = (shots: Shot[]): (number | null)[] => {
  const out = new Array<number | null>(26).fill(null);
  for (const s of shots) if (s.kind === "letter" && s.letter !== undefined && out[s.letter] === null) out[s.letter] = s.start + s.beats;
  return out;
};
