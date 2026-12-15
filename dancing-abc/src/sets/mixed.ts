// The mixed letter set: a video with set "mix" and options.mix = { sets, seed } takes each letter from one of the given
// sets, spread evenly and fixed by the seed. A letter keeps everything of its own set (character art, poses, its word,
// action, move and colors); what a video has once (backdrop, stage, fonts, text colors, title, goodbye) comes from one
// neutral base: Sprout, the project's first set, a plain sky over a warm floor that suits every kind of character.
import type { SetDef } from "../kit/types";
import { pickSets } from "./mixPick";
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
  const pick = pickSets(have, mix.seed);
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
