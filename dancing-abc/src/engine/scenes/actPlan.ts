// "Act" letter line: the character stands centre stage and acts out its lyric. Timing and motion, pure (no React).
import { drop, DROP_TOTAL, grow, idle, leave, REST, RUN_T, runIn, type Motion } from "../motion";
import { moveAt, REST_MOVE, type MoveDef, type MoveOut } from "../moves";
import { poseAt, type Look, type PoseName, type Sched } from "../poses";
import { ACT_X } from "../stage";
import { DANCE } from "./danceOrder";

/** how the character comes on: falls from above, runs in from the left, or grows out of a burst of stars */
export type Entrance = "drop" | "run" | "pop";

const LEAD = 0.5; // beats before the line that a drop / run begins
const POP_LEAD = 0.3;
const POP_T = 0.6;
const RUN_FROM = -(ACT_X + 320);
/** beat (in the line) each entrance has the character settled on its spot */
const ARRIVE: Record<Entrance, number> = { drop: 0, run: RUN_T - LEAD, pop: POP_T - POP_LEAD };
const ENTER_POSE: Record<Entrance, PoseName> = { drop: "jump", run: "lean", pop: "jump" };

/**
 * Beats inside a letter line of `len` beats: the action starts at actAt (cue "act", else where the lyric's action
 * words are sung: 2.2, sooner on short lines), the action pose shows from poseAt (cue "pose", else actAt),
 * and the stage clears from exitAt.
 */
export const actTiming = (len: number, cues?: Record<string, number>) => {
  const actAt = cues?.act ?? Math.min(2.2, len * 0.55);
  const exitAt = len - 0.4;
  return { actAt, poseAt: cues?.pose ?? actAt, exitAt, actLen: exitAt - actAt };
};

/** The two letters that copy the lead on a repeat round: the two before it in the alphabet, wrapping (A -> Y, Z). */
export const followers = (i: number): [number, number] => [(i + 24) % 26, (i + 25) % 26];

export type ActState = {
  /** px, centre of the character */
  x: number;
  m: Motion;
  /** degrees about the feet / about the body centre */
  rot: number;
  spin: number;
  /** px the stage shakes */
  shake: number;
  pose: Look;
  /** the move right now (rest outside the action), and beats since the action began */
  out: MoveOut;
  u: number;
};

/** The lead character at beat b of its line. move = null: the set names none, so it dances as other scenes do. */
export const actState = (move: MoveDef | null, entrance: Entrance, b: number, len: number, cues?: Record<string, number>): ActState => {
  const t = actTiming(len, cues);
  const runner = move?.kind === "run";
  const sched: Sched = [
    [-9, ENTER_POSE[entrance]],
    [ARRIVE[entrance] - 0.05, "stand"],
    [Math.max(0.3, ARRIVE[entrance] + 0.1), "wave"],
    [t.poseAt, "action"],
  ];
  if (!move) for (let k = Math.ceil(t.actAt) + 1, j = 0; k < t.exitAt; k++, j++) sched.push([k, DANCE[j % DANCE.length]]);
  if (!runner) sched.push([t.exitAt + 0.1, "jump"]);
  const pose = poseAt(sched, b);
  const u = b - t.actAt;
  const base = { x: ACT_X, m: REST, rot: 0, spin: 0, shake: 0, pose, out: REST_MOVE, u };

  if (move && u >= 0 && (runner || b < t.exitAt)) {
    const out = moveAt(move, u, t.actLen);
    return { ...base, x: ACT_X + out.dx, m: out.m, rot: out.rot, spin: out.spin, shake: out.shake, out };
  }
  if (b >= t.exitAt) return { ...base, m: leave(b - t.exitAt, 260) };
  if (entrance === "drop" && b + LEAD < DROP_TOTAL) return { ...base, m: drop(b + LEAD, 900) };
  if (entrance === "run" && b + LEAD < RUN_T) {
    const r = runIn(b + LEAD, RUN_FROM);
    return { ...base, x: ACT_X + r.dx, m: r.m, rot: r.lean };
  }
  if (entrance === "pop" && b + POP_LEAD < POP_T) return { ...base, m: grow(b + POP_LEAD, POP_T) };
  return { ...base, m: idle(b, 10) };
};

/** beat (in the line) the stars of a "pop" entrance burst */
export const POP_AT = -POP_LEAD;
