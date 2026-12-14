// The song maps that ship with the project, joined with the pairings of pairings.ts.
// A new song: import its map here, add it to MAPS, and name a pairing for it in pairings.ts.
import { songMapSchema, type SongMap } from "../types";
import { PAIRING_ROWS } from "./pairings";
import aToZAbcSong from "./a-to-z-abc-song.json";
import ourAlphabetSong from "./our-alphabet-song.json";
import singTheLetters from "./sing-the-letters.json";
import zoomiesSingIt from "./zoomies-sing-it.json";

export type Pairing = { song: string; map: SongMap; set: string; choreo: string; /** set when the map file could not be read */ problem?: string };

const EMPTY: SongMap = { audio: "", bpm: 120, firstBeatSec: 0, endSec: 4, lines: [] };

/**
 * Song maps are hand-editable. A broken edit must not take the whole Studio down:
 * the pairing keeps its place and its composition shows the path of the bad field.
 */
export const loadMap = (id: string, json: unknown): { map: SongMap; problem?: string } => {
  const r = songMapSchema.safeParse(json);
  if (r.success) return { map: r.data };
  return { map: EMPTY, problem: `src/formats/song/songs/${id}.json: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
};

/** the map files as they are on disk (unchecked) */
export const MAPS: Record<string, unknown> = {
  "a-to-z-abc-song": aToZAbcSong,
  "our-alphabet-song": ourAlphabetSong,
  "sing-the-letters": singTheLetters,
  "zoomies-sing-it": zoomiesSingIt,
};

export const PAIRINGS: Pairing[] = PAIRING_ROWS.map((row) => {
  if (!(row.song in MAPS)) throw new Error(`songs/pairings.ts: bài "${row.song}" chưa có trong MAPS của songs/registry.ts`);
  return { ...row, ...loadMap(row.song, MAPS[row.song]) };
});
