// Stage wash color of a song video: a letter's own color during its shot, neutral during every other shot.
import type { ColorKey } from "../kit/stageColor";
import type { Shot } from "./song/plan";

/** stage[i] = stage color of letter i. */
export const shotColorKeys = (shots: Shot[], stage: string[], neutral: string): ColorKey[] => [
  { at: -99, c: neutral },
  ...shots.map((s) => ({ at: s.start - 0.6, c: s.kind === "letter" && s.letter !== undefined ? stage[s.letter] : neutral })),
];
