// The song format on the command line: checks before a render, the set that suits a song, and the import step of `make`.
import { WORD_DIR, wordKey } from "../../kit/wordKey.ts";
import type { FormatCli } from "../cliTypes.ts";
import { CHOREOS } from "./choreo.ts";
import { ALLOW_MISSING, renderGate, reviewProblems, wordMismatches } from "./import/check.ts";
import { pickSet } from "./import/fit.ts";
import { relyricApply, relyricPrompt } from "./relyric.ts";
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

/**
 * the pictures of the words a song sings (public/words, or public/words/local for this machine's). A sung word without
 * one gives the path its .svg would have: it counts from when the app took that picture away, if it did (a video made
 * before still shows it).
 */
const wordAssets = (map: SongMap, index: Record<string, string>): string[] => {
  const files = new Set<string>();
  for (const l of map.lines) {
    const key = l.kind === "letter" && l.word ? wordKey(l.word) : null;
    if (key) files.add(`public/${WORD_DIR}/${Object.hasOwn(index, key) ? index[key].split("?")[0] : `${key}.svg`}`);
  }
  return [...files];
};

const badChoreo = (id: string | undefined) => (id !== undefined && !CHOREOS[id] ? [`không có bộ biên đạo "${id}". Đang có: ${Object.keys(CHOREOS).join(", ")}`] : []);

/** a song map as a file: two-space JSON, each recited letter on one line ({ "letter": "A", "at": 0.5 }) */
export const stringifySong = (map: SongMap) =>
  JSON.stringify(map, null, 2).replace(/\{\n\s+"letter": "(.)",\n\s+"at": ([0-9.]+)\n\s+\}/g, '{ "letter": "$1", "at": $2 }') + "\n";

export const songCli: FormatCli<SongMap> = {
  id: "song",
  title: "Bài hát A→Z",
  words: { script: "bài hát", short: "bài", newScript: "thêm bài hát", review: "soát lời", line: "câu", content: "lời", machine: "máy nghe" },
  schema: songMapSchema,
  checkFlags: (flags) => badChoreo(flags.opt("--choreo")),
  scriptsDir: "src/formats/song/songs",
  // what scripts/song/import.mjs writes with a map
  scriptFiles: (id) => [`public/songs/${id}.mp3`, `../sets-src/songs/${id}/`],
  flags: [
    {
      name: "--choreo",
      valued: true,
      help: `bộ biên đạo: ${Object.keys(CHOREOS).join(", ")} (mặc định: của cặp ghép, không có thì mix)`,
      label: "Kiểu dàn cảnh",
      choices: Object.values(CHOREOS).map((c) => ({ value: c.id, label: c.label, hint: c.hint })),
    },
    { name: "--allow-missing", valued: false, help: ALLOW_MISSING },
  ],
  defaultOptions: (scriptId, set, flags) => ({ choreo: flags.opt("--choreo") ?? choreoFor(scriptId, set) }),
  gate: ({ script, scriptId, set, draft, flags, plain }) => {
    const bad = badChoreo(flags.opt("--choreo") ?? choreoFor(scriptId, set.id));
    if (bad.length) return { ok: false, messages: bad.map((m) => (plain ? `${m[0].toUpperCase()}${m.slice(1)}.` : `LỖI: ${m}`)) };
    const gate = renderGate(script, draft, flags.flag("--allow-missing"), plain);
    // a picture set was drawn for fixed words: say where the song sings something else
    const diff = set.words ? wordMismatches(script, set.words) : [];
    if (plain) return { ok: gate.ok, messages: gate.messages, warnings: [...(gate.warnings ?? []), ...(diff.length ? [`Từ trong bài khác hình của bộ chữ ${set.title} — ${diff.join("; ")}.`] : [])] };
    const words = `Cảnh báo: từ trong bài khác hình của bộ chữ ${set.id} — ${diff.join("; ")}`;
    return { ok: gate.ok, messages: [...gate.messages, ...(diff.length ? [words] : [])] };
  },
  review: { pending: (script) => script.lines.filter((l) => l.status === "guess").length, problems: reviewProblems },
  assists: [
    {
      id: "relyric",
      label: "Khớp lại lời",
      sends: "Gửi cho Claude: lời bạn dán và các câu của bài cùng giờ của chúng.",
      inputLabel: "Lời đúng của bài",
      prompt: relyricPrompt,
      apply: relyricApply,
    },
  ],
  assets: wordAssets,
  stringify: stringifySong,
  listen: (map) => (map.audio ? { file: map.audio, seconds: map.endSec } : null),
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
    source: { accept: [".mp3", ".wav", ".m4a"], label: "file nhạc", hint: "Chọn một file nhỏ hơn, ví dụ bản mp3 của bài." },
    text: {
      flag: "--lyrics",
      label: "Lời bài hát",
      hint: "Có lời thì bản đồ đúng hơn nhiều: lời cho biết hát gì, máy chỉ nghe xem hát lúc nào. Lần đầu thêm bài, máy phải tải bộ nghe khoảng 590 MB nên sẽ lâu hơn.",
      placeholder: "Dán lời bài hát vào đây, mỗi câu một dòng.",
    },
    steps: "nghe bài, dò nhịp",
  },
};
