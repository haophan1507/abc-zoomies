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
export const turnFor = (look: Look, seconds: number, phase: number): number => {
  const sway = SWAY * Math.sin((2 * Math.PI * seconds) / SWAY_SEC + phase);
  if (look.since === undefined) return sway;
  if (TURNING.has(look.pose)) return smooth(look.since / SPIN_BEATS) * 2 * Math.PI + sway * (1 - smooth(look.since / BLEND));
  return TURNING.has(look.prev) ? sway * smooth(look.since / BLEND) : sway;
};
