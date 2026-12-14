// The lyric sheet as the user wrote it: what is sung, in order. Each row becomes one or more units;
// a unit becomes one line of the song map once the sound has told when it is sung.
import { norm } from "./parse.ts";

/**
 * letter: one letter's line ("A is for apple,"), a part of a row when the row teaches several letters;
 * recite: letter names in a row ("L, M, N, O, P—say each one right."), consecutive rows of them together;
 * group: everything else, consecutive rows of one section together.
 * row = index of the (first) row it comes from; parts = how many letter units that row was split into.
 */
export type Unit = {
  kind: "letter" | "recite" | "group";
  text: string;
  tokens: string[];
  row: number;
  parts: number;
  letter?: string;
  word?: string;
  /** a word was named after "<letter> is for" but does not start with that letter (so the line teaches none) */
  notWord?: string;
  /** recite: each letter and the index of its token in `tokens` */
  letters?: { letter: string; tok: number }[];
};

/** quotes and brackets that come in pairs: one is taken off the ends of a row only when its partner is not in the row */
const PAIRS: Record<string, string> = { '"': '"', "“": "”", "‘": "’", "'": "'", "«": "»", "(": ")" };
const unpaired = (s: string, c: string, opening: boolean) => {
  const other = opening ? PAIRS[c] : Object.keys(PAIRS).find((k) => PAIRS[k] === c);
  if (other === undefined) return true;
  // the same mark both ways ("egg"): an odd count has no partner
  return other === c ? s.split(c).length % 2 === 0 : !s.slice(opening ? 1 : 0, opening ? undefined : -1).includes(other);
};
/** what people put in front of a line: [Chorus], bullets, numbering, opening quotes (and a closing quote or bracket left alone) */
const clean = (l: string) => {
  let s = l
    .replace(/^(\s*\[[^\]]*\])+/, "")
    .replace(/^\s*(?:\d+\s*[.)]|[-–—•*])\s+/, "")
    .trim();
  // a whole row in quotes or brackets
  if (s.length > 1 && PAIRS[s[0]] === s[s.length - 1]) s = s.slice(1, -1).trim();
  while (s && /["“”‘’'«(]/.test(s[0]) && unpaired(s, s[0], true)) s = s.slice(1).trim();
  while (s && /["“”‘’'»)]/.test(s[s.length - 1]) && unpaired(s, s[s.length - 1], false)) s = s.slice(0, -1).trim();
  return s;
};

const ALPHA = "abcdefghijklmnopqrstuvwxyz";
/** fewest letter names in a row that make it a recital ("A-B-C", "N, O, P"); two could be anything ("A, A, apple") */
const MIN_RUN = 3;

/** little words that are never the taught word ("T, T, This is letter T!"), and sounds ("O, O, oh my", "A goes ah") */
const FILLER = new Set(
  "a an and are is it its the this that these those there then they them to too what with oh ooh ah ahh aah eh uh oo aw ow hey ha yeah".split(" "),
);

/** The word a line teaches must start with its letter; X may end with it ("fox", "box"), as the sets do. */
const teaches = (letter: string, word: string): boolean => {
  const w = word.toLowerCase();
  const l = letter.toLowerCase();
  return !FILLER.has(w) && (w.startsWith(l) || (l === "x" && w.includes("x")));
};

/** the letter names a row starts with, when they go up the alphabet one by one ("W-X-Y and Z!"); "and" may join them */
const leadingRun = (tokens: string[]): { letter: string; tok: number }[] => {
  const run: { letter: string; tok: number }[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t === "and" && run.length && /^[a-z]$/.test(tokens[k + 1] ?? "")) continue;
    if (!/^[a-z]$/.test(t)) break;
    if (run.length && ALPHA.indexOf(t) !== ALPHA.indexOf(run[run.length - 1].letter.toLowerCase()) + 1) break;
    run.push({ letter: t.toUpperCase(), tok: k });
  }
  return run.length >= MIN_RUN ? run : [];
};

/** "<letter> is for", "<letter> goes" anywhere in a row (not "<letter> go": "I go to school" is everyday speech) */
const PHRASE = /(^|[^A-Za-z’'])([A-Za-z])[\s,.:–—-]+(is\s+for|goes)[\s,.…:–—-]+["“‘']?/g;
/** "A, A, apple", "B, b, ball": the letter's name two or three times, then the rest of the line */
const REPEAT = /^([A-Za-z])(?:[\s,.!–—-]+\1){1,2}[\s,.!–—-]+["“‘']?/i;

/**
 * The word taught after the letter's name: the first word ("an apple" -> "apple"), or the whole phrase up to the next
 * comma or stop when it is two or three words that the line sings again ("Ice cream, I-I-Ice cream" -> "ice cream";
 * "frog with a hop" -> "frog"). alone: only a phrase of at most three words names a word ("A, A, apple, reach up high"
 * does, "A, A, This is letter A" does not).
 */
const wordAfter = (rest: string, part: string, alone = false): string | undefined => {
  const phrase = (/^[^,.!?;:—–"”]*/.exec(rest)?.[0] ?? "")
    .trim()
    .replace(/[’']/g, "'")
    .replace(/^(?:a|an|the|my|your)\s+/i, "");
  const words = phrase.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
  if (!words.length || (alone && words.length > 3)) return undefined;
  const first = words[0].replace(/[^A-Za-z'-]/g, "").replace(/^['-]+|['-]+$/g, "");
  if (words.length >= 2 && words.length <= 3) {
    const again = part.toLowerCase().split(phrase.toLowerCase()).length - 1;
    if (again >= 2) return words.join(" ").toLowerCase();
  }
  return first.toLowerCase() || undefined;
};

type Row = { text: string; tokens: string[]; section: number } & (
  | {
      kind: "letter";
      parts: {
        letter: string;
        text: string;
        word?: string;
        notWord?: string;
      }[];
    }
  | { kind: "recite"; run: { letter: string; tok: number }[] }
  | { kind: "group" }
);

const tokensOf = (s: string) => norm(s).split(" ").filter(Boolean);

const rowOf = (text: string, section: number): Row => {
  const tokens = tokensOf(text);
  // (not "A-B-C is for you": a letter named right after another letter is a row of names, not a letter's line)
  const found = [...text.matchAll(PHRASE)]
    .filter((m) => !/(^|[^A-Za-z])[A-Za-z][\s,.–—-]+$/.test(text.slice(0, m.index + m[1].length)))
    .map((m) => ({
      at: m.index + m[1].length,
      letter: m[2].toUpperCase(),
      rest: text.slice(m.index + m[0].length),
    }));
  if (found.length) {
    // a new part where the letter changes: "A is for apple, B is for bear," is two parts, "A is for Apple, A-A-Apple" one
    const starts = found.filter((f, k) => k === 0 || f.letter !== found[k - 1].letter);
    const parts = starts.map((f, k) => {
      const from = k === 0 ? 0 : f.at;
      const partText = text.slice(from, k + 1 < starts.length ? starts[k + 1].at : text.length).trim();
      const rest = k + 1 < starts.length ? f.rest.slice(0, starts[k + 1].at - (text.length - f.rest.length)) : f.rest;
      const w = wordAfter(rest, partText);
      return {
        letter: f.letter,
        text: partText,
        ...(w && teaches(f.letter, w) ? { word: w } : w ? { notWord: w } : {}),
      };
    });
    return { kind: "letter", text, tokens, section, parts };
  }
  const rep = REPEAT.exec(text);
  if (rep) {
    // "T, T, T-Rex": the third name is the start of the word
    const glued = /[A-Za-z]-$/.test(rep[0]) && /^[A-Za-z]/.test(text.slice(rep[0].length));
    const w = wordAfter(text.slice(rep[0].length - (glued ? 2 : 0)), text, true);
    const letter = rep[1].toUpperCase();
    // "A, A, This is letter A!": no word is taught, and that is no mistake to report
    return {
      kind: "letter",
      text,
      tokens,
      section,
      parts: [{ letter, text, ...(w && teaches(letter, w) ? { word: w } : {}) }],
    };
  }
  const run = leadingRun(tokens);
  if (run.length) return { kind: "recite", text, tokens, section, run };
  return { kind: "group", text, tokens, section };
};

/** Blank lines and [Section] tags end a section; a chorus may be written once or every time. */
export const parseLyrics = (text: string): Unit[] => {
  const rows: Row[] = [];
  let section = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = clean(raw);
    if (!line) {
      section++;
      continue;
    }
    // "[Chorus] Zoom, zoom…" opens a section and has a row
    if (/^\s*\[/.test(raw)) section++;
    rows.push(rowOf(line, section));
  }
  const units: Unit[] = [];
  rows.forEach((r, k) => {
    const prev = units[units.length - 1];
    const prevRow = k > 0 ? rows[k - 1] : null;
    if (r.kind === "letter") {
      for (const p of r.parts)
        units.push({
          kind: "letter",
          text: p.text,
          tokens: tokensOf(p.text),
          row: k,
          parts: r.parts.length,
          letter: p.letter,
          ...(p.word ? { word: p.word } : {}),
          ...(p.notWord ? { notWord: p.notWord } : {}),
        });
      return;
    }
    if (r.kind === "recite") {
      const letters = r.run.map((x) => ({ letter: x.letter, tok: x.tok }));
      // rows of letter names one after the other in one section are one recital (the alphabet over four rows)
      if (prev && prev.kind === "recite" && prevRow?.kind === "recite" && prevRow.section === r.section) {
        const offset = prev.tokens.length;
        prev.text += ` / ${r.text}`;
        prev.tokens.push(...r.tokens);
        prev.letters!.push(...letters.map((x) => ({ letter: x.letter, tok: x.tok + offset })));
        return;
      }
      units.push({
        kind: "recite",
        text: r.text,
        tokens: [...r.tokens],
        row: k,
        parts: 1,
        letters,
      });
      return;
    }
    if (prev && prev.kind === "group" && prevRow?.kind === "group" && prevRow.section === r.section) {
      prev.text += ` / ${r.text}`;
      prev.tokens.push(...r.tokens);
      return;
    }
    units.push({
      kind: "group",
      text: r.text,
      tokens: [...r.tokens],
      row: k,
      parts: 1,
    });
  });
  return units;
};
