// Stage wash color over time: neutral during intro and group shots, each letter's own color during its shot.
import { mix } from "../theme";
import { smooth } from "./motion";
import type { Shot } from "./song/plan";

export type ColorKey = { at: number; c: string };

/** Song maps: a letter's color during its shot, neutral during every other shot. */
export const shotColorKeys = (shots: Shot[], stage: string[], neutral: string): ColorKey[] => [
  { at: -99, c: neutral },
  ...shots.map((s) => ({ at: s.start - 0.6, c: s.kind === "letter" && s.letter !== undefined ? stage[s.letter] : neutral })),
];

export const colorAt = (keys: ColorKey[], beat: number) => {
  let k = 0;
  for (let j = 0; j < keys.length; j++) if (beat >= keys[j].at) k = j;
  if (k === 0) return keys[0].c;
  return mix(keys[k - 1].c, keys[k].c, smooth((beat - keys[k].at) / 1.2));
};
