// What a quiz video can be told besides its script: how many letters, which wrong letters, how the answer is shown, the backdrop.
// Plain TypeScript, read by the video, the command line and the app's page (through cli.ts).
import { z } from "zod";
import type { PlaceMark, TimeOfDay } from "../../kit/places.ts";
import { SHARED_PLACES } from "../../kit/scenery/places.ts";
import type { QuizRound, QuizScript } from "./types.ts";

export const COUNTS = [3, 4, 6] as const;
export const DISTRACTORS = ["random", "alike"] as const;
export const REVEALS = ["jump", "spotlight", "balloon"] as const;
export const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: "day", label: "Ban ngày" },
  { id: "sunset", label: "Hoàng hôn" },
  { id: "night", label: "Ban đêm" },
];
export { SHARED_PLACES };

/** count = letters on screen per round (the answer included); seed fixes the wrong letters and the answer's place */
export type QuizOptions = {
  count: 3 | 4 | 6;
  distractors: (typeof DISTRACTORS)[number];
  reveal: (typeof REVEALS)[number];
  place?: string;
  time?: TimeOfDay;
  placeEvery: number;
  seed: number;
  /** the mixed set (set "mix", src/sets/mixed.ts): the sets it takes letters from and the seed of how they share them */
  mix?: { sets: string[]; seed: number };
};

export const DEFAULT_OPTIONS: QuizOptions = { count: 4, distractors: "random", reveal: "jump", placeEvery: 0, seed: 0 };

export const quizOptionsSchema: z.ZodType<QuizOptions> = z.object({
  count: z.union([z.literal(3), z.literal(4), z.literal(6)]),
  distractors: z.enum(DISTRACTORS),
  reveal: z.enum(REVEALS),
  place: z.string().optional(),
  time: z.enum(["day", "night", "sunset"]).optional(),
  placeEvery: z.number().int().min(0),
  seed: z.number().int().min(0),
  mix: z.object({ sets: z.array(z.string()), seed: z.number().int() }).optional(),
});

/** what is wrong with the options (an id that does not exist), naming what exists */
export const optionProblems = (o: Partial<QuizOptions>): string[] => {
  const out: string[] = [];
  if (o.place !== undefined && !SHARED_PLACES.some((p) => p.id === o.place)) out.push(`không có nơi "${o.place}". Đang có: ${SHARED_PLACES.map((p) => p.id).join(", ")}`);
  if (o.time !== undefined && !TIMES.some((t) => t.id === o.time)) out.push(`không có buổi "${o.time}". Đang có: ${TIMES.map((t) => t.id).join(", ")}`);
  return out;
};

/** a small seeded generator (mulberry32): the same seed always gives the same numbers */
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T,>(xs: T[], r: () => number): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** letters that look alike */
const ALIKE = ["BDPR", "MNW", "OQCG", "EF", "ILT", "UVY", "SZ", "KX", "AH", "J"];
const ALL = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

/** what one round shows: the letters left to right and where the answer stands */
export type RoundLetters = { letters: string[]; answer: number };

/** the letters of round `i`: the script's own wrong letters, else chosen by the options (seeded, so the same video every time) */
export const roundLetters = (round: QuizRound, i: number, o: Pick<QuizOptions, "count" | "distractors" | "seed">): RoundLetters => {
  const r = rng(o.seed * 7919 + i * 104729 + 1);
  let others = round.others;
  if (!others) {
    const want = o.count - 1;
    const pool = o.distractors === "alike" ? shuffle(ALIKE.filter((g) => g.includes(round.letter)).flatMap((g) => g.split("")), r).filter((c) => c !== round.letter) : [];
    const rest = shuffle(ALL, r).filter((c) => c !== round.letter && !pool.includes(c));
    others = [...new Set([...pool, ...rest])].slice(0, want);
  }
  const answer = Math.floor(r() * (others.length + 1));
  const letters = [...others.slice(0, answer), round.letter, ...others.slice(answer)];
  return { letters, answer };
};

/** how long a round lasts: until the next round starts, the last until the goodbye */
export const roundEnd = (s: QuizScript, i: number) => (i + 1 < s.rounds.length ? s.rounds[i + 1].askAt : s.outroAt);

/** the backdrop's places: absent = the set's own. placeEvery moves on to the next shared place every N rounds. */
export const placeMarks = (s: QuizScript, o: Pick<QuizOptions, "place" | "time" | "placeEvery">): PlaceMark[] | undefined => {
  if (!o.place && !o.time && !o.placeEvery) return undefined;
  const list = SHARED_PLACES.map((p) => p.id as string);
  let k = Math.max(0, list.indexOf(o.place ?? ""));
  const time = o.time ?? "day";
  const marks: PlaceMark[] = [{ at: 0, place: list[k], time }];
  if (o.placeEvery > 0) {
    s.rounds.forEach((r, i) => {
      if (i > 0 && i % o.placeEvery === 0) {
        k = (k + 1) % list.length;
        marks.push({ at: r.askAt, place: list[k], time });
      }
    });
  }
  return marks;
};
