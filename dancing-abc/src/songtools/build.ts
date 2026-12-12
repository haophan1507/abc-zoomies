// Words heard (+ optional lyric sheet) -> song map and a report for the person checking it.
import { validateSong } from "../engine/song/plan.ts";
import type { SongLine, SongMap } from "../engine/song/types.ts";
import { applyLyrics, type Note } from "./align.ts";
import { parseLyrics } from "./lyrics.ts";
import { splitLines, type Draft, type Word } from "./parse.ts";

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Line starts move to the nearest beat; two lines landing on one beat keep their order one beat apart. */
export const snapToBeats = (lines: SongLine[], bpm: number, firstBeatSec: number): SongLine[] => {
  const beatSec = 60 / bpm;
  let last = -Infinity;
  return lines.map((l) => {
    let b = Math.round((l.start - firstBeatSec) / beatSec);
    const clash = b <= last;
    if (clash) b = last + 1;
    last = b;
    const start = Math.max(0, r3(firstBeatSec + b * beatSec));
    const out = { ...l, start, ...(clash ? { status: "guess" as const } : {}) };
    return out.kind === "recite" ? { ...out, letters: out.letters.map((x) => ({ letter: x.letter, at: r3(Math.max(start, x.at)) })) } : out;
  });
};

const strip = (d: Draft): SongLine => {
  const line: Partial<Draft> = { ...d };
  delete line.end;
  delete line.from;
  delete line.to;
  delete line.heard;
  return line as SongLine;
};

export const buildSongMap = (o: { words: Word[]; lyricsText?: string; bpm: number; firstBeatSec: number; endSec: number; audio: string }): { map: SongMap; notes: Note[] } => {
  const beatSec = 60 / o.bpm;
  let drafts = splitLines(o.words, beatSec);
  let notes: Note[] = [];
  if (o.lyricsText !== undefined) ({ lines: drafts, notes } = applyLyrics(drafts, o.words, parseLyrics(o.lyricsText), beatSec));
  // no lyric sheet: every word is only what the machine heard
  else drafts = drafts.map((d) => (d.kind === "letter" ? { ...d, status: "guess" as const } : d));
  const lines = snapToBeats(drafts.map(strip), o.bpm, o.firstBeatSec);
  return { map: { audio: o.audio, bpm: o.bpm, firstBeatSec: o.firstBeatSec, endSec: r3(o.endSec), lines }, notes };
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
      l.kind === "recite" ? `đọc ${l.letters.length} chữ` : l.text,
    ].join("  "),
  );
  const v = validateSong(map);
  return [
    `${map.audio} · ${map.bpm} BPM · phách đầu ${map.firstBeatSec}s · hết tiếng ${map.endSec}s`,
    "   giây  phách  loại    chữ từ          t.thái lời",
    ...rows,
    ...(notes.length ? ["", "Ghi chú:", ...notes.map((n) => `  [${n.kind}] ${n.msg}`)] : []),
    ...(v.errors.length ? ["", "LỖI:", ...v.errors.map((e) => `  ${e}`)] : []),
    "",
    `Thiếu: ${v.missing.length ? v.missing.join(", ") : "(không)"}`,
    `Câu đoán: ${map.lines.filter((l) => l.status === "guess").length}`,
  ].join("\n");
};
