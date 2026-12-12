// Lyrics as a dictionary for the transcript: the audio decides what is sung and when,
// the lyric sheet fixes misheard words and letters and finds lines the transcript lost.
import type { LetterLine } from "../engine/song/types.ts";
import type { Lyric } from "./lyrics.ts";
import { norm, type Draft, type Word } from "./parse.ts";

export type Note = {
  at: number;
  kind: "fixed-word" | "fixed-letter" | "inserted" | "unsung" | "extra";
  msg: string;
};

const SURE = 0.5;
const MAYBE = 0.3;
const SAME_LETTER = 0.15;
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** 1 = same words, 0 = nothing in common (edit distance over words) */
export const similarity = (a: string[], b: string[]): number => {
  if (!a.length || !b.length) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
};

/** words for comparing; a glued doubled letter name ("QQ") counts as the two names it is */
const tokensOf = (s: string) =>
  norm(s)
    .split(" ")
    .filter(Boolean)
    .flatMap((t) => (/^([a-z])\1$/.test(t) ? [t[0], t[0]] : [t]));
const at = (l: Draft) => `${l.start.toFixed(1)}s`;

export const applyLyrics = (lines: Draft[], words: Word[], lyrics: Lyric[], beatSec: number): { lines: Draft[]; notes: Note[] } => {
  const notes: Note[] = [];
  const used = new Set<Lyric>();
  // a shared line as heard may cover several lines of the sheet (a whole chorus): runs of up to 6 shared lyric lines
  type Cand = {
    parts: Lyric[];
    tokens: string[];
    text: string;
    letter?: string;
    word?: string;
  };
  const cands: Cand[] = [];
  lyrics.forEach((ly, s) => {
    if (ly.recite) return;
    cands.push({
      parts: [ly],
      tokens: ly.tokens,
      text: ly.text,
      letter: ly.letter,
      word: ly.word,
    });
    if (ly.letter) return;
    for (let e = s + 1; e < lyrics.length && e < s + 6 && !lyrics[e].letter && !lyrics[e].recite; e++) {
      const parts = lyrics.slice(s, e + 1);
      cands.push({
        parts,
        tokens: parts.flatMap((p) => p.tokens),
        text: parts.map((p) => p.text).join(" / "),
      });
    }
  });
  /** furthest letter of the alphabet a sure letter line has reached so far */
  let verseMax = -1;
  let out: Draft[] = lines.map((line) => {
    const heard = tokensOf(line.heard);
    if (line.kind === "recite") {
      const ly = lyrics.find((l) => l.recite);
      if (!ly) return line;
      used.add(ly);
      const sure = { ...line };
      delete sure.status;
      return sure;
    }
    let best: Cand | null = null;
    let score = 0;
    const doubted = line.kind === "letter" && line.status === "guess";
    for (const ly of cands) {
      if (ly.parts.length > 1 && line.kind !== "group") continue;
      // a letter name the parser trusts counts for its own line; one it doubts counts for the letter that is due next
      const hint = line.kind !== "letter" || !ly.letter ? false : doubted ? ly.letter === ALPHA[verseMax + 1] : ly.letter === line.letter;
      // a letter line as heard may run on into words that belong to the next line: its opening words count too
      const head =
        line.kind === "letter" && heard.length > ly.tokens.length
          ? Math.max(similarity(heard.slice(0, ly.tokens.length), ly.tokens), similarity(heard.slice(0, ly.tokens.length + 1), ly.tokens))
          : 0;
      const s = Math.max(similarity(heard, ly.tokens), head) + (hint ? SAME_LETTER : 0);
      if (s > score) {
        best = ly;
        score = s;
      }
    }
    if (!best || score < MAYBE) {
      notes.push({
        at: line.start,
        kind: "extra",
        msg: `${at(line)}: không thấy trong lời, giữ như máy nghe: "${line.heard}"`,
      });
      return { ...line, status: "guess" as const };
    }
    for (const p of best.parts) used.add(p);
    if (best.letter) verseMax = Math.max(verseMax, ALPHA.indexOf(best.letter));
    const flag = score < SURE ? { status: "guess" as const } : {};
    const place = {
      start: line.start,
      end: line.end,
      from: line.from,
      to: line.to,
      heard: line.heard,
      ...(line.scene ? { scene: line.scene } : {}),
    };
    if (!best.letter) {
      if (line.kind !== "letter") return { ...place, kind: "group", text: best.text, ...flag };
      // heard as a letter line, but the sheet has a shared line here: keep the sheet, and say so
      notes.push({
        at: line.start,
        kind: "fixed-letter",
        msg: `${at(line)}: nghe là câu của chữ ${line.letter} ("${line.heard}") nhưng lời là câu chung ("${best.text}")`,
      });
      return {
        ...place,
        kind: "group",
        text: best.text,
        status: "guess" as const,
      };
    }
    if (line.kind !== "letter" || line.letter !== best.letter)
      notes.push({
        at: line.start,
        kind: "fixed-letter",
        msg: `${at(line)}: nghe "${line.heard}" → lời chữ ${best.letter} ("${best.text}")`,
      });
    else if (line.word !== best.word)
      notes.push({
        at: line.start,
        kind: "fixed-word",
        msg: `${at(line)} ${best.letter}: nghe "${line.word}" → lấy theo lời "${best.word}"`,
      });
    return {
      ...place,
      kind: "letter",
      letter: best.letter,
      word: best.word,
      text: best.text,
      ...flag,
    };
  });

  // letters the lyric sheet has but the audio never started a line for
  const has = (c: string) => out.some((l) => l.kind === "letter" && l.letter === c);
  for (const ly of lyrics) {
    if (!ly.letter || used.has(ly) || has(ly.letter)) continue;
    const i = ALPHA.indexOf(ly.letter);
    // the line it must hide in: the verse line of the nearest earlier letter that is followed by a later letter
    // (the closest letter before it in the alphabet wins, at its first such place: U hosts V, not the C of a later chorus)
    let host = -1;
    let hostLetter = -1;
    for (let k = 0; k < out.length; k++) {
      const l = out[k];
      if (l.kind !== "letter") continue;
      const li = ALPHA.indexOf(l.letter);
      if (li >= i || li <= hostLetter) continue;
      const next = out.slice(k + 1).find((x) => x.kind === "letter") as (Draft & LetterLine) | undefined;
      if (!next || ALPHA.indexOf(next.letter) > i || ALPHA.indexOf(next.letter) < li) {
        host = k;
        hostLetter = li;
      }
    }
    // where to look: that line and the shared lines after it, up to the next letter line
    // (no earlier letter at all: the shared lines before the first letter line)
    let until = out.findIndex((x, k) => k > host && x.kind === "letter");
    if (until < 0) until = out.length;
    let cut = -1;
    let hk = -1;
    // best window of heard words that sounds like the lyric line
    let bestS = MAYBE;
    for (let j = Math.max(host, 0); j < until; j++) {
      const c = out[j];
      if (c.kind === "recite") continue;
      for (let k = c.from + (c.kind === "letter" ? 3 : 1); k + 2 < c.to; k++) {
        const win = words.slice(k, Math.min(c.to, k + ly.tokens.length)).flatMap((w) => tokensOf(w.text));
        const s = similarity(win, ly.tokens);
        if (s > bestS) {
          bestS = s;
          cut = k;
          hk = j;
        }
      }
    }
    const sure = cut >= 0 && bestS >= SURE;
    // nothing recognisable, but the letter before it runs for two lines: give the second half to the lost letter
    const hl = host >= 0 ? out[host] : null;
    if (cut < 0 && hl && hl.end - hl.start >= 12 * beatSec) {
      const mid = (hl.start + hl.end) / 2;
      cut = words.findIndex((w, k) => k > hl.from && k < hl.to && w.start >= mid);
      hk = host;
    }
    if (cut < 0) {
      notes.push({
        at: hl ? hl.start : 0,
        kind: "unsung",
        msg: `chữ ${ly.letter}: không tìm thấy câu "${ly.text}" trong tiếng hát`,
      });
      continue;
    }
    const h = out[hk];
    const added: Draft = {
      kind: "letter",
      letter: ly.letter,
      word: ly.word,
      text: ly.text,
      ...(sure ? {} : { status: "guess" as const }),
      start: words[cut].start,
      end: h.end,
      from: cut,
      to: h.to,
      heard: words
        .slice(cut, h.to)
        .map((w) => w.text)
        .join(" "),
    };
    h.end = added.start;
    h.to = cut;
    h.heard = words
      .slice(h.from, cut)
      .map((w) => w.text)
      .join(" ");
    out = [...out.slice(0, hk + 1), added, ...out.slice(hk + 1)];
    used.add(ly);
    notes.push({
      at: added.start,
      kind: "inserted",
      msg: `${at(added)}: chèn chữ ${ly.letter} ("${ly.text}") theo lời${sure ? "" : ", mốc là phỏng đoán"}`,
    });
  }
  // a letter line that runs on into shared lines of the sheet (an outro the parser could not tell apart): cut them off
  for (let j = 0; j < out.length; j++) {
    const l = out[j];
    if (l.kind !== "letter") continue;
    const own = tokensOf(l.text).length;
    if (l.to - l.from < own + 3) continue;
    // the run of sheet lines that explains the most heard words wins
    let bestS = 0;
    let cut = -1;
    let pick: Cand | null = null;
    for (const c of cands) {
      if (c.letter) continue;
      for (let k = l.from + Math.max(2, own - 2); k < l.to - 1 && k <= l.from + own + 3; k++) {
        const win = words.slice(k, Math.min(l.to, k + c.tokens.length)).flatMap((w) => tokensOf(w.text));
        const sim = similarity(win, c.tokens);
        const s = sim * c.tokens.length;
        if (sim >= SURE && s > bestS) {
          bestS = s;
          cut = k;
          pick = c;
        }
      }
    }
    if (!pick) continue;
    const heardOf = (a: number, b: number) =>
      words
        .slice(a, b)
        .map((w) => w.text)
        .join(" ");
    const tail: Draft = {
      kind: "group",
      text: pick.text,
      start: words[cut].start,
      end: l.end,
      from: cut,
      to: l.to,
      heard: heardOf(cut, l.to),
    };
    l.end = tail.start;
    l.to = cut;
    l.heard = heardOf(l.from, cut);
    out = [...out.slice(0, j + 1), tail, ...out.slice(j + 1)];
    for (const p of pick.parts) used.add(p);
  }
  for (const ly of lyrics)
    if (!used.has(ly) && !ly.letter)
      notes.push({
        at: 0,
        kind: "unsung",
        msg: `không tìm thấy câu "${ly.text}" trong tiếng hát`,
      });
  return { lines: out, notes: notes.sort((a, b) => a.at - b.at) };
};
