// What the top strip of 26 letters does over a song: when it shows, when each letter lights up and turns into its
// character, and (for a lively choreography) when a letter hops again and when a wave runs along it. Pure.
import type { Choreo } from "./choreo";
import { firstDoneBeat, type Shot } from "./plan";

export type StripPlan = {
  /** beat the strip starts fading in / out */
  showFrom: number;
  hideFrom: number;
  /** per letter: beat its bar starts, beat it is done and becomes a character (null = never) */
  startOf: (number | null)[];
  doneAt: (number | null)[];
  /** windows during which the strip steps aside */
  hide?: { from: number; to: number }[];
  /** a letter sung again: its icon hops through these beats */
  again?: { i: number; from: number; to: number }[];
  /** a wave runs along the strip, A to Z, through these beats */
  waves?: { from: number; to: number }[];
};

/** part of a zoom chorus (as a fraction of its length) during which "A to Z" is sung and the strip waves */
export const CHORUS_WAVE: [number, number] = [8 / 16, 12 / 16];

/** beats the title banner stays (kit/acts/TitleBanner) over a song that starts singing at once: at least 3 seconds, at least 8 beats */
export const bannerHold = (bpm: number) => Math.max(8, (3 * bpm) / 60);

/** bpm = the song's tempo: the strip waits for the title banner, which stands where it does, to leave */
export const planStrip = (shots: Shot[], choreo: Choreo, bpm?: number): StripPlan => {
  const lively = choreo.strip === "lively";
  const first = shots[0];
  const opener = first && (first.kind === "intro" || first.kind === "recite");
  const startOf = new Array<number | null>(26).fill(null);
  for (const s of shots) if (s.kind === "letter" && s.letter !== undefined && startOf[s.letter] === null) startOf[s.letter] = s.start;
  const doneAt = firstDoneBeat(shots);
  // a letter that never gets a line of its own ("L, M, N, O, P" said in a row) lights up when its name is called
  // in a recital, so the strip is not left with holes
  for (const s of shots) {
    if (s.kind !== "recite") continue;
    for (const c of s.calls) {
      if (startOf[c.i] !== null) continue;
      startOf[c.i] = s.start + c.at;
      doneAt[c.i] = Math.min(s.start + c.at + 1, s.start + s.beats);
    }
  }
  const groups = shots.filter((s, k) => k > 0 && s.kind === "group");
  // the banner starts half a beat in and leaves over the last beat of its hold (TitleBanner): the strip comes in behind it
  const bannerGone = first?.titleBanner && bpm ? Math.min(0, first.start) - 0.5 + bannerHold(bpm) - 0.7 : -Infinity;
  const farewell = shots.find((s) => s.kind === "letter" && s.goodbyeAt !== undefined);
  const farewellFrom = farewell ? farewell.start + (farewell.goodbyeAt ?? 0) - 1 : Infinity;
  return {
    showFrom: Math.max(bannerGone, first ? (opener ? first.start + first.beats : first.start) - 1 : 0),
    // it leaves for the finale, or (a song that ends on a letter's line) for the goodbye written across the top
    hideFrom: shots.find((s) => s.kind === "finale")?.start ?? farewellFrom,
    startOf,
    doneAt,
    // a recital, or a full-alphabet group, needs the room; a lively choreography keeps the strip for its wave
    hide: shots.filter((s, k) => k > 0 && (s.kind === "recite" || (!lively && s.kind === "group" && s.ids.length > 9))).map((s) => ({ from: s.start, to: s.start + s.beats })),
    again: lively ? shots.filter((s) => s.kind === "letter" && s.letter !== undefined && (s.round ?? 0) > 0).map((s) => ({ i: s.letter as number, from: s.start, to: s.start + s.beats })) : [],
    waves: lively ? [...(first?.kind === "group" ? [first] : []), ...groups].map((s) => ({ from: s.start + s.beats * CHORUS_WAVE[0], to: s.start + s.beats * CHORUS_WAVE[1] })) : [],
  };
};
