// Transcript -> draft song lines. Runs in Node (scripts/song.mjs) and in tests:
// erasable TypeScript only, relative imports carry their .ts extension.
import type { SongLine } from "../engine/song/types.ts";

export type Word = { text: string; start: number; end: number };
/** a song line plus where it came from: [from, to) word indexes and the words as heard */
export type Draft = SongLine & { end: number; from: number; to: number; heard: string };

export const wordsOf = (raw: { words: { text: string; startInSeconds: number; endInSeconds: number }[] }): Word[] => {
  const out: Word[] = [];
  for (const w of raw.words) {
    const word = { text: w.text.trim(), start: w.startInSeconds, end: w.endInSeconds };
    // the transcriber works in overlapping chunks and may say a stretch twice: when time jumps back, the later take wins
    while (out.length && out[out.length - 1].start >= word.start) out.pop();
    out.push(word);
  }
  return out;
};

/** lower case, no punctuation, no curly quotes */
export const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[‘’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\b(10|[0-9])\b/g, (d) => NUMS[Number(d)]);
const NUMS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const MIN_RECITE = 5;
/** shortest repeated phrase that counts as a chorus tag line */
const PHRASE = 4;

/** words that come before "goes" in ordinary speech */
const SUBJECTS = new Set("it he she that this who what where there here everybody everyone everything nobody one and then song music beat time".split(" "));

type Anchor = { at: number; letter: string; word: string; wordAt: number };

/** "<letter> is for <word>", "<letter> goes <word>" or "<letter>, <letter>, <word>" starting at token k */
const anchorAt = (t: string[], k: number): Anchor | null => {
  // "QQ Queen", "A-A apple": the doubled name glued into one token; the word must then start with that letter ("mm good" is no line)
  const glued = /^([a-z])(?: ?\1){1,2}$/.exec(t[k] ?? "");
  if (glued) {
    const word = t[k + 1] ?? "";
    return word.length > 1 && word[0] === glued[1] ? { at: k, letter: glued[1].toUpperCase(), word: word.split(" ")[0], wordAt: k + 1 } : null;
  }
  // the transcriber may glue the start into one token: "D-goes", "E-is", "A-is-for"
  const m = /^([a-z])(?: (is for|is|goes|go))?$/.exec(t[k] ?? "");
  if (!m) return null;
  let w = -1;
  if (m[2] === "is for" || m[2] === "goes" || m[2] === "go") w = k + 1;
  else if (m[2] === "is") w = t[k + 1] === "for" ? k + 2 : -1;
  else if (t[k + 1] === "is" && t[k + 2] === "for") w = k + 3;
  else if (t[k + 1] === "goes" || t[k + 1] === "go") w = k + 2;
  else if (!m[2]) {
    // "A, A, apple": the letter name two or three times, then its word
    let e = k + 1;
    while (t[e] === t[k]) e++;
    if (e - k >= 2 && e - k <= 3 && (t[e] ?? "").length > 1) w = e;
  }
  if (w < 0 || w >= t.length || !t[w]) return null;
  return { at: k, letter: m[1].toUpperCase(), word: t[w].split(" ")[0], wordAt: w };
};

export const splitLines = (words: Word[], beatSec: number): Draft[] => {
  const t = words.map((w) => norm(w.text));
  const n = t.length;
  const anchors = new Map<number, Anchor>();
  const inAnchor = new Array<boolean>(n).fill(false);
  for (let k = 0; k < n; k++) {
    const a = anchorAt(t, k);
    if (!a) continue;
    anchors.set(k, a);
    for (let j = k; j <= a.wordAt; j++) inAnchor[j] = true;
    k = a.wordAt;
  }

  // recitals: runs of single letters
  const reciteStart = new Map<number, number>(); // from -> to (exclusive)
  for (let k = 0; k < n; ) {
    let e = k;
    while (e < n && /^[a-z]$/.test(t[e]) && !(e > k && anchors.has(e))) e++;
    if (e - k >= MIN_RECITE && !anchors.has(k)) {
      reciteStart.set(k, e);
      for (let j = k; j < e; j++) inAnchor[j] = true;
      k = e;
    } else k = Math.max(e, k + 1);
  }

  // chorus tag lines: phrases of PHRASE+ free words that occur more than once
  const gram = (k: number) => (k + PHRASE <= n && !inAnchor.slice(k, k + PHRASE).some(Boolean) ? t.slice(k, k + PHRASE).join(" ") : null);
  const seen = new Map<string, number>();
  for (let k = 0; k < n; k++) {
    const g = gram(k);
    if (g) seen.set(g, (seen.get(g) ?? 0) + 1);
  }
  const repeated = (k: number) => {
    const g = gram(k);
    return g !== null && (seen.get(g) ?? 0) > 1;
  };

  // usual length of a line = median distance between neighbouring "X is for" starts
  const at = [...anchors.keys()].map((k) => words[k].start);
  const gaps = at.slice(1).map((v, k) => v - at[k]).sort((a, b) => a - b);
  const typical = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 8 * beatSec;
  /** "<something> is for <word>" where the letter name was not understood */
  const lostAnchor = (k: number) => {
    if (anchors.has(k) || inAnchor[k] || !t[k]) return false;
    if (t[k + 1] === "is" && t[k + 2] === "for") return k + 3 < n;
    // "Dee goes dig": a spelled-out letter name; everyday subjects ("it goes", "here it goes") do not count
    return t[k + 1] === "goes" && k + 2 < n && !inAnchor[k + 1] && !SUBJECTS.has(t[k]);
  };

  // line starts
  type Start = { at: number; kind: "recite" | "letter" | "group"; lost?: boolean };
  const starts: Start[] = [];
  let open: Start["kind"] | null = null;
  let openAt = 0;
  for (let k = 0; k < n; k++) {
    if (lostAnchor(k)) {
      starts.push({ at: k, kind: (open = "group"), lost: true });
      openAt = words[k].start;
      continue;
    }
    if (reciteStart.has(k)) {
      starts.push({ at: k, kind: (open = "recite") });
      k = reciteStart.get(k)! - 1;
      continue;
    }
    if (anchors.has(k)) {
      starts.push({ at: k, kind: (open = "letter") });
      openAt = words[k].start;
      k = anchors.get(k)!.wordAt;
      continue;
    }
    const afterRecite = open === "recite";
    // a tag line may only cut a letter line once most of a usual line has gone by ("C is for cat, meow meow meow | Let's all shout…")
    const roomy = open !== "letter" || words[k].start >= openAt + 0.85 * typical;
    if (open !== "group" && (afterRecite || open === null || (repeated(k) && roomy))) starts.push({ at: k, kind: (open = "group") });
  }

  let lines: Draft[] = starts.map((s, j) => {
    const to = j + 1 < starts.length ? starts[j + 1].at : n;
    const end = j + 1 < starts.length ? words[starts[j + 1].at].start : words[n - 1].end;
    const heard = words
      .slice(s.at, to)
      .map((w) => w.text)
      .join(" ");
    const common = { start: words[s.at].start, end, from: s.at, to, heard };
    if (s.kind === "recite") {
      const e = reciteStart.get(s.at)!;
      const m = e - s.at;
      if (m >= 20 && m <= 30) {
        // the whole alphabet: place the 26 names evenly over what was heard
        const letters = ALPHA.split("").map((letter, i) => ({ letter, at: words[s.at + Math.round((i * (m - 1)) / 25)].start }));
        return { kind: "recite", letters, ...common, ...(m === 26 ? {} : { status: "guess" as const }) };
      }
      return { kind: "recite", letters: words.slice(s.at, e).map((w, i) => ({ letter: t[s.at + i].toUpperCase(), at: w.start })), ...common };
    }
    if (s.kind === "letter") {
      const a = anchors.get(s.at)!;
      return { kind: "letter", letter: a.letter, word: a.word, text: heard, ...common };
    }
    return { kind: "group", text: heard, ...common, ...(s.lost ? { status: "guess" as const } : {}) };
  });

  // a very short group is not a line of its own
  lines = lines.filter((l, k) => {
    if (l.kind !== "group" || k === 0 || l.end - l.start >= 2 * beatSec) return true;
    const prev = lines[k - 1];
    prev.end = l.end;
    prev.to = l.to;
    prev.heard += " " + l.heard;
    return false;
  });

  // a letter that goes backwards without repeating an earlier chorus is probably misheard
  const ls = lines.filter((l) => l.kind === "letter");
  const letterOf = (k: number) => (ls[k] && ls[k].kind === "letter" ? ls[k].letter : "");
  let verseMax = -1;
  ls.forEach((l, k) => {
    if (l.kind !== "letter") return;
    const i = ALPHA.indexOf(l.letter);
    if (i > verseMax) {
      verseMax = i;
      return;
    }
    const repeat = ls.some((_, j) => j < k && letterOf(j) === l.letter && ((j > 0 && letterOf(j - 1) === letterOf(k - 1)) || letterOf(j + 1) === letterOf(k + 1)));
    if (!repeat) l.status = "guess";
  });
  return lines;
};
