// The song format on the command line: checks before a render, the set that suits a song, and the import step of `make`.
import type { FormatCli } from "../cliTypes.ts";
import { CHOREOS } from "./choreo.ts";
import { renderGate, wordMismatches } from "./import/check.ts";
import { pickSet } from "./import/fit.ts";
import { PAIRING_ROWS } from "./songs/pairings.ts";
import { songMapSchema, type SongMap } from "./types.ts";

/** song id: lower case latin letters, digits and dashes */
export const songIdOf = (name: string) =>
  name
    .replace(/^.*[\\/]/, "")
    .replace(/\.[^.]*$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** the choreography a song is staged by with a set: the one of their pairing, else "mix" */
export const choreoFor = (song: string, set: string) => PAIRING_ROWS.find((p) => p.song === song && p.set === set)?.choreo ?? "mix";

const badChoreo = (id: string | undefined) => (id !== undefined && !CHOREOS[id] ? [`không có bộ biên đạo "${id}". Đang có: ${Object.keys(CHOREOS).join(", ")}`] : []);

export const songCli: FormatCli<SongMap> = {
  id: "song",
  schema: songMapSchema,
  checkFlags: (flags) => badChoreo(flags.opt("--choreo")),
  scriptsDir: "src/formats/song/songs",
  flags: [
    { name: "--choreo", valued: true, help: `bộ biên đạo: ${Object.keys(CHOREOS).join(", ")} (mặc định: của cặp ghép, không có thì mix)` },
    { name: "--allow-missing", valued: false, help: "cho xuất bản 1080p dù bài không hát đủ 26 chữ" },
  ],
  defaultOptions: (scriptId, set, flags) => ({ choreo: flags.opt("--choreo") ?? choreoFor(scriptId, set) }),
  gate: ({ script, scriptId, set, draft, flags }) => {
    const bad = badChoreo(flags.opt("--choreo") ?? choreoFor(scriptId, set.id));
    if (bad.length) return { ok: false, messages: bad.map((m) => `LỖI: ${m}`) };
    const gate = renderGate(script, draft, flags.flag("--allow-missing"));
    // a picture set was drawn for fixed words: say where the song sings something else
    const diff = set.words ? wordMismatches(script, set.words) : [];
    return { ok: gate.ok, messages: [...gate.messages, ...(diff.length ? [`Cảnh báo: từ trong bài khác hình của bộ chữ ${set.id} — ${diff.join("; ")}`] : [])] };
  },
  pickSet,
  prepare: {
    script: "scripts/song/import.mjs",
    usage: "<file.mp3> [--lyrics <lyrics.txt>] [--id <songId>] [--force]",
    flags: [
      { name: "--lyrics", valued: true, help: "file lời bài hát" },
      { name: "--id", valued: true, help: "tên bài (mặc định: theo tên file nhạc)" },
      { name: "--force", valued: false, help: "ghi đè bản đồ bài hát đã có" },
    ],
    scriptId: (rest, flags) => (rest[0] ? songIdOf(flags.opt("--id") ?? rest[0]) || null : null),
    files: (rest, flags) => [rest[0], flags.opt("--lyrics")].filter((f): f is string => Boolean(f)),
  },
};
