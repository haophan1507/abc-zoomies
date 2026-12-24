// The quiz format on the command line: checks before a render, the set that suits it, and its options for the app's page.
import type { FlagDef, Flags, FormatCli, ReviewProblem } from "../cliTypes.ts";
import { publishTitle } from "../publishTitle.ts";
import { COUNTS, DEFAULT_OPTIONS, DISTRACTORS, optionProblems, REVEALS, SHARED_PLACES, TIMES, type QuizOptions } from "./options.ts";
import { quizProblems, quizScriptSchema, type QuizScript } from "./types.ts";

const COUNT_LABELS: Record<number, string> = { 3: "3 chữ (dễ)", 4: "4 chữ", 6: "6 chữ (khó)" };
const DISTRACTOR_LABELS: Record<(typeof DISTRACTORS)[number], { label: string; hint: string }> = {
  random: { label: "Chữ bất kỳ", hint: "Các chữ sai được chọn lẫn lộn." },
  alike: { label: "Chữ dễ nhầm", hint: "Ưu tiên chữ trông giống chữ đúng, ví dụ B với D hoặc P." },
};
const REVEAL_LABELS: Record<(typeof REVEALS)[number], { label: string; hint: string }> = {
  jump: { label: "Nhảy lên", hint: "Chữ đúng nhảy hai cái rồi to lên." },
  spotlight: { label: "Đèn chiếu", hint: "Màn hình tối đi, chỉ chữ đúng được chiếu sáng." },
  balloon: { label: "Bóng bay", hint: "Một quả bóng bay nhấc chữ đúng lên." },
};

/** quiz id: lower case latin letters, digits and dashes */
export const quizIdOf = (name: string) =>
  name
    .replace(/^.*[\\/]/, "")
    .replace(/\.[^.]*$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** what quizProblems says ("Câu 3: …") as the review page wants it: the round's index apart, the text without its number */
const reviewProblems = (script: QuizScript): ReviewProblem[] =>
  quizProblems(script).map((m) => {
    const n = /^Câu (\d+): (.*)$/.exec(m);
    return n ? { line: Number(n[1]) - 1, text: `${n[2][0].toUpperCase()}${n[2].slice(1)}` } : { text: m };
  });

/** a whole number from 0 up, as typed; undefined when it is not one */
const whole = (s: string | undefined) => (s !== undefined && /^\d{1,9}$/.test(s) ? Number(s) : undefined);

/** what is wrong with the quiz's flags, in words */
const badFlags = (flags: Flags): string[] => {
  const out: string[] = [];
  const count = flags.opt("--count");
  if (count !== undefined && !COUNTS.some((c) => String(c) === count)) out.push(`không có số chữ "${count}". Đang có: ${COUNTS.join(", ")}`);
  const dis = flags.opt("--distractors");
  if (dis !== undefined && !DISTRACTORS.some((d) => d === dis)) out.push(`không có kiểu chữ sai "${dis}". Đang có: ${DISTRACTORS.join(", ")}`);
  const rev = flags.opt("--reveal");
  if (rev !== undefined && !REVEALS.some((d) => d === rev)) out.push(`không có kiểu hiện đáp án "${rev}". Đang có: ${REVEALS.join(", ")}`);
  for (const name of ["--place-every", "--seed"]) {
    const v = flags.opt(name);
    if (v !== undefined && whole(v) === undefined) out.push(`${name} cần một số nguyên từ 0 trở lên, không phải "${v}"`);
  }
  return [...out, ...optionProblems({ place: flags.opt("--place"), time: flags.opt("--time") as QuizOptions["time"] })];
};

const optionsOf = (flags: Flags): QuizOptions => {
  const place = flags.opt("--place");
  const time = flags.opt("--time") as QuizOptions["time"];
  return {
    count: (Number(flags.opt("--count") ?? DEFAULT_OPTIONS.count) as QuizOptions["count"]),
    distractors: (flags.opt("--distractors") ?? DEFAULT_OPTIONS.distractors) as QuizOptions["distractors"],
    reveal: (flags.opt("--reveal") ?? DEFAULT_OPTIONS.reveal) as QuizOptions["reveal"],
    ...(place ? { place } : {}),
    ...(time ? { time } : {}),
    placeEvery: whole(flags.opt("--place-every")) ?? DEFAULT_OPTIONS.placeEvery,
    seed: whole(flags.opt("--seed")) ?? DEFAULT_OPTIONS.seed,
  };
};

const FLAGS: FlagDef[] = [
  {
    name: "--count",
    valued: true,
    help: `số chữ hiện ra mỗi câu: ${COUNTS.join(", ")} (mặc định ${DEFAULT_OPTIONS.count})`,
    label: "Số chữ mỗi câu",
    hint: "Càng nhiều chữ thì càng khó tìm.",
    fallback: String(DEFAULT_OPTIONS.count),
    option: "count",
    choices: COUNTS.map((c) => ({ value: String(c), label: COUNT_LABELS[c] })),
  },
  {
    name: "--distractors",
    valued: true,
    help: `kiểu chữ sai: ${DISTRACTORS.join(", ")} (mặc định ${DEFAULT_OPTIONS.distractors})`,
    label: "Các chữ sai",
    hint: "Chọn chữ sai lẫn lộn, hay chọn chữ trông giống chữ đúng.",
    fallback: DEFAULT_OPTIONS.distractors,
    option: "distractors",
    choices: DISTRACTORS.map((d) => ({ value: d, ...DISTRACTOR_LABELS[d] })),
  },
  {
    name: "--reveal",
    valued: true,
    help: `cách hiện đáp án: ${REVEALS.join(", ")} (mặc định ${DEFAULT_OPTIONS.reveal})`,
    label: "Cách hiện đáp án",
    hint: "Chữ đúng làm gì khi tới lúc có đáp án.",
    fallback: DEFAULT_OPTIONS.reveal,
    option: "reveal",
    spread: [...REVEALS],
    choices: REVEALS.map((d) => ({ value: d, ...REVEAL_LABELS[d] })),
  },
  {
    name: "--place",
    valued: true,
    help: `nơi chốn của nền: ${SHARED_PLACES.map((p) => p.id).join(", ")} (mặc định: nền riêng của bộ chữ)`,
    label: "Nơi chốn",
    hint: "Chọn nơi làm nền cho video.",
    more: true,
    none: "Nền riêng của bộ chữ",
    spread: SHARED_PLACES.map((p) => p.id),
    choices: SHARED_PLACES.map((p) => ({ value: p.id, label: p.label, hint: p.hint, image: `choices/song/place-${p.id}.jpg` })),
  },
  {
    name: "--time",
    valued: true,
    help: `buổi: ${TIMES.map((t) => t.id).join(", ")} (mặc định: ban ngày)`,
    label: "Buổi",
    hint: "Trời sáng, chiều hay tối.",
    more: true,
    choices: TIMES.map((t) => ({ value: t.id, label: t.label })),
  },
  {
    name: "--place-every",
    valued: true,
    help: "đổi sang nơi kế tiếp sau mỗi N câu (0 = không đổi, mặc định 0)",
    label: "Đổi nơi sau mỗi bao nhiêu câu",
    hint: "Ví dụ 2: cứ hai câu, nền đổi sang nơi khác. 0 là không đổi.",
    more: true,
  },
  {
    name: "--seed",
    valued: true,
    help: "số chọn các chữ sai và chỗ đứng của chữ đúng (mặc định 0); cùng số thì ra cùng một video",
    label: "Số xáo chữ",
    hint: "Đổi số này thì các chữ sai và chỗ đứng của chữ đúng đổi theo. Cùng số thì video giống hệt.",
    more: true,
  },
];

export const quizCli: FormatCli<QuizScript> = {
  id: "quiz",
  title: "Đố tìm chữ",
  words: { script: "bộ câu đố", short: "bộ đố", newScript: "thêm bộ câu đố", review: "soát câu đố", line: "câu", content: "câu hỏi", machine: "máy nghe" },
  schema: quizScriptSchema,
  scriptsDir: "src/formats/quiz/scripts",
  // what scripts/quiz/import.mjs writes with a script: its sound, and the folder of the questions and what was heard
  scriptFiles: (id) => [`public/quiz/${id}.mp3`, `../sets-src/quiz/${id}/`],
  // a quiz set of the project is also imported and listed in the format's library (index.tsx)
  forget: { script: "scripts/quiz/forget.mjs" },
  flags: [
    ...FLAGS,
    // the mixed set's options, offered with the sets by the page's own picker
    { name: "--mix-sets", valued: true, at: "set", label: "Các bộ được trộn", help: "bộ mix: các bộ chữ được trộn, cách nhau dấu phẩy (mặc định: mọi bộ đủ 26 chữ)" },
    { name: "--mix-seed", valued: true, at: "set", label: "Kiểu trộn", help: "bộ mix: số chọn cách chia chữ cho các bộ (mặc định 0)" },
  ],
  checkFlags: badFlags,
  defaultOptions: (_scriptId, set, flags) => ({
    ...optionsOf(flags),
    // the mixed set's part of a video's options (the same two options as a song's: scripts/lib/args.mjs withMix)
    ...(set === "mix" ? { mix: { sets: (flags.opt("--mix-sets") ?? "").split(",").filter(Boolean), seed: Number(flags.opt("--mix-seed") ?? 0) } } : {}),
  }),
  gate: ({ script, flags, plain }) => {
    const bad = [...badFlags(flags), ...quizProblems(script)];
    return { ok: bad.length === 0, messages: bad.map((m) => (plain ? `${m[0].toUpperCase()}${m.slice(1)}${m.endsWith(".") ? "" : "."}` : `LỖI: ${m}`)) };
  },
  review: { pending: (script) => script.rounds.filter((r) => r.status === "guess").length, problems: reviewProblems },
  listen: (script) => (script.audio ? { file: script.audio, seconds: script.endSec } : null),
  thumbnail: true,
  thumbnailFiles: ["src/formats/quiz/Thumbnail.tsx", "src/kit/thumb.tsx", "src/sets/thumbs.ts"],
  publish: (script, { name, set }) => ({
    title: publishTitle(name, `${set} Quiz for Kids`, "Learn the Alphabet"),
    description: [
      `${name} with the ${set} letters: can you find the letter? A playful alphabet quiz for toddlers and preschoolers. Look, point and shout the answer before it shows!`,
      "",
      "Great for practising letter recognition at home or in the classroom.",
    ].join("\n"),
    tags: ["abc quiz", "find the letter", "alphabet game", "learn abc", "letter recognition", "preschool learning", "toddler learning"],
    content: script.rounds.map((r) => `${r.ask} (${r.letter})`).join("\n"),
  }),
  short: (script) => {
    const intro = script.rounds.length && script.rounds[0].askAt >= 1 ? [{ start: 0, end: script.rounds[0].askAt, label: "Lời chào đầu", opens: false as const }] : [];
    const rounds = script.rounds.map((r, i) => ({ start: r.askAt, end: script.rounds[i + 1]?.askAt ?? script.outroAt, label: r.ask, letters: [r.letter], closes: true as const }));
    return { parts: [...intro, ...rounds, { start: script.outroAt, end: script.endSec, label: "Lời chào cuối", opens: false }], first: intro.length };
  },
  prepare: {
    script: "scripts/quiz/import.mjs",
    usage: "<file.mp3> [--questions <questions.txt>] [--id <quizId>] [--force]",
    flags: [
      { name: "--questions", valued: true, help: "file các câu hỏi, mỗi dòng một câu" },
      { name: "--id", valued: true, help: "tên bộ đố (mặc định: theo tên file tiếng)" },
      { name: "--force", valued: false, help: "ghi đè bộ đố đã có" },
    ],
    scriptId: (rest, flags) => (rest[0] ? quizIdOf(flags.opt("--id") ?? rest[0]) || null : null),
    files: (rest, flags) => [rest[0], flags.opt("--questions")].filter((f): f is string => Boolean(f)),
    source: { accept: [".mp3", ".wav", ".m4a"], label: "file tiếng", hint: "Chọn một file nhỏ hơn, ví dụ bản mp3 đã trộn sẵn tiếng đọc và nhạc nền." },
    text: {
      flag: "--questions",
      label: "Các câu hỏi",
      hint: "Mỗi dòng một câu hỏi, đúng như trong file tiếng. Máy sẽ tìm xem mỗi câu được hỏi lúc nào.",
      placeholder: "Where is the letter B?\nCan you find the letter M?",
    },
    steps: "nghe file tiếng, tìm lúc hỏi từng câu",
  },
  // any set with all 26 letters will do: the first
  pickSet: (_script, sets) => (sets.find((s) => !s.missing?.length) ?? sets[0]).id,
};
