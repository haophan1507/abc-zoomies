// The song format on the command line: checks before a render, the set that suits a song, and the import step of `make`.
import { WORD_DIR, WORD_FIRST, wordKey } from "../../kit/wordKey.ts";
import { pickSets } from "../../sets/mixPick.ts";
import type { FlagDef, Flags, FormatCli, SetInfo } from "../cliTypes.ts";
import { publishTitle } from "../publishTitle.ts";
import { CHOREOS, type ShotKind } from "./choreo.ts";
import { ALLOW_MISSING, renderGate, reviewProblems, wordMismatches } from "./import/check.ts";
import { pickSet } from "./import/fit.ts";
import { KINDS, MOVES, optionProblems, parseScenes, PICTURES, PLACES, PLAIN, SHARED_PLACES, STYLES, TIMES, type SongOptions } from "./options.ts";
import { relyricApply, relyricPrompt } from "./relyric.ts";
import { PAIRING_ROWS } from "./songs/pairings.ts";
import { suggestLook } from "./suggest.ts";
import { songMapSchema, type SongMap } from "./types.ts";
import { AGAIN_TEXTS, songVariant, SPEEDS, speedOf } from "./variant.ts";

/** the mixed set's id (src/sets/mixed.ts MIX_ID, scripts/lib/args.mjs MIX_ID): that module draws, so it is not imported here */
const MIX_ID = "mix";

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
 * the pictures of the words a song sings (public/words/1, or public/words/local for this machine's). A sung word without
 * one gives the path its .svg would have: it counts from when the app took that picture away, if it did (a video made
 * before still shows it).
 */
const wordAssets = (map: SongMap, index: Record<string, string>): string[] => {
  const files = new Set<string>();
  for (const l of map.lines) {
    const key = l.kind === "letter" && l.word ? wordKey(l.word) : null;
    if (key) files.add(`public/${WORD_DIR}/${Object.hasOwn(index, key) ? index[key].split("?")[0] : `${WORD_FIRST}/${key}.svg`}`);
  }
  return [...files];
};

const badSpeed = (flags: Flags) => (speedOf(flags.opt("--speed")) === null ? [`không có tốc độ "${flags.opt("--speed")}". Đang có: ${SPEEDS.map((s) => s.value).join(", ")}`] : []);
/** the song a video sings, as its options make it (variant.ts); null = the song as it is */
const variantOf = (map: SongMap, scriptId: string, flags: Flags) => songVariant(map, scriptId, flags.opt("--speed"), flags.flag("--twice"), flags.flag("--twice") ? flags.opt("--twice-text") : undefined);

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
    ...(flags.opt("--moves") ? { moves: flags.opt("--moves") as SongOptions["moves"] } : {}),
    ...(flags.flag("--place-cycle") ? { cycle: true } : {}),
    // set 1 is what a video shows anyway
    ...(flags.opt("--pictures") && flags.opt("--pictures") !== PICTURES[0].id ? { pictures: flags.opt("--pictures") } : {}),
  };
};
/** what is wrong with the song's flags, in words */
const badFlags = (flags: Flags, choreo: string | undefined) => {
  const read = parseScenes(flags.opt("--scenes") ?? "");
  return [...badChoreo(choreo), ...badSpeed(flags), ...badSeed(flags), ...("problem" in read ? [read.problem] : []), ...optionProblems(flagOptions(flags))];
};

const KIND_LABELS: Record<ShotKind, { label: string; hint: string }> = {
  intro: { label: "Mở đầu video", hint: "Lúc nhạc dạo, chưa ai hát." },
  recite: { label: "Lúc đọc liền tên các chữ", hint: "Ví dụ câu \"L, M, N, O, P\"." },
  letter: { label: "Lúc hát về một chữ", hint: "Ví dụ câu \"A is for apple\"." },
  group: { label: "Lúc hát chung", hint: "Ví dụ điệp khúc: câu hát không nhắc tới chữ nào." },
  finale: { label: "Kết video", hint: "Câu hát cuối cùng của bài." },
};
const image = (kind: ShotKind, style: string) => `choices/song/${kind}-${style}.jpg`;

/** how the song is sung: offered with the song chosen (`at: "script"`); the song itself and its review stay as they are */
const SONG_FLAGS: FlagDef[] = [
  {
    name: "--speed",
    valued: true,
    help: `tốc độ hát: ${SPEEDS.map((s) => s.value).join(", ")} (mặc định: như bài); giọng giữ nguyên, mốc và nhịp co theo`,
    label: "Tốc độ",
    hint: "Cho bài hát nhanh hơn hoặc chậm hơn. Giọng hát không bị méo.",
    at: "script",
    none: "Thường (như bài gốc)",
    choices: SPEEDS,
  },
  {
    name: "--twice",
    valued: false,
    at: "script",
    label: "Hát hai lượt",
    hint: "Bài được hát hai lần liền nhau, lần hai vào buổi tối. Giữa hai lần, màn hình hiện một dòng chữ. Video dài gấp đôi.",
    help: "hát hai lượt: hết bài thì hát lại từ câu đầu (lời chào cuối chỉ hát một lần, ở cuối)",
  },
  {
    name: "--twice-text",
    valued: true,
    at: "script",
    needs: "--twice",
    label: "Chữ giữa hai lượt",
    hint: "Dòng chữ hiện lên khi lượt hai bắt đầu. Chỉ là chữ trên màn hình, không có giọng đọc.",
    help: `hát hai lượt: dòng chữ hiện khi lượt hai bắt đầu: ${AGAIN_TEXTS.map((a) => a.value).join(", ")} (mặc định: "One more time!")`,
    none: "One more time!",
    choices: AGAIN_TEXTS,
  },
];

/**
 * the mixed set's options (a video of set "mix", src/sets/mixed.ts): offered with the sets (`at: "set"`), by the page's
 * own picker; a video of any other set never has them. Absent: every complete set, seed 0 (scripts/lib/args.mjs withMix).
 */
const MIX_FLAGS: FlagDef[] = [
  { name: "--mix-sets", valued: true, at: "set", label: "Các bộ được trộn", help: "bộ mix: các bộ chữ được trộn, cách nhau dấu phẩy (mặc định: mọi bộ đủ 26 chữ)" },
  { name: "--mix-seed", valued: true, at: "set", label: "Kiểu trộn", help: "bộ mix: số chọn cách chia chữ cho các bộ (mặc định 0); số khác, cách chia khác" },
];
const badSeed = (flags: Flags) => {
  const seed = flags.opt("--mix-seed");
  return seed !== undefined && !/^\d{1,9}$/.test(seed) ? [`--mix-seed cần một số nguyên từ 0 trở lên, không phải "${seed}"`] : [];
};
/** the mixed set's part of a video's options: only for the set "mix" */
const mixOptions = (set: string, flags: Flags): Pick<SongOptions, "mix"> =>
  set === MIX_ID ? { mix: { sets: (flags.opt("--mix-sets") ?? "").split(",").filter(Boolean), seed: Number(flags.opt("--mix-seed") ?? 0) } } : {};

/**
 * the word each letter of a mixed video was drawn for: that of the set the letter comes from ("" where that set draws
 * any word, or the mix cannot be worked out here)
 */
const mixWords = (set: SetInfo, flags: Flags): string[] => {
  const mix = mixOptions(MIX_ID, flags).mix;
  const ids = [...new Set(mix?.sets ?? [])].filter((id) => set.wordsOf && id in set.wordsOf);
  const none = new Array<string>(26).fill("");
  if (!mix || !ids.length || !Number.isSafeInteger(mix.seed)) return none;
  // only sets with all 26 letters take part in a mix (scripts/lib/args.mjs withMix)
  const pick = pickSets(ids.map(() => new Array<boolean>(26).fill(true)), mix.seed);
  return pick ? pick.map((s, i) => set.wordsOf?.[ids[s]]?.[i] ?? "") : none;
};

/** how many styles of each kind of shot a video takes when the page shares the styles out among several videos */
const SPREAD: Record<ShotKind, number> = { intro: 1, recite: 1, letter: 3, group: 2, finale: 1 };

/** the song's options as the app's page offers them, after the choreography: under "Tuỳ chỉnh" */
const MORE_FLAGS: FlagDef[] = [
  {
    name: "--scenes",
    valued: true,
    help: `kiểu cảnh thay cho của bộ biên đạo, ví dụ letter:drop+balloon,group:circle (loại câu: ${KINDS.join(", ")})`,
    label: "Kiểu cảnh",
    hint: "Chọn hình cho từng lúc trong bài. Chọn hai, ba kiểu thì video đổi qua lại giữa các kiểu đó.",
    more: true,
    presetOf: "--choreo",
    parts: KINDS.map((kind) => ({
      key: kind,
      ...KIND_LABELS[kind],
      choices: STYLES[kind].map((st) => ({ value: st.id, label: st.label, hint: st.hint, image: image(kind, st.id) })),
      ...(kind === "intro" || kind === "finale" ? { single: true } : {}),
      // several videos made together: each takes this many styles of the kind, so no two look alike
      spread: SPREAD[kind],
      ...(kind === "intro" ? { toggle: { label: "Đếm ngược mở đầu", hint: "Số 3-2-1 rồi \"GO!\" ở phần nhạc dạo.", on: ["countdown"], off: ["title"] } } : {}),
    })),
  },
  {
    name: "--place",
    valued: true,
    help: `nơi chốn của nền: ${[PLAIN, ...SHARED_PLACES.map((p) => p.id)].join(", ")} (mọi bộ chữ), ${PLACES.map((p) => p.id).join(", ")} (chỉ bộ Zoomies) (mặc định: theo bài)`,
    label: "Nơi chốn",
    hint: "Chọn nơi làm nền cho video. Các nơi không ghi \"Zoomies\" dùng được với mọi bộ chữ. Nơi có chữ \"Zoomies\" chỉ dùng được với bộ Zoomies.",
    more: true,
    spread: SHARED_PLACES.map((p) => p.id),
    choices: [
      { value: PLAIN, label: "Nền riêng của bộ chữ" },
      ...SHARED_PLACES.map((p) => ({ value: p.id, label: p.label, hint: p.hint, image: `choices/song/place-${p.id}.jpg` })),
      ...PLACES.map((p) => ({ value: p.id, label: `Zoomies: ${p.label}`, hint: "Chỉ dùng được với bộ chữ Zoomies.", image: `choices/song/place-${p.id}.jpg` })),
    ],
  },
  {
    name: "--time",
    valued: true,
    help: `buổi: ${TIMES.map((t) => t.id).join(", ")} (mặc định: theo bài)`,
    label: "Buổi",
    hint: "Trời sáng, chiều hay tối. Phải chọn một nơi chốn trước thì mới đổi được (bộ Zoomies thì không cần).",
    more: true,
    choices: TIMES.map((t) => ({ value: t.id, label: t.label })),
  },
  {
    name: "--pictures",
    valued: true,
    help: `bộ hình minh hoạ của các từ: ${PICTURES.map((p) => p.id).join(", ")} (mặc định: ${PICTURES[0].id})`,
    label: "Bộ hình minh hoạ",
    hint: "Mỗi từ trong bài có ba hình vẽ khác nhau. Chọn bộ nào thì video hiện hình của bộ đó; từ nào bộ đó chưa có hình thì hiện hình của Bộ 1.",
    more: true,
    none: `Mặc định: ${PICTURES[0].label}`,
    // several videos made together: each takes another set
    spread: PICTURES.map((p) => p.id),
    choices: PICTURES.map((p) => ({ value: p.id, label: p.label })),
  },
  { name: "--no-word-card", valued: false, negated: true, more: true, label: "Thẻ từ minh hoạ", help: "không hiện thẻ từ và hình của từ cạnh chữ" },
  { name: "--no-strip", valued: false, negated: true, more: true, label: "Dải chữ A–Z phía trên", help: "không hiện dải 26 chữ phía trên" },
  { name: "--lyric-line", valued: false, more: true, label: "Dòng lời hát", help: "hiện câu đang hát ở cuối khung (cho người lớn hát theo)" },
  {
    name: "--moves",
    valued: true,
    help: `động tác của chữ: ${MOVES.map((m) => m.id).join(", ")} (mặc định: theo bài)`,
    label: "Động tác của chữ",
    hint: "Chữ có nhảy múa khi hát tới nó hay không. \"Mặc định\": chỉ những chữ đã có sẵn động tác mới làm.",
    more: true,
    none: "Mặc định",
    choices: MOVES.map((m) => ({ value: m.id, label: m.label, hint: m.hint })),
  },
  {
    name: "--place-cycle",
    valued: false,
    more: true,
    label: "Đổi nơi theo đoạn",
    hint: "Mỗi lần tới điệp khúc, nền đổi sang nơi khác. Ví dụ: công viên, rồi bãi biển, rồi rừng cây.",
    help: "nền đổi sang nơi kế tiếp ở mỗi đoạn hát chung, bắt đầu từ --place (không có thì công viên)",
  },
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
  // a song of the project is also imported in songs/registry.ts and paired in songs/pairings.ts
  forget: { script: "scripts/song/forget.mjs" },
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
    ...SONG_FLAGS,
    ...MIX_FLAGS,
    ...MORE_FLAGS,
  ],
  derive: ({ script, scriptId, flags }) => variantOf(script, scriptId, flags),
  defaultOptions: (scriptId, set, flags) => ({ choreo: flags.opt("--choreo") ?? choreoFor(scriptId, set), ...flagOptions(flags), ...mixOptions(set, flags) }),
  gate: ({ script, scriptId, set, draft, flags, plain }) => {
    const variant = variantOf(script, scriptId, flags);
    const bad = [...badFlags(flags, flags.opt("--choreo") ?? choreoFor(scriptId, set.id)), ...(variant && "problem" in variant && !badSpeed(flags).length ? [variant.problem] : [])];
    if (bad.length) return { ok: false, messages: bad.map((m) => (plain ? `${m[0].toUpperCase()}${m.slice(1)}.` : `LỖI: ${m}`)) };
    const gate = renderGate(script, draft, flags.flag("--allow-missing"), plain);
    // a picture set was drawn for fixed words: say where the song sings something else
    const diff = set.words ? wordMismatches(script, set.words) : set.id === MIX_ID ? wordMismatches(script, mixWords(set, flags)) : [];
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
  seconds: (map) => map.endSec + (map.tailSec ?? 0.5),
  thumbnail: true,
  thumbnailFiles: ["src/formats/song/Thumbnail.tsx", "src/kit/thumb.tsx", "src/sets/thumbs.ts"],
  publish: (map, { name, set }) => {
    // the words people search come first; the song's own name, which nobody searches, comes after them
    const words = [...new Set(map.lines.flatMap((l) => (l.kind === "letter" && l.word ? [l.word] : [])))];
    return {
      title: publishTitle("ABC Song for Toddlers 🎵", `${name} | ${set}`, "Learn the Alphabet A to Z"),
      description: [
        `Sing the ABCs with ABC Zoomies! 🎵 "${name}" is an alphabet song for toddlers and preschoolers, sung and danced by the ${set} letters from A to Z.`,
        "",
        words.length >= 3
          ? `Meet a first word for every letter (${words.slice(0, 3).join(", ")} and more), say each letter name out loud and dance along.`
          : "Say each letter name out loud, clap to the beat and dance along.",
        "",
        "Great for learning the letters in order at home or at preschool circle time.",
        "",
        "#ABCSong #AlphabetSong #ToddlerLearning",
      ].join("\n"),
      tags: ["abc song", "alphabet song", "abc song for toddlers", "abc song for kids", "learn abc", "alphabet a to z", "phonics song", "nursery rhymes", "toddler learning", "preschool"],
      content: map.lines.map((l) => (l.kind === "recite" ? l.letters.map((x) => x.letter).join(" ") : l.text)).join("\n"),
    };
  },
  short: (map) => {
    const intro = map.lines.length && map.lines[0].start >= 1 ? [{ start: 0, end: map.lines[0].start, label: "Nhạc dạo đầu", opens: false as const }] : [];
    const parts = map.lines.map((l, i) => ({
      start: l.start,
      end: map.lines[i + 1]?.start ?? map.endSec,
      label: l.kind === "recite" ? l.letters.map((x) => x.letter).join(" ") : l.text,
      ...(l.kind === "group" ? {} : { letters: l.kind === "recite" ? l.letters.map((x) => x.letter) : [l.letter] }),
      // the chorus or the recited alphabet ends a verse, and so does the last line before one of them
      ...(l.kind !== "letter" || map.lines[i + 1]?.kind !== "letter" ? { closes: true as const } : {}),
    }));
    return { parts: [...intro, ...parts], first: Math.max(0, map.lines.findIndex((l) => l.kind === "letter")) + intro.length };
  },
  claude: {
    hints: {
      // what the song's step cannot do with its buttons (speed and singing twice are options there)
      script: ["Ghép hai bài thành một", "Chỗ nối của bản hát hai lượt chưa êm", "Cắt bớt nhạc dạo đầu bài"],
      // what the drafts' step cannot do with its buttons (choosing and mixing styles, the backdrop, what shows: "Tuỳ chỉnh")
      draft: ["Vẽ thêm một kiểu cảnh mới", "Cho chữ … một hoạt cảnh riêng"],
    },
    map: [
      "Dạng bài hát (song): một bài trên đĩa là bản đồ src/formats/song/songs/<id>.json (câu nào hát lúc nào, chữ nào, từ nào; kiểu ở src/formats/song/types.ts), tiếng public/songs/<id>.mp3 và lời, bản nghe ở ../sets-src/songs/<id>/. Ứng dụng tự liệt kê mọi bản đồ trong thư mục songs/ (trừ *.new.json): một bản đồ mới có tiếng của nó là một bài mới ở bước chọn bài. Bài đi kèm dự án còn được khai trong songs/registry.ts (MAPS) và một cặp ghép trong songs/pairings.ts để xem trong Studio.",
      "Nhập bài từ file nhạc: scripts/song/import.mjs (npm run song -- <file.mp3> --id <id> --lyrics <file lời>); phần nghe, dò nhịp và dò lời ở src/formats/song/import/.",
      "Tốc độ (--speed 0.85, 1.15, 1.25) và hát hai lượt (--twice) là lựa chọn của một video, người dùng tự chọn ở bước chọn bài và ở trang video, không tạo bài mới: lúc render, scripts/lib/derive.mjs làm nhạc và bản đồ biến thể từ bài gốc (cách làm ở src/formats/song/variant.ts: ffmpeg atempo giữ cao độ, mọi mốc giây chia cho tốc độ, bpm nhân theo) và giữ file nhạc ở public/variants/ (git bỏ qua; bài gốc đổi thì tự làm lại). Hai lượt: điểm cắt và điểm hát lại tự tìm từ bản đồ (autoCut trong src/formats/song/import/loop.ts: hát lại từ một phách trước câu đầu, cắt ở đầu câu chào cuối, cả hai đúng lưới phách, nối bằng một đoạn hoà tiếng ngắn); bài có điểm cắt đo bằng tai ghi trong HAND_CUTS của file đó, chỗ nối nghe chưa êm thì đo rồi thêm điểm cắt cho bài vào đó. Ghép hai bài thành một bài mới thì làm bài mới (nhạc nối bằng ffmpeg concat, bản đồ bài sau cộng thêm độ dài bài trước: start, at, cues, places, endSec), lưu vào src/formats/song/songs/<id mới>.json và public/songs/<id mới>.mp3.",
      "Kiểu dàn cảnh (bộ biên đạo) ở src/formats/song/choreo.ts: mỗi mục của CHOREOS có id, label và hint (trang hiện hai chữ này) và các kiểu cảnh cho từng loại câu (intro, recite, letter, group, finale). Kiểu cảnh là các file trong src/formats/song/scenes/ (mỗi file một component nhận { shot, t }), đăng ký trong scenes/registry.ts. Thêm kiểu dàn cảnh = một mục mới trong CHOREOS (dùng kiểu cảnh có sẵn, hoặc cảnh mới đã đăng ký); trang tự có thêm lựa chọn đó.",
      "Người dùng tự chọn được trên trang, không cần sửa mã (nút \"Tuỳ chỉnh\" ở bước Bản nháp và ở trang video): kiểu dàn cảnh, một hay nhiều kiểu cảnh cho từng loại câu (--scenes), nơi chốn (--place: 50 nơi dùng chung cho mọi bộ chữ vẽ ở src/kit/scenery/, và năm nơi riêng của bộ Zoomies) và buổi ngày/hoàng hôn/đêm (--time) của nền, đổi nơi theo đoạn hát chung (--place-cycle), tắt thẻ từ (--no-word-card) hay dải chữ A–Z (--no-strip), bật dòng lời hát (--lyric-line), đếm ngược mở đầu. Các tuỳ chọn này ở src/formats/song/options.ts và MORE_FLAGS trong cli.ts. Một kiểu cảnh mới: file cảnh trong scenes/, một dòng trong scenes/registry.ts, một mục trong STYLES của options.ts và ảnh nhỏ public/choices/song/<loại>-<kiểu>.jpg (320×180).",
      "Hoạt cảnh riêng cho một chữ: động tác theo lời là `move` của chữ đó trong set.ts của bộ chữ (xem src/sets/zoomies/set.ts) và các cảnh act* (scenes/ActLetter.tsx); một câu của bản đồ có thể ép kiểu cảnh bằng \"scene\".",
    ],
  },
  pickSet,
  suggest: (a) => suggestLook(a, choreoFor),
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
      hint: "Nên dán lời vào: máy khớp lời với nhạc đúng hơn nhiều. Lần đầu thêm bài, máy phải tải thêm khoảng 590 MB nên hơi lâu.",
      placeholder: "Dán lời bài hát vào đây, mỗi câu một dòng.",
    },
    steps: "nghe bài, dò nhịp",
  },
};
