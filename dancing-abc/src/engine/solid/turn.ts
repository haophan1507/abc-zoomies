// How far a solid 3D character is turned around its vertical axis.
import type { Look } from "../poses";

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** Beats a full spin takes. */
export const SPIN_BEATS = 1.5;
const SWAY = 0.18;
const SWAY_SEC = 2.4;
const TURNING = new Set<string>(["spin", "action"]);
const BLEND = 0.3; // beats to fade the idle sway out before a spin and back in after it

/**
 * Radians around the vertical axis. In a turning pose (spin, and action: the "do it!" moment of every letter
 * scene, since the scenes never schedule spin): one full turn over the first SPIN_BEATS beats, then facing front. Otherwise a small idle sway driven by the video time (phase shifts it per letter). A look without
 * `since` (a still) only sways.
 */
const FINISH = 0.6; // beats to finish a turn that the next pose cut short
const spinAngle = (beats: number) => smooth(beats / SPIN_BEATS) * 2 * Math.PI;

export const turnFor = (look: Look, seconds: number, phase: number): number => {
  const sway = SWAY * Math.sin((2 * Math.PI * seconds) / SWAY_SEC + phase);
  if (look.since === undefined) return sway;
  if (TURNING.has(look.pose)) return spinAngle(look.since) + sway * (1 - smooth(look.since / BLEND));
  if (!TURNING.has(look.prev)) return sway;
  // the turning pose may have ended before the turn did: carry on from where it stopped and finish the circle
  const done = spinAngle(look.prevLen ?? Infinity);
  return done + (2 * Math.PI - done) * smooth(look.since / FINISH) + sway * smooth(look.since / BLEND);
};
