// Pure motion helpers for the Zoomies letter characters (moved verbatim from ZoomiesABC.tsx).
import { theme } from "../theme";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
/** ease-out with one gentle overshoot */
const backOut = (t: number) => {
  const x = clamp01(t);
  const c1 = 1.4;
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const popIn = (t: number, dur: number) => (t <= 0 ? 0 : backOut(t / dur));
/** damped wobble after an impact, t in beats since impact */
const wobble = (t: number, amp: number) => (t < 0 || t > 0.8 ? 0 : amp * Math.exp(-t * 7) * Math.cos(t * 22));

export type Motion = { h: number; sx: number; sy: number; scale: number };
export const REST: Motion = { h: 0, sx: 1, sy: 1, scale: 1 };

export const FALL = 0.5; // beats to fall onto the stage
const SETTLE: ["c" | "a", number, number][] = [
  ["c", 0.1, 0.16], // contact: squash amount
  ["a", 0.28, 55], // air: bounce height
  ["c", 0.08, 0.07],
  ["a", 0.16, 14],
  ["c", 0.08, 0.025],
];
export const DROP_TOTAL = FALL + SETTLE.reduce((s, x) => s + x[1], 0);

/** Fall from fallH px above the floor, land with two soft bounces. t = beats since the fall began. */
export const drop = (t: number, fallH: number): Motion => {
  if (t < FALL) {
    const u = clamp01(t / FALL);
    return { h: fallH * (1 - u * u), sx: 1 - 0.05 * u, sy: 1 + 0.08 * u, scale: 1 };
  }
  let tt = t - FALL;
  for (const [kind, dur, amt] of SETTLE) {
    if (tt < dur) {
      const u = tt / dur;
      if (kind === "c") {
        const s = amt * Math.sin(Math.PI * u);
        return { h: 0, sx: 1 + s, sy: 1 - s, scale: 1 };
      }
      return { h: 4 * amt * u * (1 - u), sx: 1, sy: 1, scale: 1 };
    }
    tt -= dur;
  }
  return REST;
};

export const LEAVE_T = 0.6;
export const SPARKLE_AT = 0.42;
/** Crouch, spring up and shrink into a sparkle. t = beats since leaving began. */
export const leave = (t: number, jumpH: number): Motion => {
  if (t < 0.15) {
    const s = 0.12 * smooth(t / 0.15);
    return { h: 0, sx: 1 + s, sy: 1 - s, scale: 1 };
  }
  const u = clamp01((t - 0.15) / (LEAVE_T - 0.15));
  return { h: jumpH * theme.ease.out(u), sx: 1 - 0.06 * (1 - u), sy: 1 + 0.1 * (1 - u), scale: 1 - Math.pow(u, 1.6) };
};

/** Gentle breathing + bob while standing. */
export const idle = (b: number, bob: number): Motion => {
  const br = Math.sin(b * Math.PI * 2) * 0.018;
  return { h: (bob * (1 - Math.cos(b * Math.PI * 2))) / 2, sx: 1 - br, sy: 1 + br, scale: 1 };
};

/** A character on the move: dx = px away from its spot, lean = degrees it tilts into the run. */
export type Travel = { dx: number; m: Motion; lean: number };
export const RUN_T = 1; // beats a run across the stage takes
const RUN_HOP = 26;

/** Run in from `from` px away and stop on the spot. t = beats since the run began. */
export const runIn = (t: number, from: number): Travel => {
  const u = clamp01(t / RUN_T);
  if (u >= 1) return { dx: 0, m: REST, lean: 0 };
  const e = 1 - (1 - u) * (1 - u);
  return { dx: from * (1 - e), m: { ...REST, h: RUN_HOP * Math.abs(Math.sin(Math.PI * 2 * t)) * (1 - 0.5 * u) }, lean: -Math.sign(from) * 8 * (1 - u) };
};

/** Run off to `to` px away. t = beats since the run began. */
export const runOut = (t: number, to: number): Travel => {
  const u = clamp01(t / RUN_T);
  if (u <= 0) return { dx: 0, m: REST, lean: 0 };
  return { dx: to * u * u, m: { ...REST, h: RUN_HOP * Math.abs(Math.sin(Math.PI * 2 * t)) }, lean: Math.sign(to) * 8 * Math.min(1, u * 3) };
};

/** Grow from nothing with one bounce. t = beats since it began, dur = beats it takes. */
export const grow = (t: number, dur: number): Motion => {
  if (t <= 0) return { ...REST, scale: 0 };
  if (t >= dur) return REST;
  return { ...REST, scale: backOut(t / dur) };
};

// Small shared easing/shape helpers, exported for reuse by other engine modules.
export { clamp01, smooth, backOut, popIn, wobble };
