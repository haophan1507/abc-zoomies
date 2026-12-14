// What a video is made of (its recipe), and the rule that keeps a new video from being a re-skin of a recent one. Pure.
import type { SongMap } from "../engine/song/types.ts";

/** compare with the `recent` newest videos; differ in `minLayers` layers, one of them format or content; content differs from `minWords` words on */
export const RULE = { recent: 5, minLayers: 3, minWords: 9 } as const;

export type Layer = "format" | "content" | "world" | "cast" | "choreo";
export const LAYERS: Layer[] = ["format", "content", "world", "cast", "choreo"];

/** words = the 26 words on screen, A→Z; backdrop + places = the world; set = the cast */
export type Recipe = { id: string; date: string; file: string; song: string; format: string; words: string[]; backdrop: string; places: string[]; set: string; choreo: string };

const A = "A".charCodeAt(0);
const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** 26 words A→Z, lower case, letters and digits only: the first `letter` line of each letter that has a word, else the set's own word */
export const wordsOf = (map: SongMap, setWords: string[]): string[] => {
  const sung: (string | undefined)[] = [];
  for (const l of map.lines) {
    if (l.kind !== "letter" || !l.word) continue;
    const i = l.letter.charCodeAt(0) - A;
    sung[i] ??= l.word;
  }
  return Array.from({ length: 26 }, (_, i) => clean(sung[i] ?? setWords[i] ?? ""));
};

export const recipeOf = (a: { song: string; set: string; choreo: string; map: SongMap; setWords: string[]; setPlaces: string[]; file: string; date: string }): Recipe => {
  const places: string[] = [];
  for (const m of a.map.places ?? []) if (a.setPlaces.includes(m.place) && !places.includes(m.place)) places.push(m.place);
  return { id: `${a.song}/${a.set}`, date: a.date, file: a.file, song: a.song, format: "song-az", words: wordsOf(a.map, a.setWords), backdrop: a.set, places, set: a.set, choreo: a.choreo };
};

export type Cmp = { differs: Record<Layer, boolean>; wordsDiff: number; count: number; ok: boolean };

export const compare = (next: Recipe, old: Recipe): Cmp => {
  // cleaned here too: ledger lines can be typed by hand
  let wordsDiff = 0;
  for (let i = 0; i < 26; i++) if (clean(next.words[i] ?? "") !== clean(old.words[i] ?? "")) wordsDiff++;
  const differs: Record<Layer, boolean> = {
    format: next.format !== old.format,
    content: wordsDiff >= RULE.minWords,
    world: next.backdrop !== old.backdrop || next.places.join("|") !== old.places.join("|"),
    cast: next.set !== old.set,
    choreo: next.choreo !== old.choreo,
  };
  const count = LAYERS.filter((l) => differs[l]).length;
  return { differs, wordsDiff, count, ok: count >= RULE.minLayers && (differs.format || differs.content) };
};

export type Judgement = { rows: { old: Recipe; cmp: Cmp }[]; ok: boolean; sameSong: Recipe[] };

/** against the last RULE.recent entries of `ledger` (oldest first) other than the video's own earlier export */
export const judge = (next: Recipe, ledger: Recipe[]): Judgement => {
  const recent = ledger.filter((r) => r.id !== next.id).slice(-RULE.recent);
  const rows = recent.map((old) => ({ old, cmp: compare(next, old) }));
  return { rows, ok: rows.every((r) => r.cmp.ok), sameSong: recent.filter((r) => r.song === next.song) };
};
