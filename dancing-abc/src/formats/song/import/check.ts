// Checks before rendering a song video.
import { capital, type ReviewProblem } from "../../cliTypes.ts";
import { EPS, MIN_LETTER, lasts, validateSong } from "../plan.ts";
import type { SongMap } from "../types.ts";

/** the --allow-missing switch, as its line in `render`'s usage and its label on the app's video page */
export const ALLOW_MISSING = "cho làm bản đẹp dù bài không hát đủ 26 chữ";

const missingText = (missing: string[]) => `Bài chưa có câu cho chữ ${missing.join(", ")}.`;

/** The errors of validateSong in plain words, each on the line it is about (the same checks, in the same order). */
const lineProblems = (map: SongMap): ReviewProblem[] => {
  const out: ReviewProblem[] = [];
  map.lines.forEach((l, k) => {
    const end = k + 1 < map.lines.length ? map.lines[k + 1].start : map.endSec;
    if (k && l.start < map.lines[k - 1].start) out.push({ text: "Câu này bắt đầu trước câu ngay trên nó.", line: k });
    if (l.kind !== "letter") return;
    if (!/^[A-Z]$/.test(l.letter)) {
      out.push({ text: "Chữ của câu này phải là một chữ cái từ A đến Z.", line: k });
      return;
    }
    const beats = ((end - l.start) * map.bpm) / 60;
    if (lasts(map, k, end) && beats < MIN_LETTER - EPS) out.push({ text: `Chữ ${l.letter} ở câu này quá ngắn: cần dài hơn một chút, hãy lùi câu sau lại.`, line: k });
  });
  if (map.lines.length && map.endSec <= map.lines[map.lines.length - 1].start) out.push({ text: "Câu cuối bắt đầu sau lúc hết bài.", line: map.lines.length - 1 });
  return out;
};

/** What to fix in a song map, for the app's review page: line mistakes, then the letters it lacks. */
export const reviewProblems = (map: SongMap): ReviewProblem[] => {
  if (!map.lines.length) return [{ text: "Bài chưa có câu nào." }];
  const missing = validateSong(map).missing;
  return [...lineProblems(map), ...(missing.length ? [{ text: missingText(missing) }] : [])];
};

/**
 * A final render needs every letter A–Z; a draft (or --allow-missing) only needs a map without errors.
 * plain = the messages for the app's page (FormatCli.gate), with the guessed lines apart in `warnings`;
 * otherwise the ones the command line prints.
 */
export const renderGate = (map: SongMap, draft: boolean, allowMissing: boolean, plain = false): { ok: boolean; messages: string[]; warnings?: string[] } => {
  const v = validateSong(map);
  const messages = plain
    ? (map.lines.length ? lineProblems(map) : reviewProblems(map)).map((p) => (p.line === undefined ? p.text : `Câu thứ ${p.line + 1}: ${p.text}`))
    : v.errors.map((e) => `LỖI: ${e}`);
  let ok = v.errors.length === 0;
  if (v.missing.length) {
    const blocked = !draft && !allowMissing;
    // (a map with no line at all has said so already)
    if (plain && map.lines.length) messages.push(`${missingText(v.missing)}${blocked ? ` Nếu bài thật sự không hát các chữ này, bật "${capital(ALLOW_MISSING)}" ở trang video.` : ""}`);
    else if (!plain) messages.push(`${blocked ? "LỖI" : "Cảnh báo"}: bản đồ chưa có câu cho chữ ${v.missing.join(", ")}${blocked ? " (thêm --allow-missing nếu bài hát thật sự không hát các chữ này)" : ""}`);
    if (blocked) ok = false;
  }
  const guesses = map.lines.filter((l) => l.status === "guess").length;
  if (plain) return { ok, messages, warnings: guesses ? [`Còn ${guesses} câu máy đoán, nên soát lời trước.`] : [] };
  if (guesses) messages.push(`Cảnh báo: còn ${guesses} câu máy đoán, nên kiểm tra trong Studio (bật showCues)`);
  return { ok, messages };
};

/** What is wrong with a map, for the banner in the Studio: mistakes that would make shots overlap or vanish. */
export const songProblems = (map: SongMap): string[] => {
  if (!map.lines.length) return ["bản đồ chưa có câu nào (lines rỗng)"];
  return validateSong(map).errors;
};

/** Letters whose word in the song differs from the word the set's art was drawn for. */
export const wordMismatches = (map: SongMap, setWords: string[]): string[] => {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const l of map.lines) {
    if (l.kind !== "letter" || !l.word || seen.has(l.letter)) continue;
    seen.add(l.letter);
    const mine = setWords[l.letter.charCodeAt(0) - 65];
    if (mine && mine.toLowerCase() !== l.word.toLowerCase()) out.push(`${l.letter}: bài hát '${l.word}', bộ chữ '${mine}'`);
  }
  return out;
};
