// Pose names and cross-fade scheduling for the Zoomies letter characters (moved verbatim).
import { clamp01 } from "./motion";

export const POSES = ["stand", "wave", "jump", "lean", "spin", "action"] as const;
export type PoseName = (typeof POSES)[number];

export type Sched = [number, PoseName][];
/** since = beats since the current pose began (absent on a still look); only solid 3D characters use it, to turn. */
export type Look = { pose: PoseName; prev: PoseName; fade: number; since?: number; /** beats the previous pose lasted (absent when there was none) */ prevLen?: number };
export const XF = 0.2; // beats of cross-fade between poses
export const poseAt = (s: Sched, b: number): Look => {
  let i = 0;
  for (let k = 0; k < s.length; k++) if (b >= s[k][0]) i = k;
  return { pose: s[i][1], prev: i > 0 ? s[i - 1][1] : s[i][1], fade: i > 0 ? clamp01((b - s[i][0]) / XF) : 1, since: b - s[i][0], prevLen: i > 0 ? s[i][0] - s[i - 1][0] : undefined };
};
export const still = (pose: PoseName): Look => ({ pose, prev: pose, fade: 1 });
