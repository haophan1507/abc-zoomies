// Which song plays with which letter set, staged by which choreography.
// Each pairing becomes the composition `Song-<song>-<set>`.
import { songMapSchema, type SongMap } from "../engine/song/types";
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
  return { map: EMPTY, problem: `src/songs/${id}.json: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
};

export const PAIRINGS: Pairing[] = [
  { song: "zoomies-theme", ...loadMap("zoomies-theme", zoomiesTheme), set: "sticker", choreo: "mix" },
  { song: "zoomies-song", ...loadMap("zoomies-song", zoomiesSong), set: "zoomies", choreo: "mix" },
];
