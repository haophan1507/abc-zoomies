// The mixed letter set: a video with set "mix" and options.mix = { sets, seed } takes each letter from one of the given
// sets, spread evenly and fixed by the seed. A letter keeps everything of its own set (character art, poses, its word,
// action, move and colors); what a video has once (backdrop, stage, fonts, text colors, title, goodbye) comes from one
// neutral base: Sprout, the project's first set, a plain sky over a warm floor that suits every kind of character.
import type { SetDef } from "../kit/types";
import { SETS } from "./registry";

export const MIX_ID = "mix";
/** options.mix of a video with the mixed set: the ids of the sets taking part, and the seed fixing who gets which letter */
export type Mix = { sets: string[]; seed: number };
/** "A".."Z" */
export type Letter = string;

const AZ: Letter[] = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const BASE = "sprout";
/** the title of the intro: the letters are friends from many sets ("ABC" alone looks bare on the title screen) */
const TITLE = "ABC Friends";

/** a set has a letter when it gives its word and, for a picture set, its drawing */
const hasLetter = (set: SetDef, i: number): boolean =>
  !!set.letters[i]?.word && (set.character.kind !== "sprite" || !!set.character.meta[AZ[i]]);

/** ids of the sets that have all 26 letters, in the registry's order */
export const completeSets = (): string[] => SETS.filter((s) => AZ.every((_, i) => hasLetter(s, i))).map((s) => s.id);

/** a small seeded random generator (mulberry32): the same seed gives the same numbers forever */
const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffled = <T>(xs: T[], next: () => number): T[] => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const STEPS = 200_000;

/**
 * which set (index into `have`) each letter comes from, or null. even = every set gets ⌊26/n⌋ or ⌈26/n⌉ letters;
 * apart = neighbouring letters come from different sets. order[i] = the order letter i tries the sets in (seeded).
 */
const assign = (have: boolean[][], order: number[][], even: boolean, apart: boolean): number[] | null => {
  const n = have.length;
  const lo = even ? Math.floor(26 / n) : 0;
  const hi = even ? Math.ceil(26 / n) : 26;
  const extra = 26 - lo * n; // how many sets may reach `hi` when lo < hi
  const count = new Array<number>(n).fill(0);
  const pick: number[] = [];
  let steps = 0;
  const go = (i: number): boolean => {
    if (++steps > STEPS) return false;
    if (i === 26) return true;
    // the letters left must still bring every set up to `lo`
    let short = 0;
    for (const c of count) short += Math.max(0, lo - c);
    if (short > 26 - i) return false;
    const full = lo < hi ? count.filter((c) => c === hi).length : 0;
    for (const s of order[i]) {
      if (!have[s][i] || count[s] >= hi || (apart && i > 0 && pick[i - 1] === s)) continue;
      if (lo < hi && count[s] === lo && full >= extra) continue;
      count[s]++;
      pick.push(s);
      if (go(i + 1)) return true;
      count[s]--;
      pick.pop();
    }
    return false;
  };
  return go(0) ? pick : null;
};

/** the sets a mix names, or what is wrong with it in words */
const setsOf = (mix: Mix): SetDef[] => {
  if (!mix || !Array.isArray(mix.sets) || !mix.sets.length) throw new Error(`bộ chữ trộn cần ít nhất một bộ trong options.mix.sets. Các bộ đang có: ${SETS.map((s) => s.id).join(", ")}`);
  if (!Number.isSafeInteger(mix.seed)) throw new Error(`hạt giống trộn bộ (options.mix.seed) phải là số nguyên, đang là ${JSON.stringify(mix.seed)}`);
  const ids = [...new Set(mix.sets)];
  const bad = ids.filter((id) => !SETS.some((s) => s.id === id));
  if (bad.length) throw new Error(`không có bộ chữ ${bad.map((b) => `"${b}"`).join(", ")} để trộn. Các bộ đang có: ${SETS.map((s) => s.id).join(", ")}`);
  return ids.map((id) => SETS.find((s) => s.id === id) as SetDef);
};

/** which set each letter of the mix comes from (`sets` = the sets to read the ids in; tests may hand in others) */
export const mixOf = (mix: Mix, sets: SetDef[] = SETS): Record<Letter, string> => {
  const chosen = sets === SETS ? setsOf(mix) : mix.sets.map((id) => sets.find((s) => s.id === id) as SetDef);
  const have = chosen.map((s) => AZ.map((_, i) => hasLetter(s, i)));
  const missing = AZ.filter((_, i) => !have.some((h) => h[i]));
  if (missing.length) throw new Error(`không bộ nào trong ${chosen.map((s) => s.id).join(", ")} có chữ ${missing.join(", ")}`);
  const next = rng(mix.seed);
  const order = AZ.map(() => shuffled([...chosen.keys()], next));
  const apart = chosen.length >= 3;
  // the even spread and different neighbours where the letters the sets have allow it, else as near as they allow
  const pick = assign(have, order, true, apart) ?? assign(have, order, true, false) ?? assign(have, order, false, apart) ?? assign(have, order, false, false);
  if (!pick) throw new Error(`không chia được các chữ cho ${chosen.map((s) => s.id).join(", ")}`);
  return Object.fromEntries(AZ.map((u, i) => [u, chosen[pick[i]].id]));
};

const made = new Map<string, SetDef>();

/** the mixed set of a mix: each letter from its own set, the rest from the neutral base (the same object for the same mix) */
export const mixSet = (mix: Mix): SetDef => {
  const key = JSON.stringify([mix?.sets, mix?.seed]);
  const known = made.get(key);
  if (known) return known;
  const map = mixOf(mix);
  const from = AZ.map((u) => SETS.find((s) => s.id === map[u]) as SetDef);
  const base = SETS.find((s) => s.id === BASE) as SetDef;
  const set: SetDef = {
    ...base,
    id: MIX_ID,
    title: TITLE,
    letters: from.map((s, i) => s.letters[i]),
    texts: { goodbye: "Bye bye, friends!", introCast: ["A", "B", "C"] },
    from,
  };
  made.set(key, set);
  return set;
};

/** the set a video names: an ordinary set by its id, or the mixed set ("mix") made from options.mix */
export const setFor = (id: string, options?: Record<string, unknown>): SetDef => {
  if (id === MIX_ID) return mixSet(options?.mix as Mix);
  const set = SETS.find((s) => s.id === id);
  if (!set) throw new Error(`không có bộ chữ "${id}". Các bộ đang có: ${SETS.map((s) => s.id).join(", ")}`);
  return set;
};
