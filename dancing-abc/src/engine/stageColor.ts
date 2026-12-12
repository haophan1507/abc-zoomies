// Stage wash color over time: neutral during intro/groups/gaps, each letter's own color during its bar.
import { mix } from "../theme";
import { smooth } from "./motion";
import type { Shot } from "./song/plan";
import type { Cues } from "./timeline";

export type ColorKey = { at: number; c: string };

const EPS = 1e-6;
/** A gap shorter than this keeps the letter color (no room to fade out and back in). */
export const MIN_NEUTRAL_GAP = 1.8;

/** stage[i] = stage color of letter i. */
export const colorKeys = (c: Cues, stage: string[], neutral: string): ColorKey[] => {
  const starts = [...c.groups.map((g) => g.start), ...c.letters.map((l) => l.start), c.finale.start];
  const keys: ColorKey[] = [
    { at: -99, c: neutral },
    ...c.groups.map((g) => ({ at: g.start - 0.6, c: neutral })),
    ...c.letters.map((l, i) => ({ at: l.start - 0.6, c: stage[i] })),
    { at: c.finale.start - 0.6, c: neutral },
  ];
  // a real gap after a letter washes back to neutral
  for (const l of c.letters) {
    const end = l.start + l.beats;
    const next = Math.min(...starts.filter((s) => s > end - EPS));
    if (next - end >= MIN_NEUTRAL_GAP - EPS) keys.push({ at: end, c: neutral });
  }
  return keys.sort((a, b) => a.at - b.at);
};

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
