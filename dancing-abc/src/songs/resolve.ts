// Any song with any letter set: the props of the `Song` composition, and what they resolve to.
// The render command passes these props, so a new song or pairing needs no code change.
import { z } from "zod";
import { CHOREOS, type Choreo } from "../engine/song/choreo";
import { songMapSchema, type SongMap } from "../engine/song/types";
import type { SetDef } from "../engine/types";
import { SETS } from "../sets/registry";

export const anySongSchema = z.object({
  map: songMapSchema,
  /** letter set id, e.g. "sticker" */
  set: z.string(),
  /** choreography id, e.g. "mix" */
  choreo: z.string(),
  /** Studio only: show the song line that is playing (guessed lines in red) */
  showCues: z.boolean(),
});
export type AnySongProps = z.infer<typeof anySongSchema>;

export const resolveSong = (p: AnySongProps): { set: SetDef; choreo: Choreo } => {
  const set = SETS.find((s) => s.id === p.set);
  if (!set) throw new Error(`không có bộ chữ "${p.set}". Các bộ đang có: ${SETS.map((s) => s.id).join(", ")}`);
  const choreo = CHOREOS[p.choreo];
  if (!choreo) throw new Error(`không có bộ biên đạo "${p.choreo}". Đang có: ${Object.keys(CHOREOS).join(", ")}`);
  return { set, choreo };
};

/** Props for one render; a hand-edited map with a bad field is refused here, with the path of that field. */
export const songProps = (map: unknown, set: string, choreo: string): AnySongProps => {
  const r = songMapSchema.safeParse(map);
  if (!r.success) throw new Error(`bản đồ bài hát sai: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  const props = { map: r.data as SongMap, set, choreo, showCues: false };
  resolveSong(props);
  return props;
};
