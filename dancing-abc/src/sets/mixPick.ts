// Which set each letter of a mix comes from: the even, seeded spread on its own, with nothing of the app in it, so the
// scripts (which cannot load the sets' drawings) share it with src/sets/mixed.ts.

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

/**
 * which set (index into `have`) each of the 26 letters comes from, or null when they cannot be shared out.
 * have[s][i] = set s has letter i. The same sets, in the same order, with the same seed give the same answer forever:
 * the even spread and different neighbours where the letters the sets have allow it, else as near as they allow.
 */
export const pickSets = (have: boolean[][], seed: number): number[] | null => {
  const next = rng(seed);
  const order = Array.from({ length: 26 }, () => shuffled([...have.keys()], next));
  const apart = have.length >= 3;
  return assign(have, order, true, apart) ?? assign(have, order, true, false) ?? assign(have, order, false, apart) ?? assign(have, order, false, false);
};
