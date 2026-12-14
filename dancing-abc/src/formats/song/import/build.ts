// Words heard (+ optional lyric sheet) -> song map and a report for the person checking it.
// With a sheet, the sheet says what is sung (letter, word, text) and the sound only when; without one,
// the lines are cut from what the machine heard and every letter line is a guess.
import { MIN_LETTER, validateSong } from "../plan.ts";
import type { GroupLine, LetterLine, ReciteLine, SongLine, SongMap } from "../types.ts";
import { findUnits, gapsOf, type Found, type Gap, type Note } from "./align.ts";
import { parseLyrics } from "./lyrics.ts";
import { splitLines, type Word } from "./parse.ts";

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r1 = (v: number) => v.toFixed(1);

/**
 * The transcriber's word times run late, by a steady amount within a song: in the four songs checked by hand the first
 * word of a line came 0.0–0.5 s after the beat the line starts on, mostly 0.1–0.3 s, and the songs' own lags were
 * 0.16, 0.16, 0.20 and 0.26 s. So each song measures its lag (the one, between 0 and MAX_LAG, that puts the most line
 * starts within SNAP of a beat); with fewer than four lines heard it is LAG. A line then starts on the beat nearest
 * (heard time - lag) when that beat is within SNAP of it, else at the time heard. Once the lag is taken off, nearly nine
 * starts in ten lie within 0.15 s of a beat; a wider SNAP (never more than a third of a beat) would pick wrong beats.
 */
const LAG = 0.17;
const MAX_LAG = 0.4;
const SNAP = 0.15;

const snapTol = (beatSec: number) => Math.min(SNAP, beatSec / 3);
const offBeat = (t: number, beatSec: number, firstBeatSec: number) => {
  const x = (t - firstBeatSec) / beatSec;
  return Math.abs(x - Math.round(x)) * beatSec;
};
const nearestBeat = (t: number, beatSec: number, firstBeatSec: number) => firstBeatSec + Math.round((t - firstBeatSec) / beatSec) * beatSec;
/** the lag that fits this song's heard line starts best (ties: the one nearest LAG) */
const lagOf = (starts: number[], beatSec: number, firstBeatSec: number): number => {
  // a lag near a beat cannot be told from one a beat smaller (at 150 BPM a beat is 0.4 s): it stays under half a beat,
  // so the measure never moves a whole song by a beat
  const top = Math.min(MAX_LAG, 0.45 * beatSec);
  const usual = Math.min(LAG, top);
  if (starts.length < 4) return usual;
  let best = usual;
  let most = -1;
  for (let c = 0; c <= top * 100 + 1e-9; c++) {
    const lag = c / 100;
    const n = starts.filter((t) => offBeat(t - lag, beatSec, firstBeatSec) <= snapTol(beatSec)).length;
    if (n > most || (n === most && Math.abs(lag - usual) < Math.abs(best - usual))) {
      most = n;
      best = lag;
    }
  }
  // the middle of the starts that fit, not the edge of the window that first takes them all
  const fit = starts.map((t) => t - nearestBeat(t - best, beatSec, firstBeatSec)).filter((r) => Math.abs(r - best) <= snapTol(beatSec));
  return Math.min(top, Math.max(0, median(fit)));
};
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** a stretch of the song heard a second time on its own (scripts/song/import.mjs), in song seconds */
export type Relisten = { from: number; to: number; words: Word[] };

/** a line while it is built: row and parts say which lyric row a letter line came from and how many letters that row teaches */
type Line = SongLine & { row?: number; parts?: number };
/** only the fields of the song map */
const strip = (l: Line & { end?: number; from?: number; to?: number; heard?: string }): SongLine => {
  const out = { ...l };
  for (const k of ["row", "parts", "end", "from", "to", "heard"] as const) delete out[k];
  return out;
};

/** the beat a heard time belongs to, or the time itself when no beat is near */
const snapHeard = (t: number, lag: number, beatSec: number, firstBeatSec: number) => {
  const at = firstBeatSec + Math.round((t - lag - firstBeatSec) / beatSec) * beatSec;
  return Math.abs(t - lag - at) <= snapTol(beatSec) ? at : t;
};

/** Starts in order and never equal: a line that would start on or before the one above it moves to the next beat after it, as a guess. */
const keepOrder = (lines: Line[], beatSec: number, firstBeatSec: number): Line[] => {
  let last = -Infinity;
  return lines.map((l) => {
    let start = Math.max(0, l.start);
    let clash = false;
    if (start <= last + 1e-6) {
      start = firstBeatSec + (Math.floor((last - firstBeatSec) / beatSec + 1e-6) + 1) * beatSec;
      clash = true;
    }
    last = start;
    const out = {
      ...l,
      start: r3(start),
      ...(clash ? { status: "guess" as const } : {}),
    };
    if (out.kind !== "recite") return out;
    let prev = out.start;
    return {
      ...out,
      letters: out.letters.map((x) => ({
        letter: x.letter,
        at: (prev = r3(Math.max(prev, x.at))),
      })),
    };
  });
};

/** heard letter times (null = not heard) -> a time for every letter: between two heard ones evenly, outside them at the usual pace */
const fillTimes = (at: (number | null)[], from: number, pace: number): number[] => {
  const known = at.map((t, k) => (t === null ? -1 : k)).filter((k) => k >= 0);
  if (!known.length) return at.map((_, k) => from + k * pace);
  const steps = known.slice(1).map((k, j) => (at[k]! - at[known[j]]!) / (k - known[j]));
  const usual = steps.length ? [...steps].sort((a, b) => a - b)[Math.floor(steps.length / 2)] : pace;
  return at.map((t, k) => {
    if (t !== null) return t;
    const before = [...known].reverse().find((j) => j < k);
    const after = known.find((j) => j > k);
    if (before !== undefined && after !== undefined) return at[before]! + ((at[after]! - at[before]!) * (k - before)) / (after - before);
    return before !== undefined ? at[before]! + (k - before) * usual : at[after!]! - (after! - k) * usual;
  });
};

/** lines sung again, short: "chữ A, B, C, đọc tên chữ A–Z và 2 câu chung" */
const shortList = (fs: Found[]) => {
  const letters = fs.filter((f) => f.unit.kind === "letter").map((f) => f.unit.letter);
  const recites = fs.filter((f) => f.unit.kind === "recite");
  const shared = fs.filter((f) => f.unit.kind === "group").length;
  return [letters.length ? `chữ ${letters.join(", ")}` : "", recites.length ? lettersOf(recites) : "", shared ? `${shared} câu chung` : ""]
    .filter(Boolean)
    .join(" và ");
};
const lettersOf = (fs: Found[]) =>
  fs
    .map((f) =>
      f.unit.kind === "letter"
        ? `chữ ${f.unit.letter}`
        : f.unit.kind === "recite"
          ? `đọc tên chữ ${f.unit.letters![0].letter}–${f.unit.letters![f.unit.letters!.length - 1].letter}`
          : `"${f.unit.text}"`,
    )
    .join(", ");

const fromLyrics = (o: { words: Word[]; lyricsText: string; bpm: number; firstBeatSec: number; endSec: number; relistened: Relisten[] }) => {
  const beatSec = 60 / o.bpm;
  const notes: Note[] = [];
  // what the second listen heard where the first heard nothing (the clip overlaps the words around the stretch)
  const extra = o.relistened.flatMap((r) =>
    r.words.filter((w) => w.start >= r.from && w.start < r.to && !o.words.some((x) => Math.abs(x.start - w.start) < 0.3)).map((w) => ({ ...w, extra: true })),
  );
  const words = [...o.words, ...extra].sort((a, b) => a.start - b.start);
  const units = parseLyrics(o.lyricsText);
  const { found, doubts } = findUnits(units, words, beatSec);

  // lines nobody heard: placed evenly in the stretch where they belong when it has room for them, else left out;
  // when most of the sheet was not heard at all, it is probably the words of another song: nothing is placed
  const heard = found.filter((f) => f.start !== null && !f.again).length;
  const foreign = heard * 2 < units.length;
  if (foreign)
    notes.push({
      at: 0,
      kind: "unsung",
      msg: `máy chỉ tìm thấy ${heard} trong ${units.length} câu của lời trong tiếng hát: lời này có đúng là của bài này không? Các câu không tìm thấy không được đưa vào bản đồ.`,
    });
  const gaps = foreign ? [] : gapsOf(found, MIN_LETTER * beatSec, o.endSec);
  for (const g of gaps) {
    const span = (g.to - g.from) / g.found.length;
    g.found.forEach((f, k) => {
      f.start = nearestBeat(g.from + k * span, beatSec, o.firstBeatSec);
      f.placed = true;
      if (f.unit.kind === "recite") f.at = f.unit.letters!.map(() => null);
    });
    const covered = o.relistened.some((r) => r.from <= g.from + 0.5 && r.to >= g.to - 0.5);
    notes.push({
      at: g.from,
      kind: "placed",
      msg: `${r1(g.from)}–${r1(g.to)}s: máy không nghe ra ${lettersOf(g.found)}${covered ? ", kể cả khi nghe lại riêng đoạn này" : ""}. Đã đặt các câu đó đều vào khoảng này, đúng nhịp, và đánh dấu đoán: hãy nghe thử từng câu và chỉnh giờ bắt đầu.`,
    });
  }
  for (const f of found)
    if (f.start === null)
      notes.push({
        at: 0,
        kind: "unsung",
        msg: `không tìm thấy câu "${f.unit.text}" trong tiếng hát: bản đồ không có câu này`,
      });
  const relistened = found.filter((f) => f.relistened);
  if (relistened.length)
    notes.push({
      at: relistened[0].start!,
      kind: "relistened",
      msg: `nghe lại riêng đoạn máy bỏ sót: thấy ${lettersOf(relistened)}`,
    });
  // lines sung again where the sheet has them once: one note per run of them
  for (let k = 0; k < found.length; k++) {
    if (!found[k].again) continue;
    let e = k;
    while (e + 1 < found.length && found[e + 1].again) e++;
    const run = found.slice(k, e + 1);
    if (run.some((f) => f.unit.kind !== "group"))
      notes.push({
        at: run[0].start!,
        kind: "again",
        msg: `${r1(run[0].start!)}–${r1(run[run.length - 1].end!)}s: bài hát lại ${shortList(run)} mà lời chỉ viết một lần: đã thêm các câu này một lần nữa`,
      });
    k = e;
  }
  for (const d of doubts)
    notes.push({
      at: d.from,
      kind: "doubt",
      msg: `${r1(d.from)}–${r1(d.to)}s: tiếng hát ở đây nghe gần giống câu "${d.unit.text}" nhưng không chắc, nên chưa đưa vào bản đồ: hãy nghe thử đoạn này`,
    });
  for (const u of units)
    if (u.notWord)
      notes.push({
        at: 0,
        kind: "no-word",
        msg: `câu "${u.text}": "${u.notWord}" không bắt đầu bằng chữ ${u.letter}, nên câu này không dạy từ nào (không có thẻ từ)`,
      });

  const lag = lagOf(
    found.filter((f) => f.start !== null && !f.placed).map((f) => f.start!),
    beatSec,
    o.firstBeatSec,
  );
  let lines: Line[] = found
    .filter((f) => f.start !== null)
    .map((f): Line => {
      const u = f.unit;
      const start = f.placed ? f.start! : snapHeard(f.start!, lag, beatSec, o.firstBeatSec);
      const guess = f.placed || !f.sure ? { status: "guess" as const } : {};
      if (u.kind === "letter")
        return {
          kind: "letter",
          start,
          letter: u.letter!,
          ...(u.word ? { word: u.word } : {}),
          text: u.text,
          ...guess,
          row: u.row,
          parts: u.parts,
        } satisfies LetterLine & { row: number; parts: number };
      if (u.kind === "group")
        return {
          kind: "group",
          start,
          text: u.text,
          ...guess,
        } satisfies GroupLine;
      const heard = f.at!.map((t) => (t === null ? null : t - lag));
      const few = (f.named ?? 0) * 2 < heard.length;
      const at = fillTimes(heard, start, beatSec);
      return {
        kind: "recite",
        start,
        letters: u.letters!.map((l, k) => ({
          letter: l.letter,
          at: r3(at[k]),
        })),
        ...(f.placed || few || !f.sure ? { status: "guess" as const } : {}),
      } satisfies ReciteLine;
    });
  lines = keepOrder(lines, beatSec, o.firstBeatSec);

  // a letter line too short to show (MIN_LETTER beats): a row teaching several letters stays one line; two rows sung in a
  // rush become one line, of the first letter (a letter line just before a shared line or the end, of the letter before it)
  const endOf = (k: number) => (k + 1 < lines.length ? lines[k + 1].start : o.endSec);
  const tooShort = (k: number) => lines[k].kind === "letter" && (endOf(k) - lines[k].start) / beatSec < MIN_LETTER - 1e-6;
  for (let k = 0; k < lines.length; k++) {
    if (!tooShort(k)) continue;
    const l = lines[k] as LetterLine & Line;
    const prev = lines[k - 1];
    const next = lines[k + 1];
    const sameRow = (x: Line | undefined) => x?.kind === "letter" && (x.parts ?? 1) > 1 && x.row === l.row;
    let keep: LetterLine & Line;
    let gone: LetterLine & Line;
    if (sameRow(prev) && !sameRow(next)) [keep, gone] = [prev as LetterLine & Line, l];
    else if (next?.kind === "letter") [keep, gone] = [l, next as LetterLine & Line];
    else if (prev?.kind === "letter") [keep, gone] = [prev as LetterLine & Line, l];
    else continue;
    keep.text += ` ${gone.text}`;
    lines.splice(lines.indexOf(gone), 1);
    notes.push({
      at: keep.start,
      kind: "merged",
      msg: `${r1(keep.start)}s: "${keep.text}" hát quá nhanh để mỗi chữ một cảnh (cần ít nhất ${MIN_LETTER} phách mỗi chữ): giữ một câu cho chữ ${keep.letter}; chữ ${gone.letter} ở đây không có câu riêng`,
    });
    k = Math.max(-1, lines.indexOf(keep) - 1);
  }

  // a shared line too short to be a scene of its own ("Zoom!" at the very end) goes with the shared line before it
  lines = lines.filter((l, k) => {
    const prev = lines[k - 1];
    if (l.kind !== "group" || !prev || prev.kind !== "group" || (endOf(k) - l.start) / beatSec >= 2) return true;
    prev.text += ` / ${l.text}`;
    return false;
  });
  // worth hearing again: a stretch where the transcriber heard (next to) nothing, not one full of words that are not the sheet's
  const hole = (g: Gap) => words.filter((w) => w.start > g.from && w.start < g.to).length <= g.found.length;
  const missing = gaps
    .filter((g) => hole(g) && !o.relistened.some((r) => r.from <= g.from + 0.5 && r.to >= g.to - 0.5))
    .map((g) => ({ from: g.from, to: g.to }));
  return {
    lines: lines.map(strip),
    notes: notes.sort((a, b) => a.at - b.at),
    gaps: missing,
  };
};

/**
 * gaps = stretches where lines of the sheet were not heard and that were not heard again yet: the import listens to
 * them once more on their own and builds again with what it heard as `relistened`.
 */
export const buildSongMap = (o: {
  words: Word[];
  lyricsText?: string;
  bpm: number;
  firstBeatSec: number;
  endSec: number;
  audio: string;
  relistened?: Relisten[];
}): { map: SongMap; notes: Note[]; gaps: { from: number; to: number }[] } => {
  const beatSec = 60 / o.bpm;
  const head = {
    audio: o.audio,
    bpm: o.bpm,
    firstBeatSec: o.firstBeatSec,
    endSec: r3(o.endSec),
  };
  if (o.lyricsText !== undefined && parseLyrics(o.lyricsText).length) {
    const { lines, notes, gaps } = fromLyrics({
      ...o,
      lyricsText: o.lyricsText,
      relistened: o.relistened ?? [],
    });
    return { map: { ...head, lines }, notes, gaps };
  }
  // no lyric sheet: every word is only what the machine heard
  const split = splitLines(o.words, beatSec);
  const lag = lagOf(
    split.map((d) => d.start),
    beatSec,
    o.firstBeatSec,
  );
  const drafts = split.map((d) =>
    strip({
      ...d,
      start: snapHeard(d.start, lag, beatSec, o.firstBeatSec),
      ...(d.kind === "letter" ? { status: "guess" as const } : {}),
    }),
  );
  return {
    map: { ...head, lines: keepOrder(drafts, beatSec, o.firstBeatSec) },
    notes: [],
    gaps: [],
  };
};

export const formatReport = (map: SongMap, notes: Note[]): string => {
  const beat = (s: number) => ((s - map.firstBeatSec) * map.bpm) / 60;
  const rows = map.lines.map((l) =>
    [
      l.start.toFixed(2).padStart(7),
      beat(l.start).toFixed(0).padStart(5),
      l.kind.padEnd(6),
      (l.kind === "letter" ? l.letter : "-").padEnd(2),
      (l.kind === "letter" ? (l.word ?? "") : "").padEnd(10),
      (l.status === "guess" ? "ĐOÁN" : "ok").padEnd(4),
      l.kind === "recite" ? `đọc tên ${l.letters.map((x) => x.letter).join(" ")}` : l.text,
    ].join("  "),
  );
  const v = validateSong(map);
  return [
    `${map.audio} · ${map.bpm} BPM · phách đầu ${map.firstBeatSec}s · hết tiếng ${map.endSec}s`,
    "   giây  phách  loại    chữ từ          t.thái lời",
    ...rows,
    ...(notes.length ? ["", "Ghi chú:", ...notes.map((n) => `  ${n.msg}`)] : []),
    ...(v.errors.length ? ["", "LỖI:", ...v.errors.map((e) => `  ${e}`)] : []),
    "",
    `Thiếu (chữ không có câu nào, kể cả câu đọc tên chữ): ${v.missing.length ? v.missing.join(", ") : "(không)"}`,
    `Câu đoán (nên nghe lại): ${map.lines.filter((l) => l.status === "guess").length}`,
    `Đoạn nghe giống lời mà chưa đưa vào bản đồ (nên nghe thử): ${notes.filter((n) => n.kind === "doubt").length || "(không)"}`,
  ].join("\n");
};
