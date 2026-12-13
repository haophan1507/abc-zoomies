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

/** Who stands on the start line of the countdown: the song is about to sing "A, B, C". */
export const COUNT_CAST = ["A", "B", "C"];

/**
 * Zoom chorus, on its 16-beat ruler: when the two dashes start (the two sung "zoom"s, a beat apart) and how long one takes,
 * when the three big letters pop ("A, B, C"), and which letters those are: always A, B, C, since that is what is sung,
 * whatever verse the dashes and the row are previewing.
 */
export const CHORUS_MARKS = { dash: [0.3, 1.3], dashLen: 0.7, pop: [2.2, 2.5, 3.1], lead: [0, 1, 2] };

export const CARD_LEAD = 0.6; // beats before its line that a card pops in (the drum fill before a chorus)
export const CARD_HOLD = 3.5; // beats into the line that it starts to leave

/** the cards on screen at a beat: a card belongs to a line but shows from a little before it, so it is not tied to the active scenes */
export const cardsAt = (shots: Shot[], beat: number): { id: string; text: string; t: number }[] =>
  shots.flatMap((s) => (s.card && beat >= s.start - CARD_LEAD && beat <= s.start + CARD_HOLD + 0.5 ? [{ id: s.id, text: s.card, t: beat - s.start }] : []));
