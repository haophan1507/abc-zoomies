// The set being rendered, shared with every scene and character through React context.
import { createContext, useContext } from "react";
import type { MoveDef } from "./moves";
import type { SetDef } from "./types";
import { highlightIndex } from "./word";

/** One letter of the set with the derived fields the scenes need. */
export type Letter = {
  upper: string;
  lower: string;
  word: string;
  action: string;
  color: string;
  /** Stage wash color while this letter is on stage */
  stage: string;
  /** Index of the highlighted letter inside the word (-1 = none) */
  hi: number;
  /** how it acts out its lyric (null = the set names no move) */
  move: MoveDef | null;
};

export type SetCtx = { set: SetDef; letters: Letter[] };

export const makeSetCtx = (set: SetDef): SetCtx => ({
  set,
  letters: set.letters.map((d, i) => {
    const upper = String.fromCharCode(65 + i);
    return {
      upper,
      lower: upper.toLowerCase(),
      word: d.word,
      action: d.action,
      color: d.color,
      stage: d.stageColor ?? d.color,
      hi: highlightIndex(d.word, upper, d.hi),
      move: d.move ?? null,
    };
  }),
});

const made = new WeakMap<SetDef, SetCtx>();
/** makeSetCtx, made once per set (the letters of a mixed set each draw inside their own set's context) */
export const setCtxOf = (set: SetDef): SetCtx => {
  let ctx = made.get(set);
  if (!ctx) made.set(set, (ctx = makeSetCtx(set)));
  return ctx;
};

export const SetContext = createContext<SetCtx | null>(null);

export const useSet = (): SetCtx => {
  const ctx = useContext(SetContext);
  if (!ctx) throw new Error("useSet() must be used inside a video (kit/Show)");
  return ctx;
};
