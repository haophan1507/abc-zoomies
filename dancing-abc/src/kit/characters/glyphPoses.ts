// Limb angles and face flags for each pose of a code-drawn letter character.
import type { PoseName } from "../poses";

/**
 * Angles in degrees, 0 = hanging straight down. Arms: negative swings the hand outward and up
 * (−180 = straight up). Legs: positive swings the foot outward (bigger = tucked up higher).
 * tilt rotates the whole body around the feet (positive = clockwise).
 */
export type Rig = { armL: number; armR: number; legL: number; legR: number; tilt: number; eyesClosed: boolean; mouthOpen: boolean };

const RIGS: Record<PoseName, Rig> = {
  stand: { armL: -22, armR: -22, legL: 4, legR: 4, tilt: 0, eyesClosed: false, mouthOpen: false },
  wave: { armL: -18, armR: -150, legL: 4, legR: 4, tilt: 4, eyesClosed: false, mouthOpen: true },
  jump: { armL: -140, armR: -140, legL: 42, legR: 42, tilt: 0, eyesClosed: true, mouthOpen: true },
  lean: { armL: -70, armR: -8, legL: 2, legR: 22, tilt: -10, eyesClosed: false, mouthOpen: false },
  spin: { armL: -95, armR: -95, legL: 10, legR: -6, tilt: 7, eyesClosed: false, mouthOpen: true },
  action: { armL: -115, armR: -45, legL: 26, legR: -4, tilt: -5, eyesClosed: true, mouthOpen: true },
};

export const rigFor = (pose: PoseName): Rig => RIGS[pose];

/** Blend two rigs: angles move linearly, on/off flags switch at the midpoint. */
export const lerpRig = (a: Rig, b: Rig, t: number): Rig => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const l = (u: number, v: number) => u + (v - u) * t;
  const f = t < 0.5 ? a : b;
  return { armL: l(a.armL, b.armL), armR: l(a.armR, b.armR), legL: l(a.legL, b.legL), legR: l(a.legR, b.legR), tilt: l(a.tilt, b.tilt), eyesClosed: f.eyesClosed, mouthOpen: f.mouthOpen };
};
