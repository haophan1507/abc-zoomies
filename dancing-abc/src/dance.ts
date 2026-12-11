// Beat-driven dance moves. Input: beat position (continuous). Output: a Pose.
// No linear motion: parabolic hops, sine sways, bezier-eased spins.
import { theme } from "./theme";

export type Pose = {
  x: number; // svg units, sideways offset
  y: number; // svg units, negative = up
  rot: number; // deg, whole body
  sx: number; // squash/stretch
  sy: number;
  armL: number; // deg from hanging down (0) → out (90) → up (170)
  armR: number;
  legL: number; // deg spread from vertical
  legR: number;
  mouth: number; // 0..1 open
  eyeDx: number; // -1..1 pupils look
  blink: number; // 0 open .. 1 closed
};

export const MOVES = ["hop", "sway", "jacks", "twist", "spin"] as const;
export type Move = (typeof MOVES)[number];

const frac = (v: number) => v - Math.floor(v);
const hop = (f: number) => 4 * f * (1 - f); // parabola 0→1→0 over one beat
const land = (f: number) => Math.exp(-f * 11); // impact right after the beat

export const restPose: Pose = {
  x: 0,
  y: 0,
  rot: 0,
  sx: 1,
  sy: 1,
  armL: 25,
  armR: 25,
  legL: 8,
  legR: 8,
  mouth: 0.25,
  eyeDx: 0,
  blink: 0,
};

/** energy 0..1 scales the amplitude (0 = standing still) */
export const dancePose = (move: Move, beat: number, energy = 1): Pose => {
  const f = frac(beat);
  const H = 26 * energy; // jump height in svg units
  const squash = 0.16 * land(f) * energy;
  const base: Pose = {
    ...restPose,
    sy: 1 - squash,
    sx: 1 + squash * 0.8,
    mouth: 0.2 + 0.8 * (1 - f) * (1 - f),
    eyeDx: Math.sin((Math.PI * beat) / 2),
    blink: frac(beat / 4) > 0.86 && frac(beat / 4) < 0.92 ? 1 : 0,
  };

  switch (move) {
    case "hop": {
      const h = hop(f);
      return {
        ...base,
        y: -H * h,
        sy: base.sy + 0.06 * h * energy,
        armL: 25 + 135 * h * energy,
        armR: 25 + 135 * h * energy,
        legL: 8 + 14 * h * energy,
        legR: 8 + 14 * h * energy,
      };
    }
    case "sway": {
      const side = Math.sin(Math.PI * beat); // one swing per beat
      return {
        ...base,
        x: 18 * side * energy,
        y: -0.35 * H * hop(f),
        rot: 11 * side * energy,
        armL: 95 + 55 * side * energy,
        armR: 95 - 55 * side * energy,
        legL: 10 + 6 * Math.max(0, side),
        legR: 10 + 6 * Math.max(0, -side),
      };
    }
    case "jacks": {
      const open = 0.5 - 0.5 * Math.cos(Math.PI * beat); // closed on even beats
      return {
        ...base,
        y: -0.45 * H * hop(f),
        armL: 20 + 145 * open * energy,
        armR: 20 + 145 * open * energy,
        legL: 6 + 26 * open * energy,
        legR: 6 + 26 * open * energy,
      };
    }
    case "twist": {
      const s = Math.sin(Math.PI * beat);
      const s2 = Math.sin(2 * Math.PI * beat);
      return {
        ...base,
        x: 14 * s * energy,
        y: -0.3 * H * hop(f),
        rot: -6 * s * energy,
        sx: base.sx + 0.08 * s2 * energy,
        armL: 70 + 45 * s2 * energy,
        armR: 70 - 45 * s2 * energy,
        legL: 8 + 24 * Math.max(0, s) * energy,
        legR: 8 + 24 * Math.max(0, -s) * energy,
      };
    }
    case "spin": {
      const cycle = beat - 4 * Math.floor(beat / 4); // 0..4
      const spin = cycle >= 3 ? theme.ease.inOut(cycle - 3) : 0;
      const h = hop(f);
      return {
        ...base,
        y: -H * (cycle >= 3 ? 1.3 * hop(cycle - 3) : 0.5 * h),
        rot: 360 * spin * energy,
        armL: 90 + 40 * h * energy,
        armR: 90 + 40 * h * energy,
        legL: 10 + 10 * h,
        legR: 10 + 10 * h,
      };
    }
  }
};

/** Linear blend between two poses (used for entrances / settling) */
export const blendPose = (a: Pose, b: Pose, t: number): Pose => {
  const k = Math.max(0, Math.min(1, t));
  const out = { ...a };
  (Object.keys(a) as (keyof Pose)[]).forEach((key) => {
    out[key] = a[key] * (1 - k) + b[key] * k;
  });
  return out;
};
