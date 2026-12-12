// Which letter set suits a song. A picture (sprite) set was drawn for fixed words, so it suits a song
// that sings those words; a code-drawn set shows whatever word the song sings.
import type { SongMap } from "../engine/song/types.ts";
import { wordMismatches } from "./check.ts";

/** words = the 26 words a picture set was drawn for; null = code-drawn, any word */
export type SetInfo = { id: string; words: string[] | null };
export type Fit = { id: string; fixed: boolean; same: number; total: number; diff: string[] };

export const fitOf = (map: SongMap, set: SetInfo): Fit => {
  const seen = new Set<string>();
  for (const l of map.lines) if (l.kind === "letter" && l.word) seen.add(l.letter);
  const diff = set.words ? wordMismatches(map, set.words) : [];
  return { id: set.id, fixed: set.words !== null, same: seen.size - diff.length, total: seen.size, diff };
};

const hash = (s: string) => {
  let h = 2166136261;
  for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619);
  return h >>> 0;
};

/**
 * Best first: picture sets drawn for exactly these words, then the code-drawn sets, then picture sets that only partly fit.
 * The code-drawn sets start at a place that depends on `seed` (the song id), so different songs get different looks.
 */
export const rankSets = (map: SongMap, sets: SetInfo[], seed: string): Fit[] => {
  const fits = sets.map((s) => fitOf(map, s));
  const exact = fits.filter((f) => f.fixed && f.total > 0 && f.same === f.total);
  const free = fits.filter((f) => !f.fixed);
  const from = free.length ? hash(seed) % free.length : 0;
  const partial = fits.filter((f) => f.fixed && !exact.includes(f)).sort((a, b) => b.same - a.same);
  return [...exact, ...free.slice(from), ...free.slice(0, from), ...partial];
};

export const pickSet = (map: SongMap, sets: SetInfo[], seed: string): string => rankSets(map, sets, seed)[0].id;

/** The "which set" part of the import report. */
export const formatFits = (ranked: Fit[]): string => {
  const exact = ranked.filter((f) => f.fixed && f.total > 0 && f.same === f.total);
  const free = ranked.filter((f) => !f.fixed);
  const partial = ranked.filter((f) => f.fixed && !exact.includes(f));
  const out = ["Bộ chữ hợp với bài:"];
  if (exact.length) out.push(`  hình vẽ đúng các từ của bài: ${exact.map((f) => f.id).join(", ")}`);
  if (free.length) out.push(`  vẽ bằng code, hiện đúng từ của bài nào cũng được: ${free.map((f) => f.id).join(", ")}`);
  for (const f of partial) out.push(`  ${f.id}: hình chỉ khớp ${f.same}/${f.total} từ (lệch: ${f.diff.slice(0, 4).join("; ")}${f.diff.length > 4 ? "; …" : ""})`);
  if (ranked.length) out.push(`  → tự chọn (--set auto): ${ranked[0].id}`);
  return out.join("\n");
};
