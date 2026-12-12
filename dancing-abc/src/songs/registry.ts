// Which song plays with which letter set, staged by which choreography.
// Each pairing becomes the composition `Song-<song>-<set>`.
import { songMapSchema, type SongMap } from "../engine/song/types";
import zoomiesSong from "./zoomies-song.json";
import zoomiesTheme from "./zoomies-theme.json";

export type Pairing = { song: string; map: SongMap; set: string; choreo: string };

/** Song maps are hand-editable: a broken edit fails here, with the path of the bad field. */
const load = (id: string, json: unknown): SongMap => {
  const r = songMapSchema.safeParse(json);
  if (!r.success) throw new Error(`src/songs/${id}.json: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  return r.data;
};

export const PAIRINGS: Pairing[] = [
  { song: "zoomies-theme", map: load("zoomies-theme", zoomiesTheme), set: "sticker", choreo: "mix" },
  { song: "zoomies-song", map: load("zoomies-song", zoomiesSong), set: "chalk", choreo: "mix" },
];
