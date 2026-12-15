// The song format on the command line: checks before a render, the set that suits a song, and the import step of `make`.
import { WORD_DIR, wordKey } from "../../kit/wordKey.ts";
import type { FlagDef, Flags, FormatCli } from "../cliTypes.ts";
import { CHOREOS, type ShotKind } from "./choreo.ts";
import { ALLOW_MISSING, renderGate, reviewProblems, wordMismatches } from "./import/check.ts";
import { pickSet } from "./import/fit.ts";
import { KINDS, optionProblems, parseScenes, PLACES, PLAIN, STYLES, TIMES, type SongOptions } from "./options.ts";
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

/** the song options besides the choreography that the flags give (options.ts); absent flags give nothing */
const flagOptions = (flags: Flags): Omit<SongOptions, "choreo"> => {
  const read = parseScenes(flags.opt("--scenes") ?? "");
  const scenes = "scenes" in read && Object.keys(read.scenes).length ? read.scenes : undefined;
  const time = flags.opt("--time") as SongOptions["time"];
  return {
    ...(scenes ? { scenes } : {}),
    ...(flags.opt("--place") ? { place: flags.opt("--place") } : {}),
    ...(time ? { time } : {}),
    ...(flags.flag("--no-word-card") ? { wordCard: false } : {}),
    ...(flags.flag("--no-strip") ? { strip: false } : {}),
    ...(flags.flag("--lyric-line") ? { lyric: true } : {}),
  };
};
/** what is wrong with the song's flags, in words */
const badFlags = (flags: Flags, choreo: string | undefined) => {
  const read = parseScenes(flags.opt("--scenes") ?? "");
  return [...badChoreo(choreo), ...("problem" in read ? [read.problem] : []), ...optionProblems(flagOptions(flags))];
};

const KIND_LABELS: Record<ShotKind, { label: string; hint: string }> = {
  intro: { label: "Mở đầu", hint: "Khi bài chưa hát ngay: phần nhạc dạo." },
  recite: { label: "Đọc tên các chữ", hint: "Câu đọc liền tên nhiều chữ (A, B, C…)." },
  letter: { label: "Mỗi chữ", hint: "Câu hát về một chữ." },
  group: { label: "Câu hát chung", hint: "Câu không thuộc riêng chữ nào." },
  finale: { label: "Kết", hint: "Câu hát cuối bài." },
};
const image = (kind: ShotKind, style: string) => `choices/song/${kind}-${style}.jpg`;

/** the song's options as the app's page offers them, after the choreography: under "Tuỳ chỉnh" */
const MORE_FLAGS: FlagDef[] = [
  {
    name: "--scenes",
    valued: true,
    help: `kiểu cảnh thay cho của bộ biên đạo, ví dụ letter:drop+balloon,group:circle (loại câu: ${KINDS.join(", ")})`,
    label: "Kiểu cảnh",
    hint: "Chọn một hay nhiều kiểu cho mỗi loại câu; nhiều kiểu thì thay phiên nhau.",
    more: true,
    presetOf: "--choreo",
    parts: KINDS.map((kind) => ({
      key: kind,
      ...KIND_LABELS[kind],
      choices: STYLES[kind].map((st) => ({ value: st.id, label: st.label, hint: st.hint, image: image(kind, st.id) })),
      ...(kind === "intro" ? { toggle: { label: "Đếm ngược mở đầu", hint: "Số 3-2-1 rồi \"GO!\" ở phần nhạc dạo.", on: ["countdown"], off: ["title"] } } : {}),
    })),
  },
  {
    name: "--place",
    valued: true,
    help: `nơi chốn của nền: ${[PLAIN, ...PLACES.map((p) => p.id)].join(", ")} (mặc định: theo bài)`,
    label: "Nơi chốn",
    hint: "Hiện chỉ bộ chữ Zoomies vẽ được nơi chốn; bộ khác giữ nền riêng.",
    more: true,
    choices: [{ value: PLAIN, label: "Nền riêng của bộ chữ" }, ...PLACES.map((p) => ({ value: p.id, label: p.label }))],
  },
  {
    name: "--time",
    valued: true,
    help: `buổi: ${TIMES.map((t) => t.id).join(", ")} (mặc định: theo bài)`,
    label: "Buổi",
    hint: "Bộ chữ mới vẽ ban ngày và ban đêm (chưa có hoàng hôn). Chưa chọn nơi chốn thì ban đêm ở công viên.",
    more: true,
    choices: TIMES.map((t) => ({ value: t.id, label: t.label })),
  },
  { name: "--no-word-card", valued: false, negated: true, more: true, label: "Thẻ từ minh hoạ", help: "không hiện thẻ từ và hình của từ cạnh chữ" },
  { name: "--no-strip", valued: false, negated: true, more: true, label: "Dải chữ A–Z phía trên", help: "không hiện dải 26 chữ phía trên" },
  { name: "--lyric-line", valued: false, more: true, label: "Dòng lời hát", help: "hiện câu đang hát ở cuối khung (cho người lớn hát theo)" },
];

/** a song map as a file: two-space JSON, each recited letter on one line ({ "letter": "A", "at": 0.5 }) */
export const stringifySong = (map: SongMap) =>
  JSON.stringify(map, null, 2).replace(/\{\n\s+"letter": "(.)",\n\s+"at": ([0-9.]+)\n\s+\}/g, '{ "letter": "$1", "at": $2 }') + "\n";

export const songCli: FormatCli<SongMap> = {
  id: "song",
  title: "Bài hát A→Z",
  words: { script: "bài hát", short: "bài", newScript: "thêm bài hát", review: "soát lời", line: "câu", content: "lời", machine: "máy nghe" },
  schema: songMapSchema,
  checkFlags: (flags) => badFlags(flags, flags.opt("--choreo")),
  scriptsDir: "src/formats/song/songs",
  // what scripts/song/import.mjs writes with a map
  scriptFiles: (id) => [`public/songs/${id}.mp3`, `../sets-src/songs/${id}/`],
  flags: [
    {
      name: "--choreo",
      valued: true,
      help: `bộ biên đạo: ${Object.keys(CHOREOS).join(", ")} (mặc định: của cặp ghép, không có thì mix)`,
      label: "Kiểu dàn cảnh",
      choices: Object.values(CHOREOS).map((c) => ({ value: c.id, label: c.label, hint: c.hint, parts: Object.fromEntries(KINDS.map((k) => [k, c[k]])) })),
      fallback: "mix",
      option: "choreo",
    },
    { name: "--allow-missing", valued: false, help: ALLOW_MISSING },
    ...MORE_FLAGS,
  ],
  defaultOptions: (scriptId, set, flags) => ({ choreo: flags.opt("--choreo") ?? choreoFor(scriptId, set), ...flagOptions(flags) }),
  gate: ({ script, scriptId, set, draft, flags, plain }) => {
    const bad = badFlags(flags, flags.opt("--choreo") ?? choreoFor(scriptId, set.id));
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
  claude: {
    hints: {
      script: ["Làm bài này nhanh hơn", "Hát hai lượt", "Ghép hai bài"],
      // what the drafts' step cannot do with its buttons (choosing and mixing styles, the backdrop, what shows: "Tuỳ chỉnh")
      draft: ["Vẽ thêm một kiểu cảnh mới", "Cho chữ … một hoạt cảnh riêng"],
    },
    map: [
      "Dạng bài hát (song): một bài trên đĩa là bản đồ src/formats/song/songs/<id>.json (câu nào hát lúc nào, chữ nào, từ nào; kiểu ở src/formats/song/types.ts), tiếng public/songs/<id>.mp3 và lời, bản nghe ở ../sets-src/songs/<id>/. Ứng dụng tự liệt kê mọi bản đồ trong thư mục songs/ (trừ *.new.json): một bản đồ mới có tiếng của nó là một bài mới ở bước chọn bài. Bài đi kèm dự án còn được khai trong songs/registry.ts (MAPS) và một cặp ghép trong songs/pairings.ts để xem trong Studio.",
      "Nhập bài từ file nhạc: scripts/song/import.mjs (npm run song -- <file.mp3> --id <id> --lyrics <file lời>); phần nghe, dò nhịp và dò lời ở src/formats/song/import/.",
      "Biến thể của một bài (hát hai lượt, nhanh hơn, ghép hai bài) là một bài mới với id mới, làm từ bài cũ bằng lệnh npm run loop -- <id> (scripts/song/loop.mjs): lệnh đó hiện chỉ làm bản hát hai lượt (ghi <id>-x2.mp3 và <id>-x2.json; điểm cắt của từng bài nằm trong CUTS, bài chưa có thì phải nghe/đo rồi thêm; cách nối bản đồ ở src/formats/song/import/loop.ts). Muốn nhanh hơn hay ghép bài thì thêm vào chính lệnh đó (ffmpeg atempo để đổi tốc độ, concat để nối) và đổi mọi mốc giây của bản đồ theo (start, at, cues, places, firstBeatSec, endSec; bpm nhân theo tốc độ; bài sau của một lần ghép cộng thêm độ dài bài trước), rồi chạy nó: không thêm được lệnh npm mới vì package.json không sửa được.",
      "Kiểu dàn cảnh (bộ biên đạo) ở src/formats/song/choreo.ts: mỗi mục của CHOREOS có id, label và hint (trang hiện hai chữ này) và các kiểu cảnh cho từng loại câu (intro, recite, letter, group, finale). Kiểu cảnh là các file trong src/formats/song/scenes/ (mỗi file một component nhận { shot, t }), đăng ký trong scenes/registry.ts. Thêm kiểu dàn cảnh = một mục mới trong CHOREOS (dùng kiểu cảnh có sẵn, hoặc cảnh mới đã đăng ký); trang tự có thêm lựa chọn đó.",
      "Người dùng tự chọn được trên trang, không cần sửa mã (nút \"Tuỳ chỉnh\" ở bước Bản nháp và ở trang video): kiểu dàn cảnh, một hay nhiều kiểu cảnh cho từng loại câu (--scenes), nơi chốn (--place) và buổi ngày/đêm (--time) của nền (chỉ bộ vẽ được nơi chốn mới đổi), tắt thẻ từ (--no-word-card) hay dải chữ A–Z (--no-strip), bật dòng lời hát (--lyric-line), đếm ngược mở đầu. Các tuỳ chọn này ở src/formats/song/options.ts và MORE_FLAGS trong cli.ts. Một kiểu cảnh mới: file cảnh trong scenes/, một dòng trong scenes/registry.ts, một mục trong STYLES của options.ts và ảnh nhỏ public/choices/song/<loại>-<kiểu>.jpg (320×180).",
      "Hoạt cảnh riêng cho một chữ: động tác theo lời là `move` của chữ đó trong set.ts của bộ chữ (xem src/sets/zoomies/set.ts) và các cảnh act* (scenes/ActLetter.tsx); một câu của bản đồ có thể ép kiểu cảnh bằng \"scene\".",
    ],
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
