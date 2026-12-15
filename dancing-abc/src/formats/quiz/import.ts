// Questions + words heard -> a quiz script. The questions say what is asked, in order; the transcript only says when.
// Pure and plain TypeScript (no React, relative imports with .ts): it runs in Node (scripts/quiz/import.mjs) and in tests.
import type { QuizRound, QuizScript } from "./types.ts";

/** a word of the transcript with its time in seconds */
export type Heard = { text: string; start: number; end: number };

export const wordsOf = (raw: { words: { text: string; startInSeconds: number; endInSeconds: number }[] }): Heard[] => {
  const out: Heard[] = [];
  for (const w of raw.words) {
    const word = { text: w.text.trim(), start: w.startInSeconds, end: w.endInSeconds };
    // the transcriber works in overlapping chunks and may say a stretch twice: when time jumps back, the later take wins
    while (out.length && out[out.length - 1].start >= word.start) out.pop();
    out.push(word);
  }
  return out;
};

/** lower case, no punctuation, no curly quotes */
const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[‘’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** what the transcriber writes when a letter is said ("B" -> "bee"); never the letter itself */
const HOMOPHONES: Record<string, string[]> = {
  a: ["eh", "ay"],
  b: ["bee", "be"],
  c: ["see", "sea", "si"],
  d: ["dee", "du"],
  e: ["ee"],
  f: ["eff", "ef"],
  g: ["gee", "jee"],
  h: ["aitch"],
  i: ["eye", "aye"],
  j: ["jay"],
  k: ["kay"],
  l: ["el", "ell"],
  m: ["em"],
  n: ["en"],
  o: ["oh", "owe"],
  p: ["pee", "pea"],
  q: ["queue", "cue", "kyu"],
  r: ["are", "ar"],
  s: ["ess"],
  t: ["tee", "tea"],
  u: ["you", "yoo"],
  v: ["vee"],
  w: ["double"],
  x: ["ex"],
  y: ["why", "wye"],
  z: ["zee", "zed"],
};

/** the letter a heard token stands for, when it is a letter's name ("bee" -> "b"); null when it is not */
const letterHeard = (t: string): string | null => {
  if (/^[a-z]$/.test(t)) return t;
  for (const [l, names] of Object.entries(HOMOPHONES)) if (names.includes(t)) return l;
  return null;
};

/** the letter a question asks for: its last single-letter token ("Can you find a B?" -> B); null when it names none */
export const letterOf = (line: string): string | null => {
  const t = norm(line).split(" ").filter(Boolean);
  for (let k = t.length - 1; k >= 0; k--) {
    if (!/^[a-z]$/.test(t[k])) continue;
    // "a" in the middle of a sentence is the word, unless it follows "letter" ("the letter a is …")
    if (t[k] === "a" && k < t.length - 1 && t[k - 1] !== "letter") continue;
    return t[k].toUpperCase();
  }
  return null;
};

const lev = (a: string, b: string): number => {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};

/** cost of hearing `b` where the question says `a` (an ordinary word): 0 = same, 1 = another word */
const sub = (a: string, b: string): number => {
  if (a === b) return 0;
  if (a.length < 3 || b.length < 3) return 1;
  // "wheres" for "where is"-like clippings, "finding" for "find"
  if (a.startsWith(b) || b.startsWith(a)) return 0.3;
  const s = 1 - lev(a, b) / Math.max(a.length, b.length);
  return s >= 0.5 ? 1 - s : 1;
};

/** a heard token: its text, when it starts and ends, and the word of the transcript it came from */
type Tok = { t: string; start: number; end: number; w: number };

const tokensOf = (words: Heard[]): Tok[] =>
  words.flatMap((w, k) => {
    const parts = norm(w.text).split(" ").filter(Boolean);
    const step = parts.length > 1 ? Math.max(0, w.end - w.start) / parts.length : 0;
    return parts.map((t, j) => ({ t, start: w.start + j * step, end: j + 1 < parts.length ? w.start + (j + 1) * step : w.end, w: k }));
  });

/** how the letter's slot is judged: strict = only the letter's name will do; loose = any word may have been this letter, at a price */
const LOOSE_LETTER = 0.6;
const STRICT_LETTER = 3;
/** a question found in the audio must match at least this well (1 = the same words) */
const FOUND = 0.6;

type Match = { from: number; to: number; sim: number };

/**
 * where the question u is said in tok, from index `from` up to (not including) `limit`: the window of tokens that costs
 * the least to turn into the question's words (the earliest on a tie). `slot` = which token of u is the letter.
 */
const findWindow = (u: string[], slot: number, letter: string, tok: Tok[], from: number, limit: number, strict: boolean): Match | null => {
  const names = new Set([letter, ...(HOMOPHONES[letter] ?? [])]);
  const letterCost = (heard: string) => (names.has(heard) ? (heard === letter ? 0 : 0.1) : strict ? STRICT_LETTER : LOOSE_LETTER);
  const cost = (i: number, heard: string) => (i === slot ? letterCost(heard) : sub(u[i], heard));
  let best: (Match & { cost: number }) | null = null;
  const most = u.length + 2;
  for (let p = from; p < limit; p++) {
    const len = Math.min(most, limit - p);
    // edit distances of u against every window tok[p..p+j), j = 0..len; leading heard words are not free
    let prev = Array.from({ length: len + 1 }, (_, j) => j);
    for (let i = 1; i <= u.length; i++) {
      const cur = [i];
      for (let j = 1; j <= len; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost(i - 1, tok[p + j - 1].t));
      prev = cur;
    }
    for (let j = Math.max(1, u.length - 2); j <= len; j++) {
      // strict: the letter's name must be in the window, or "the letter M" would match "the letter S"
      if (strict && !tok.slice(p, p + j).some((x) => names.has(x.t))) continue;
      if (best === null || prev[j] < best.cost) best = { from: p, to: p + j, sim: 1 - prev[j] / u.length, cost: prev[j] };
    }
  }
  return best && best.sim >= FOUND ? { from: best.from, to: best.to, sim: best.sim } : null;
};

/** what happened to one round, for the report */
export type RoundInfo = {
  /** how the question was placed: heard in the audio, heard but with the letter heard as another word, placed between its neighbours, or taken from the transcript */
  how: "heard" | "loose" | "placed" | "transcript";
  /** the words heard for it (empty when placed) */
  heard: string;
  /** how the answer was placed: after an answer phrase heard, or by the default gap */
  reveal: "heard" | "gap";
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** an answer must come at least this long after the question ends to count as the answer phrase (else the child had no time to look) */
const MIN_THINK = 2;
/** with no answer phrase: the answer shows this long before the next question, but never sooner than MIN_THINK after the question */
const BEFORE_NEXT = 2.5;
/** the goodbye starts this long after the last answer, or this long before the end */
const OUTRO_AFTER = 3;
const OUTRO_BEFORE_END = 5;

type Asked = { letter: string; ask: string; heard: Match | null; how: RoundInfo["how"]; at: number };

/** the sentences of a transcript, cut at the end of a sentence (. ? !) or at a pause: [from, to) token indexes */
const sentences = (words: Heard[], tok: Tok[]): [number, number][] => {
  const out: [number, number][] = [];
  let from = 0;
  for (let k = 1; k <= tok.length; k++) {
    const last = k === tok.length;
    const endsSentence = !last && /[.?!]["”’']*$/.test(words[tok[k - 1].w].text) && tok[k].w !== tok[k - 1].w;
    const pause = !last && tok[k].start - tok[k - 1].end > 1;
    if (last || endsSentence || pause) {
      out.push([from, k]);
      from = k;
    }
  }
  return out;
};

/** no questions given: every heard sentence with "letter <X>" in it, or ending in a lone letter, is a question */
const askedFromTranscript = (words: Heard[], tok: Tok[]): Asked[] => {
  const out: Asked[] = [];
  for (const [from, to] of sentences(words, tok)) {
    const t = tok.slice(from, to).map((x) => x.t);
    let letter: string | null = null;
    const k = t.indexOf("letter");
    if (k >= 0 && k + 1 < t.length) letter = letterHeard(t[k + 1]);
    // a sentence of its own that ends in a letter ("Here it is! B!" is two short ones; "Where is B?" is a question)
    if (!letter && t.length >= 3 && /^[a-z]$/.test(t[t.length - 1])) letter = t[t.length - 1];
    if (!letter) continue;
    const text = words
      .slice(tok[from].w, tok[to - 1].w + 1)
      .map((w) => w.text)
      .join(" ");
    out.push({ letter: letter.toUpperCase(), ask: text, heard: { from, to, sim: 1 }, how: "transcript", at: tok[from].start });
  }
  return out;
};

/** the questions found in the audio, in order; the ones not heard are placed evenly between the ones that were */
const askedFromQuestions = (lines: { letter: string; ask: string }[], tok: Tok[], endSec: number): Asked[] => {
  const slotOf = (ask: string, letter: string) => {
    const t = norm(ask).split(" ").filter(Boolean);
    // the letter's slot: its last token that is the letter
    let slot = -1;
    t.forEach((x, k) => {
      if (x === letter.toLowerCase()) slot = k;
    });
    return { t, slot };
  };
  const found: (Match | null)[] = lines.map(() => null);
  const how: RoundInfo["how"][] = lines.map(() => "placed");
  // 1. the question's words, in order, with the letter's own name (or what it is mistaken for) in its place: never the same audio twice
  let cursor = 0;
  lines.forEach((l, k) => {
    const { t, slot } = slotOf(l.ask, l.letter);
    const m = findWindow(t, slot, l.letter.toLowerCase(), tok, cursor, tok.length, true);
    if (!m) return;
    found[k] = m;
    how[k] = "heard";
    cursor = m.to;
  });
  // 2. the rest between their neighbours, where any word may stand for the letter
  lines.forEach((l, k) => {
    if (found[k]) return;
    const before = found.slice(0, k).reverse().find(Boolean);
    const after = found.slice(k + 1).find(Boolean);
    const { t, slot } = slotOf(l.ask, l.letter);
    const m = findWindow(t, slot, l.letter.toLowerCase(), tok, before ? before.to : 0, after ? after.from : tok.length, false);
    if (!m) return;
    found[k] = m;
    how[k] = "loose";
  });
  // 3. what was not heard at all: evenly between its neighbours
  const at: number[] = found.map((m) => (m ? tok[m.from].start : NaN));
  for (let k = 0; k < lines.length; k++) {
    if (!Number.isNaN(at[k])) continue;
    let a = k;
    while (a < lines.length && Number.isNaN(at[a])) a++;
    const lo = k > 0 ? at[k - 1] : 0;
    const hi = a < lines.length ? at[a] : Math.max(lo, endSec - OUTRO_BEFORE_END);
    const n = a - k;
    for (let j = 0; j < n; j++) at[k + j] = lo + ((hi - lo) * (j + 1)) / (n + 1);
    k = a - 1;
  }
  return lines.map((l, k) => ({ letter: l.letter, ask: l.ask, heard: found[k], how: how[k], at: at[k] }));
};

export type QuizBuild = { script: QuizScript; infos: RoundInfo[] };

/**
 * words = what was heard; questions = the pasted text, one question per line (absent or empty = the questions are
 * taken from what was heard); endSec = where the sound ends; audio = its file under public/
 */
export const buildQuiz = (a: { words: Heard[]; questions?: string; endSec: number; audio?: string; bpm?: number }): QuizBuild => {
  const { words, endSec } = a;
  const tok = tokensOf(words);
  const lines = (a.questions ?? "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((ask) => {
      const letter = letterOf(ask);
      return letter ? [{ letter, ask }] : [];
    });
  const given = lines.length > 0;
  const asked = given ? askedFromQuestions(lines, tok, endSec) : askedFromTranscript(words, tok);

  const rounds: QuizRound[] = [];
  const infos: RoundInfo[] = [];
  asked.forEach((q, k) => {
    const askAt = r2(q.at);
    const next = k + 1 < asked.length ? asked[k + 1].at : endSec;
    // where the question ends (a question that was not heard is taken to last as long as a short sentence)
    const qEnd = q.heard ? tok[q.heard.to - 1].end : q.at + 2.5;
    // the first word after the question that is not part of it, before the next question: the answer phrase
    const nextTok = k + 1 < asked.length && asked[k + 1].heard ? asked[k + 1].heard!.from : tok.length;
    const word = q.heard ? tok.slice(q.heard.to, nextTok).find((x) => x.start < next - 0.05) : tok.find((x) => x.start >= qEnd && x.start < next - 0.05);
    let reveal: number;
    let how: RoundInfo["reveal"] = "gap";
    if (word && word.start - qEnd >= MIN_THINK) {
      reveal = word.start;
      how = "heard";
    } else reveal = Math.max(qEnd + MIN_THINK, next - BEFORE_NEXT);
    // never past the next question, and always after this one
    reveal = Math.max(Math.min(reveal, next - 0.1), askAt + 0.5);
    rounds.push({ letter: q.letter, ask: q.ask, askAt, revealAt: r2(reveal), ...(q.how === "placed" ? { status: "guess" as const } : {}), ...(q.how === "transcript" ? { status: "guess" as const } : {}) });
    infos.push({ how: q.how, heard: q.heard ? words.slice(tok[q.heard.from].w, tok[q.heard.to - 1].w + 1).map((w) => w.text).join(" ") : "", reveal: how });
  });
  const last = rounds.length ? rounds[rounds.length - 1].revealAt : 0;
  const outroAt = r2(Math.min(endSec, Math.max(last + OUTRO_AFTER, endSec - OUTRO_BEFORE_END)));
  const script: QuizScript = { ...(a.audio ? { audio: a.audio } : {}), ...(a.bpm ? { bpm: a.bpm } : {}), outroAt, endSec: r2(endSec), rounds };
  return { script, infos };
};

const clock = (sec: number) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, "0")}`;
const HOW: Record<RoundInfo["how"], string> = { heard: "nghe thấy", loose: "nghe thấy (chữ nghe khác)", placed: "ĐOÁN: đặt đều giữa hai câu", transcript: "ĐOÁN: lấy từ lời nghe được" };

/** the table at the end of the import: one row per round */
export const formatReport = (s: QuizScript, infos: RoundInfo[]): string => {
  const rows = s.rounds.map((r, k) => {
    const i = infos[k];
    return `${String(k + 1).padStart(3)}  ${r.letter}   hỏi ${clock(r.askAt)}   đáp ${clock(r.revealAt)} (${i?.reveal === "heard" ? "nghe câu đáp" : "đặt theo khoảng cách"})   ${i ? HOW[i.how] : ""}   ${r.ask}`;
  });
  const guesses = s.rounds.filter((r) => r.status === "guess").length;
  return [
    ...rows,
    `${s.rounds.length} câu, ${guesses ? `${guesses} câu máy đoán (cần xem lại trong trang soát)` : "mọi câu đều nghe thấy"}; chào cuối lúc ${clock(s.outroAt)}, hết lúc ${clock(s.endSec)}`,
  ].join("\n");
};
