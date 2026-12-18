// The song format: an alphabet song video. Its script is a song map (what is sung when), made from an mp3 by
// `npm run make -- song <file.mp3>` and hand-editable; a choreography says which scene styles stage the lines.
import { z } from "zod";
import type { Format } from "../types";
import { CHOREOS } from "./choreo";
import { optionProblems, type SongOptions } from "./options";
import { songProblems, wordMismatches } from "./import/check";
import { songDurationFrames } from "./plan";
import { MAPS, PAIRINGS } from "./songs/registry";
import { SongVideo } from "./SongVideo";
import { SongThumbnail } from "./Thumbnail";
import { songMapSchema, type SongMap } from "./types";

const choreoOf = (id: string) => {
  const c = CHOREOS[id];
  if (!c) throw new Error(`không có bộ biên đạo "${id}". Đang có: ${Object.keys(CHOREOS).join(", ")}`);
  return c;
};

export const song: Format<SongMap, SongOptions> = {
  id: "song",
  title: "bài hát A→Z",
  schema: songMapSchema,
  options: z.object({
    choreo: z.string(),
    scenes: z.partialRecord(z.enum(["intro", "recite", "letter", "group", "finale"]), z.array(z.string())).optional(),
    place: z.string().optional(),
    time: z.enum(["day", "night", "sunset"]).optional(),
    wordCard: z.boolean().optional(),
    strip: z.boolean().optional(),
    lyric: z.boolean().optional(),
    mix: z.object({ sets: z.array(z.string()), seed: z.number().int().min(0) }).optional(),
    moves: z.enum(["auto"]).optional(),
    cycle: z.boolean().optional(),
    pictures: z.string().optional(),
  }),
  defaultOptions: { choreo: "mix" },
  sample: { audio: "", bpm: 120, firstBeatSec: 0, endSec: 4, lines: [] },
  // (the sample has no lines, so it opens with the banner "chưa có câu nào": it is a placeholder, not a video)
  problems: songProblems,
  // sprite art is drawn for the set's own words: say where the song sings something else
  warnings: (map, set) => {
    if (set.character.kind !== "sprite") return [];
    const diff = wordMismatches(map, set.letters.map((l) => l.word));
    return diff.length ? [`từ trong bài khác hình của bộ chữ ${set.id} — ${diff.join("; ")}`] : [];
  },
  checkOptions: (o) => {
    choreoOf(o.choreo);
    const bad = optionProblems(o);
    if (bad.length) throw new Error(bad.join("; "));
  },
  durationFrames: songDurationFrames,
  Video: ({ script, set, options, debug }) => <SongVideo set={set} map={script} choreo={choreoOf(options.choreo)} options={options} showCues={debug} />,
  Thumbnail: SongThumbnail,
  // a pairing whose map file has a bad field keeps its place: Root shows what to fix instead of the video
  library: PAIRINGS.map((p) => ({ id: p.song, script: MAPS[p.song], set: p.set, options: { choreo: p.choreo }, source: `src/formats/song/songs/${p.song}.json` })),
};
