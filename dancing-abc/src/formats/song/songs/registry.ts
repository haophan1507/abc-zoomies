// The song maps that ship with the project, joined with the pairings of pairings.ts.
// A new song: import its map here, add it to MAPS, and name a pairing for it in pairings.ts.
import { songMapSchema, type SongMap } from "../types";
import { PAIRING_ROWS } from "./pairings";
import zoomiesSingItX2 from "./zoomies-sing-it-x2.json";
import zoomiesSong from "./zoomies-song.json";
import zoomiesTheme from "./zoomies-theme.json";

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
  "zoomies-theme": zoomiesTheme,
  "zoomies-song": zoomiesSong,
  "zoomies-sing-it-x2": zoomiesSingItX2,
};

export const PAIRINGS: Pairing[] = PAIRING_ROWS.map((row) => {
  if (!(row.song in MAPS)) throw new Error(`songs/pairings.ts: bài "${row.song}" chưa có trong MAPS của songs/registry.ts`);
  return { ...row, ...loadMap(row.song, MAPS[row.song]) };
});
