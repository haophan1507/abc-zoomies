// Lyrics as a dictionary for the transcript: the audio decides what is sung and when,
// the lyric sheet fixes misheard words and letters and finds lines the transcript lost.
import type { LetterLine } from "../engine/song/types.ts";
import type { Lyric } from "./lyrics.ts";
import { norm, type Draft, type Word } from "./parse.ts";

export type Note = { at: number; kind: "fixed-word" | "fixed-letter" | "inserted" | "unsung" | "extra"; msg: string };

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

const tokensOf = (s: string) => norm(s).split(" ").filter(Boolean);
const at = (l: Draft) => `${l.start.toFixed(1)}s`;

export const applyLyrics = (lines: Draft[], words: Word[], lyrics: Lyric[], beatSec: number): { lines: Draft[]; notes: Note[] } => {
  const notes: Note[] = [];
  const used = new Set<Lyric>();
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
    let best: Lyric | null = null;
    let score = 0;
    for (const ly of lyrics) {
      if (ly.recite) continue;
      const s = similarity(heard, ly.tokens) + (line.kind === "letter" && ly.letter === line.letter ? SAME_LETTER : 0);
      if (s > score) {
        best = ly;
        score = s;
      }
    }
    if (!best || score < MAYBE) {
      notes.push({ at: line.start, kind: "extra", msg: `${at(line)}: không thấy trong lời, giữ như máy nghe: "${line.heard}"` });
      return { ...line, status: "guess" as const };
    }
    used.add(best);
    const flag = score < SURE ? { status: "guess" as const } : {};
    const place = { start: line.start, end: line.end, from: line.from, to: line.to, heard: line.heard, ...(line.scene ? { scene: line.scene } : {}) };
    if (!best.letter) {
      if (line.kind !== "letter") return { ...place, kind: "group", text: best.text, ...flag };
      // heard as a letter line, but the sheet has a shared line here: keep the sheet, and say so
      notes.push({ at: line.start, kind: "fixed-letter", msg: `${at(line)}: nghe là câu của chữ ${line.letter} ("${line.heard}") nhưng lời là câu chung ("${best.text}")` });
      return { ...place, kind: "group", text: best.text, status: "guess" as const };
    }
    if (line.kind !== "letter" || line.letter !== best.letter)
      notes.push({ at: line.start, kind: "fixed-letter", msg: `${at(line)}: nghe "${line.heard}" → lời chữ ${best.letter} ("${best.text}")` });
    else if (line.word !== best.word)
      notes.push({ at: line.start, kind: "fixed-word", msg: `${at(line)} ${best.letter}: nghe "${line.word}" → lấy theo lời "${best.word}"` });
    return { ...place, kind: "letter", letter: best.letter, word: best.word, text: best.text, ...flag };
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
    const h = host >= 0 ? out[host] : null;
    let cut = -1;
    if (h) {
      // best window of heard words inside the host line that sounds like the lyric line
      let bestS = MAYBE;
      for (let k = h.from + 3; k + 2 < h.to; k++) {
        const win = words.slice(k, Math.min(h.to, k + ly.tokens.length)).flatMap((w) => tokensOf(w.text));
        const s = similarity(win, ly.tokens);
        if (s > bestS) {
          bestS = s;
          cut = k;
        }
      }
      // nothing recognisable, but the host runs for two lines: give the second half to the lost letter
      if (cut < 0 && h.end - h.start >= 12 * beatSec) {
        const mid = (h.start + h.end) / 2;
        cut = words.findIndex((w, k) => k > h.from && k < h.to && w.start >= mid);
      }
    }
    if (!h || cut < 0) {
      notes.push({ at: h ? h.start : 0, kind: "unsung", msg: `chữ ${ly.letter}: không tìm thấy câu "${ly.text}" trong tiếng hát` });
      continue;
    }
    const added: Draft = {
      kind: "letter",
      letter: ly.letter,
      word: ly.word,
      text: ly.text,
      status: "guess",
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
    out = [...out.slice(0, host + 1), added, ...out.slice(host + 1)];
    used.add(ly);
    notes.push({ at: added.start, kind: "inserted", msg: `${at(added)}: chèn chữ ${ly.letter} ("${ly.text}") theo lời, mốc là phỏng đoán` });
  }
  for (const ly of lyrics) if (!used.has(ly) && !ly.letter) notes.push({ at: 0, kind: "unsung", msg: `không tìm thấy câu "${ly.text}" trong tiếng hát` });
  return { lines: out, notes: notes.sort((a, b) => a.at - b.at) };
};
