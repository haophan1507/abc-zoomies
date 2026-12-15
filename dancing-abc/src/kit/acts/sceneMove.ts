// A move in a small letter scene (the character on the right, its word card on the left): it plays from when the line's
// action is sung until just before the character leaves, and stays on its side of the frame. Pure.
import type { Motion } from "../motion";
import { moveAt, REST_MOVE, type MoveDef, type MoveOut } from "../moves";
import { actTiming } from "./actPlan";

/** px the character may go towards its word card, and away from it (it stands at CHAR_X = 1290, the card ends near 1000) */
const TOWARD_CARD = 40;
const AWAY = 230;

/** a move that would leave the spot for good or roll over the card, done on the spot instead */
export const onTheSpot = (m: MoveDef): MoveDef => {
  if (m.kind === "run") return { kind: m.pace !== undefined && m.pace < 1 ? "tiptoe" : "hopSides", prop: m.prop };
  if (m.kind === "spin" && m.roll) return { kind: "spin", prop: m.prop };
  return m;
};

/**
 * The move at beat b of a small scene's line of `len` beats that clears from `exit`: rest before the action is sung (cue
 * "act", as the big scenes) and from 0.15 beats before exit. u and len are the move's own (for its extra).
 */
export const sceneMove = (move: MoveDef | undefined, b: number, len: number, exit: number, cues?: Record<string, number>): { out: MoveOut; u: number; len: number; on: boolean } => {
  const from = Math.min(actTiming(len, cues).actAt, Math.max(0.6, exit - 1.5));
  const to = exit - 0.15;
  const mlen = to - from;
  const u = b - from;
  if (!move || !(mlen > 0.5) || u < 0 || u > mlen) return { out: REST_MOVE, u, len: mlen, on: false };
  const out = moveAt(onTheSpot(move), u, mlen);
  const dx = out.dx < 0 ? Math.max(-TOWARD_CARD, out.dx * 0.4) : Math.min(AWAY, out.dx);
  return { out: { ...out, dx }, u, len: mlen, on: true };
};

/** a scene's own motion (idle bob, landing wobble) with a move on top: lifts add, squashes multiply */
export const withMove = (m: Motion, out: MoveOut): Motion => ({ h: m.h + out.m.h, sx: m.sx * out.m.sx, sy: m.sy * out.m.sy, scale: m.scale * out.m.scale });
