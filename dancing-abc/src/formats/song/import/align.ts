// Lyric sheet + words heard -> when each line of the sheet is sung. The sheet says what is sung, in order;
// the transcript only says when. Lines are matched to the transcript in order (a sequence alignment), so a song
// that walks the alphabet twice never gives verse 1's sound to verse 2's line.
import type { Unit } from "./lyrics.ts";
import { norm, type Word } from "./parse.ts";

export type Note = {
  at: number;
  kind: "unsung" | "placed" | "relistened" | "merged" | "no-word" | "again" | "doubt";
  msg: string;
};

/** a token of the transcript: one word, or one piece of a word the transcriber glued ("A-is-for", "QQ") */
type Tok = { t: string; time: number; end: number; extra: boolean };
/** a lyric unit as found in the sound; start = raw transcript time (seconds), null when it was not heard */
export type Found = {
  unit: Unit;
  /** sung again here, where the sheet has it only once */
  again?: boolean;
  start: number | null;
  /** end of the last word heard for it */
  end: number | null;
  /** 0–1: how well the words heard match the sheet */
  sim: number;
  /** its words were heard well enough, or at least its opening words were, to trust its start */
  sure: boolean;
  /** recite: second each letter name was heard (null = not heard) */
  at?: (number | null)[];
  /** recite: how many letter names were heard as themselves */
  named?: number;
  /** placed in a stretch where nothing was heard: a guess */
  placed?: boolean;
  /** found only in a stretch heard a second time */
  relistened?: boolean;
};

/** below this a match does more harm than good */
const MAYBE = 0.3;
/** a line matched less well than this is marked as a guess; a chorus sung again must match at least this well */
const SURE = 0.5;
/** a one-word line ("Zoom!") needs this much: "worm" is not it, wherever it is */
const ONE_WORD = 0.75;
/** a line taken to be sung again: well matched, a one-word line only when heard (nearly) as it is */
const singsAgain = (sim: number, n: number) => sim >= (n > 1 ? SURE : ONE_WORD);
/** first word heard this many beats or more before the rest of its line: the transcriber stretched it over a silence */
const STRETCHED_BEATS = 4;

const HOMOPHONES: Record<string, string[]> = {
  b: ["bee", "be"],
  c: ["see", "sea", "si"],
  d: ["dee", "du"],
  e: ["ee"],
  g: ["gee", "jee"],
  i: ["eye", "aye"],
  j: ["jay"],
  k: ["kay"],
  o: ["oh", "owe"],
  p: ["pee", "pea"],
  q: ["queue", "cue", "kyu"],
  r: ["are", "ar"],
  t: ["tee", "tea"],
  u: ["you", "yoo"],
  v: ["vee"],
  w: ["double"],
  x: ["ex"],
  y: ["why", "wye"],
  z: ["zee", "zed"],
};

const lev = (a: string, b: string): number => {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};

/** cost of hearing `b` where the sheet says `a`: 0 = same word, 1 = another word */
const sub = (a: string, b: string): number => {
  if (a === b) return 0;
  if (a.length === 1 && HOMOPHONES[a]?.includes(b)) return 0.1;
  if (b.length === 1 && HOMOPHONES[b]?.includes(a)) return 0.1;
  if (a.length < 3 || b.length < 3) return 1;
  // "inch" for "inchworm", "eggg" for "egg", "kingeroo" for "kangaroo"
  if (a.startsWith(b) || b.startsWith(a)) return 0.3;
  const s = 1 - lev(a, b) / Math.max(a.length, b.length);
  return s >= 0.5 ? 1 - s : 1;
};
/** a pair aligned at this cost or less was heard */
const HEARD = 0.5;

const tokensOf = (words: (Word & { extra?: boolean })[]): Tok[] =>
  words.flatMap((w) => {
    // "QQ", "jj", "CCC": a letter name sung two or three times, heard as one word
    const parts = norm(w.text)
      .split(" ")
      .filter(Boolean)
      .flatMap((t) => (/^([a-z])\1{1,2}$/.test(t) ? t.split("") : [t]));
    const step = parts.length > 1 ? Math.max(0, w.end - w.start) / parts.length : 0;
    return parts.map((t, k) => ({
      t,
      time: w.start + k * step,
      end: k + 1 < parts.length ? w.start + (k + 1) * step : w.end,
      extra: !!w.extra,
    }));
  });

/** edit distances of `u` against every window tok[p..p+j), j = 0..len (one row per lyric token, the last row returned) */
const windowCosts = (u: string[], tok: Tok[], p: number, len: number): number[] => {
  let prev = Array.from({ length: len + 1 }, () => 0);
  // a window starts at p: leading heard words are not free
  for (let j = 0; j <= len; j++) prev[j] = j;
  for (let i = 1; i <= u.length; i++) {
    const cur = [i];
    for (let j = 1; j <= len; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + sub(u[i - 1], tok[p + j - 1].t));
    prev = cur;
  }
  return prev;
};

/** which lyric token went with which heard token (the same word, a near one or another one), for one chosen window */
const pairsOf = (u: string[], tok: Tok[], p: number, len: number): { i: number; k: number; cost: number }[] => {
  const d = [Array.from({ length: len + 1 }, (_, j) => j)];
  for (let i = 1; i <= u.length; i++) {
    d[i] = [i];
    for (let j = 1; j <= len; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + sub(u[i - 1], tok[p + j - 1].t));
  }
  const out: { i: number; k: number; cost: number }[] = [];
  for (let i = u.length, j = len; i > 0 && j > 0; ) {
    const c = sub(u[i - 1], tok[p + j - 1].t);
    if (d[i][j] === d[i - 1][j - 1] + c) {
      out.push({ i: i - 1, k: p + j - 1, cost: c });
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j] + 1) i--;
    else j--;
  }
  return out.reverse();
};

const simOf = (cost: number, n: number, len: number) => 1 - cost / Math.max(n, len);
/** what matching a unit of n tokens at this similarity is worth (negative below MAYBE) */
const gain = (sim: number, n: number) => n * (sim - MAYBE);

/** at most this many heard words between two windows of one line for them to be one line sung twice in a row */
const ADJACENT = 2;
/** b starts right after a ends */
const next = (a: Step, b: Step) => b.p - (a.upto ?? a.p + a.len) <= ADJACENT;

/** upto = where the words heard for it end, when that is past the window (a line sung twice in a row) */
type Step = {
  kind: "match" | "again" | "skip";
  u: number;
  p: number;
  len: number;
  upto?: number;
  /** where the line's words begin, when that is before the window */
  open?: number;
};

/**
 * The best monotonic alignment of tok[from, to): every unit, in the sheet's order, takes one window, later than the window
 * before it, or is left out (a match counts only from `minSim` on). repeats: a group unit (a chorus written once) may also
 * take extra windows where it is sung again.
 */
const alignRange = (units: Unit[], tok: Tok[], from: number, to: number, minSim: number, repeats: boolean): Step[] => {
  const K = units.length;
  const m = to - from;
  const maxLen = units.map((u) => Math.ceil(u.tokens.length * 1.5) + 3);
  // costs[u][p - from][j]
  const costs = units.map((u, k) => Array.from({ length: m }, (_, q) => windowCosts(u.tokens, tok, from + q, Math.min(maxLen[k], m - q))));
  const groups = repeats ? units.map((u, k) => (u.kind === "group" ? k : -1)).filter((k) => k >= 0) : [];
  const best = Array.from({ length: K + 1 }, () => new Float64Array(m + 1));
  const choice: Step[][] = Array.from({ length: K + 1 }, () => new Array<Step>(m + 1));
  for (let u = K; u >= 0; u--) {
    for (let q = m; q >= 0; q--) {
      const p = from + q;
      let v = -Infinity;
      let c: Step = { kind: "skip", u, p, len: 0 };
      const offer = (val: number, s: Step) => {
        if (val > v + 1e-9) {
          v = val;
          c = s;
        }
      };
      if (u < K && q < m) {
        const n = units[u].tokens.length;
        const row = costs[u][q];
        for (let j = 1; j < row.length; j++) {
          const sim = simOf(row[j], n, j);
          if (sim > (n > 1 ? minSim : Math.max(minSim, ONE_WORD - 1e-9))) offer(gain(sim, n) + best[u + 1][q + j], { kind: "match", u, p, len: j });
        }
      }
      // leave the unit out (unsung) or skip a heard word; on a tie the unit is left out here, right after the line before
      // it, so a stretch nobody heard lies between that line and the next one (not after a chorus sung again)
      if (u < K) offer(best[u + 1][q], { kind: "skip", u, p, len: 0 });
      if (q < m)
        for (const g of groups) {
          const n = units[g].tokens.length;
          const row = costs[g][q];
          for (let j = 1; j < row.length; j++) {
            const sim = simOf(row[j], n, j);
            if (singsAgain(sim, n)) offer(gain(sim, n) + best[u][q + j], { kind: "again", u: g, p, len: j });
          }
        }
      if (q < m) offer(best[u][q + 1], { kind: "skip", u: -1, p, len: 1 });
      if (u === K && q === m) v = 0;
      best[u][q] = v;
      choice[u][q] = c;
    }
  }
  const steps: Step[] = [];
  for (let u = 0, q = 0; u < K || q < m; ) {
    const c = choice[u][q];
    if (c.kind === "match") {
      steps.push(c);
      u++;
      q += c.len;
    } else if (c.kind === "again") {
      // the same shared line sung twice in a row ("Bye bye! Bye bye! See you!") stays one line
      const prev = steps[steps.length - 1];
      if (prev && prev.kind !== "skip" && prev.u === c.u && next(prev, c)) prev.upto = c.p + c.len;
      else steps.push(c);
      q += c.len;
    } else if (c.u === -1) q++;
    else {
      steps.push(c);
      u++;
    }
  }
  return steps;
};

/** fewest heard words left over that are worth looking at again for lines sung a second time */
const LEFT_OVER = 3;

/**
 * The sheet against the whole transcript (alignRange); then what the song sings again that the sheet has only once (a
 * chorus of letter lines, the whole song played twice): every stretch of heard words no line took is aligned again
 * against the whole sheet. Lines that match it well (SURE) are sung again there; weaker matches are only reported.
 */
const alignUnits = (units: Unit[], tok: Tok[]): { steps: Step[]; doubts: Step[] } => {
  const steps = alignRange(units, tok, 0, tok.length, MAYBE, true);
  const taken = new Uint8Array(tok.length);
  for (const s of steps) if (s.kind !== "skip") taken.fill(1, s.p, s.upto ?? s.p + s.len);
  const doubts: Step[] = [];
  for (let a = 0; a < tok.length; ) {
    if (taken[a]) {
      a++;
      continue;
    }
    let b = a;
    while (b < tok.length && !taken[b]) b++;
    if (b - a >= LEFT_OVER) {
      const got = alignRange(units, tok, a, b, MAYBE, false).filter((x) => x.kind !== "skip");
      const simAt = (x: Step) => simOf(windowCosts(units[x.u].tokens, tok, x.p, x.len)[x.len], units[x.u].tokens.length, x.len);
      const sure = got.map((x) => singsAgain(simAt(x), units[x.u].tokens.length));
      got.forEach((x, k) => {
        // in time order, before the first line of the first pass that comes after it
        let at = steps.findIndex((y) => y.p > x.p);
        if (at < 0) at = steps.length;
        const prev = steps
          .slice(0, at)
          .reverse()
          .find((y) => y.kind !== "skip");
        // right after its own line it is the rest of that line ("E, E, egg" once more), as for a shared line sung twice
        const after = steps.slice(at).find((y) => y.kind !== "skip");
        if (prev && prev.u === x.u && next(prev, x)) prev.upto = x.p + x.len;
        // right before it, the start of that line (the line's opening words heard once more before what matched best)
        else if (after && after.u === x.u && after.kind !== "again" && next(x, after)) after.open = x.p;
        // a weaker match counts when the line next to it in the sheet is sung again next to it (a section sung again)
        else if (sure[k] || (k > 0 && sure[k - 1] && got[k - 1].u === x.u - 1) || (k + 1 < got.length && sure[k + 1] && got[k + 1].u === x.u + 1))
          steps.splice(at, 0, { ...x, kind: "again" });
        else doubts.push(x);
      });
    }
    a = b;
  }
  return { steps, doubts };
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** Every unit of the sheet, in the order it is sung, with when it starts (null = not heard). */
export const findUnits = (
  units: Unit[],
  words: (Word & { extra?: boolean })[],
  beatSec: number,
): { found: Found[]; doubts: { from: number; to: number; unit: Unit }[] } => {
  const tok = tokensOf(words);
  const { steps: all, doubts } = alignUnits(units, tok);
  // a line left out where the sheet has it but found sung elsewhere is not missing
  const steps = all.filter((s) => s.kind !== "skip" || !all.some((x) => x.kind === "again" && x.u === s.u));
  const taken = new Uint8Array(tok.length);
  for (const s of steps) if (s.kind !== "skip") taken.fill(1, s.p, s.upto ?? s.p + s.len);
  const found = steps.map((s): Found => {
    const unit = units[s.u];
    if (s.kind === "skip") return { unit, start: null, end: null, sim: 0, sure: false };
    // the words of the line: its window, from where its opening words were heard when that is before it
    const wp = s.open ?? s.p;
    const pairs = pairsOf(unit.tokens, tok, wp, s.p + s.len - wp);
    // "c c c brow" for "Z, Z, zebra", "I go zee" for "Y goes yawn": the line's letter name heard as another letter
    // just before the window still opens the line (at most two names, within a beat, words no line took)
    let open = wp;
    if (/^[a-z]$/.test(unit.tokens[0]) && !pairs.some((x) => x.i === 0 && x.cost <= HEARD))
      for (let k = wp - 1; k >= wp - 2 && k >= 0 && !taken[k] && /^[a-z]$/.test(tok[k].t) && tok[wp].time - tok[k].time <= 2 * beatSec; k--) open = k;
    const heard = pairs.filter((x) => x.cost <= HEARD);
    const sim = simOf(windowCosts(unit.tokens, tok, s.p, s.len)[s.len], unit.tokens.length, s.len);
    // the window opens on the line's first word, or on what was heard in its place ("BV then" for "V, V, van")
    const anchors = [{ i: 0, k: open }, ...heard.filter((x) => x.k > open)];
    const times = anchors.map((x) => tok[x.k].time);
    let start = times[0];
    // "A@5.50 is@10.70 for@11.00": the first word took the silence before it; count back from the rest
    if (anchors.length >= 3 && times[1] - times[0] >= STRETCHED_BEATS * beatSec) {
      const gap = median(times.slice(2).map((t, k) => (t - times[k + 1]) / Math.max(1, anchors[k + 2].i - anchors[k + 1].i)));
      start = times[1] - gap * Math.max(1, anchors[1].i);
    }
    const last = tok[(s.upto ?? s.p + s.len) - 1];
    // "G is for grapes, jj jj grapes": the rest misheard, but the line clearly starts here
    const opening = Math.min(3, unit.tokens.length);
    const sure = sim >= SURE || heard.filter((x) => x.i < opening).length === opening;
    const out: Found = { unit, start, end: last.end, sim, sure, ...(s.kind === "again" ? { again: true } : {}) };
    if (heard.length && heard.every((x) => tok[x.k].extra)) out.relistened = true;
    if (unit.kind === "recite") {
      // a letter name heard as another one ("U" for "Q") still tells when it was sung
      out.at = unit.letters!.map((l) => {
        const x = pairs.find((q) => q.i === l.tok && (q.cost <= 0.1 || /^[a-z]$/.test(tok[q.k].t)));
        return !x ? null : x.k === open ? start : tok[x.k].time;
      });
      out.named = unit.letters!.filter((l) => pairs.some((q) => q.i === l.tok && q.cost <= 0.1)).length;
    }
    return out;
  });
  return { found, doubts: doubts.map((d) => ({ from: tok[d.p].time, to: tok[d.p + d.len - 1].end, unit: units[d.u] })) };
};

/** stretches where lines of the sheet were not heard, with room for them: [from, to) seconds and the lines */
export type Gap = { from: number; to: number; found: Found[] };

/**
 * Runs of letter or recite lines nobody heard, between the lines around them. A run fits when the stretch gives each of
 * its lines at least `minSec`; one that does not fit is left out (and reported).
 */
export const gapsOf = (found: Found[], minSec: number, endSec: number): Gap[] => {
  const out: Gap[] = [];
  for (let k = 0; k < found.length; ) {
    if (found[k].start !== null) {
      k++;
      continue;
    }
    let e = k;
    while (e < found.length && found[e].start === null) e++;
    const run = found.slice(k, e);
    const prev = [...found.slice(0, k)].reverse().find((f) => f.end !== null);
    const next = found.slice(e).find((f) => f.start !== null);
    const from = prev?.end ?? 0;
    const to = next?.start ?? endSec;
    if (run.some((f) => f.unit.kind !== "group") && to - from >= run.length * minSec) out.push({ from, to, found: run });
    k = e;
  }
  return out;
};
