// Beats at which things happen in the countdown intro and the zoom-away finale. Pure.
import type { Shot } from "../song/plan";

const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Countdown intro of `len` beats: "three, two, one" land on the last four beats and "go!" just before the first line.
 * title = there is room to show the title first; ready = beat the cast leans in to run.
 */
export const countMarks = (len: number) => ({
  title: len >= 8,
  ready: r1(Math.max(0, len - 4)),
  counts: [3.8, 2.8, 1.8].map((back) => r1(Math.max(0.2, len - back))),
  go: r1(Math.max(0.6, len - 0.8)),
});

/** Finale: beat the goodbye pops (cue "goodbye") and beat everyone dashes off (cue "zoom"), with fallbacks. */
export const partyMarks = (shot: Pick<Shot, "beats" | "cues" | "goodbyeAt">) => ({
  goodbye: shot.cues?.goodbye ?? shot.goodbyeAt ?? shot.beats * 0.4,
  zoom: shot.cues?.zoom ?? shot.beats - 1,
});
