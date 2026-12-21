// Which stretches of a video would make a good Short, for the page that picks them (shorts.ts). Measured, not guessed from
// the words: how loud the music is and how much the picture moves (ffmpeg, a few seconds, kept while the file stays the
// same). Every run of parts of MIN_SEC to MAX_SEC is scored against the others of the same video: lively all through, a
// strong first seconds (where people swipe away), and an end where a phrase ends. Nobody's views are known here: it is a
// place to start from, and the page says so.
import { execFile } from "node:child_process";
import type { ShortPart } from "../../src/formats/cliTypes.ts";

export type Suggestion = { picks: number[]; start: number; end: number; why: string[] };
type Curve = { t: number; v: number }[];
type Measures = { sound: Curve; picture: Curve };

const MIN_SEC = 15;
const MAX_SEC = 40;
const OPENING_SEC = 3;
const HOW_MANY = 3;

// The values ffmpeg prints for `key`, by time; none when it cannot (a video without sound).
function curve(file: string, args: string[], key: string): Promise<Curve> {
  return new Promise((resolve) => {
    execFile("ffmpeg", ["-hide_banner", "-nostdin", "-v", "error", "-i", file, ...args, "-f", "null", "-"], { maxBuffer: 64 * 1024 ** 2, timeout: 120_000, windowsHide: true }, (err, out) => {
      const points: Curve = [];
      let t = 0;
      for (const line of err ? [] : out.split("\n")) {
        const at = /pts_time:([\d.]+)/.exec(line);
        if (at) t = Number(at[1]);
        else if (line.startsWith(`${key}=`)) {
          const v = Number(line.slice(key.length + 1));
          if (Number.isFinite(v)) points.push({ t, v });
        }
      }
      resolve(points);
    });
  });
}

// the last videos measured; asked for twice at once, measured once
const kept = new Map<string, Promise<Measures>>();
function measure(file: string, at: number): Promise<Measures> {
  const key = `${at}|${file}`;
  let m = kept.get(key);
  if (!m) {
    m = Promise.all([
      curve(file, ["-vn", "-af", "ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.M:file=-"], "lavfi.r128.M"),
      curve(file, ["-an", "-vf", "fps=5,scale=160:90,signalstats,metadata=mode=print:key=lavfi.signalstats.YDIF:file=-"], "lavfi.signalstats.YDIF"),
    ]).then(([sound, picture]) => ({ sound: sound.map((p) => ({ t: p.t, v: Math.max(-50, p.v) })), picture }));
    kept.set(key, m);
    if (kept.size > 20) kept.delete(kept.keys().next().value!);
  }
  return m;
}

const mean = (c: Curve, a: number, b: number) => {
  const inside = c.filter((p) => p.t >= a && p.t < b);
  return inside.length ? inside.reduce((s, p) => s + p.v, 0) / inside.length : 0;
};
// each value as its place among the others, 0 to 1 (all the same = 0.5)
const ranks = (values: number[]) => values.map((v) => (values.filter((x) => x < v).length + values.filter((x) => x === v).length / 2) / values.length);

export async function suggest(file: string, at: number, parts: ShortPart[]): Promise<Suggestion[]> {
  const runs: { from: number; to: number; start: number; end: number }[] = [];
  for (let from = 0; from < parts.length; from++) {
    if (parts[from].opens === false) continue;
    for (let to = from; to < parts.length; to++) {
      // parts with a gap between them are not one run
      if (to > from && Math.abs(parts[to].start - parts[to - 1].end) > 0.001) break;
      const sec = parts[to].end - parts[from].start;
      if (sec > MAX_SEC) break;
      if (sec >= MIN_SEC) runs.push({ from, to, start: parts[from].start, end: parts[to].end });
    }
  }
  if (!runs.length) return [];
  const { sound, picture } = await measure(file, at);
  const sounds = ranks(runs.map((r) => mean(sound, r.start, r.end)));
  const pictures = ranks(runs.map((r) => mean(picture, r.start, r.end)));
  const openSound = ranks(runs.map((r) => mean(sound, r.start, r.start + OPENING_SEC)));
  const openPicture = ranks(runs.map((r) => mean(picture, r.start, r.start + OPENING_SEC)));
  const scored = runs.map((r, i) => {
    const opening = (openSound[i] + openPicture[i]) / 2;
    const closes = parts[r.to].closes === true;
    const why = [
      [opening, "vào đoạn là cuốn ngay"],
      [sound.length ? sounds[i] : 0, "nhạc sôi động"],
      [picture.length ? pictures[i] : 0, "hình chuyển động nhiều"],
    ] as [number, string][];
    return {
      r,
      score: 0.3 * opening + 0.25 * sounds[i] + 0.25 * pictures[i] + (closes ? 0.2 : 0),
      why: [...why.filter(([v]) => v >= 0.6).sort((a, b) => b[0] - a[0]).map(([, w]) => w), ...(closes ? ["kết trọn câu"] : [])],
    };
  });
  scored.sort((a, b) => b.score - a.score);
  const chosen: typeof scored = [];
  for (const s of scored) {
    // another place in the video each time, not the same one a line longer
    const apart = chosen.every((c) => Math.min(c.r.end, s.r.end) - Math.max(c.r.start, s.r.start) < 0.35 * Math.min(c.r.end - c.r.start, s.r.end - s.r.start));
    if (apart) chosen.push(s);
    if (chosen.length === HOW_MANY) break;
  }
  return chosen.map(({ r, why }) => ({ picks: Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i), start: r.start, end: r.end, why }));
}
