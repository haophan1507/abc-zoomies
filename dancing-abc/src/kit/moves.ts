// Action moves: eight shared ways a letter character acts out its lyric ("reach up high", "run down the hall").
// Each is a pure function of the beats since the action began. A move only shifts, lifts, squashes and turns the
// whole character, never mirrors it, and keeps the squash within 0.75..1.25 so the art is not distorted.
import { clamp01, REST, smooth, type Motion } from "./motion";
import { W } from "./stage";
import { moreMoveAt } from "./moreMoves";
import type { MoreMoveKind, MorePropKind, MoreMove3Kind, MoreProp3Kind } from "./moveNames";
import { isMove3 } from "./moveNames";
import { moreMoves3At } from "./moreMoves3";

export type MoveKind = "reach" | "bounce" | "tuck" | "run" | "shake" | "spin" | "swing" | "stomp" | MoreMoveKind | MoreMove3Kind;
export type PropKind = "glint" | "dust" | "zz" | "wave" | "beep" | MorePropKind | MoreProp3Kind;
export type MoveDef = {
  kind: MoveKind;
  /** run / roll / lunge direction: -1 left, 1 right (default 1) */
  dir?: -1 | 1;
  /** 0..1: slow and small (tiptoe, slow stomp) … 1 = normal (default 1) */
  pace?: number;
  /** spin: roll along the floor and back instead of turning on the spot */
  roll?: boolean;
  /** swing: hang from above (turns about the body centre, lifted off the floor) */
  hang?: boolean;
  /** run: how many times it crosses the frame (default 1; the last crossing ends off-frame) */
  laps?: number;
  /** a small code-drawn extra that goes with the move */
  prop?: PropKind;
};
/**
 * dx = px from its spot; m = lift + squash; rot = degrees about the feet; spin = degrees about the body centre;
 * shake = px the whole stage shakes; gone = it has left the frame for good;
 * hits = beats (since the action began) of each floor contact so far.
 */
export type MoveOut = { dx: number; m: Motion; rot: number; spin: number; shake: number; gone: boolean; hits: number[] };
export const REST_MOVE: MoveOut = { dx: 0, m: REST, rot: 0, spin: 0, shake: 0, gone: false, hits: [] };

/** px a runner travels from centre stage to be clear of the frame */
export const RUN_OFF = W / 2 + 400;
const EDGE = 0.25; // beats a move takes to ease in and out
const TAU = Math.PI * 2;

/** 0 at both ends of the action, 1 in between */
const envelope = (u: number, len: number, edge = EDGE) => smooth(u / Math.min(edge, len / 2)) * smooth((len - u) / Math.min(edge, len / 2));
/** n evenly spaced hops over len: f = 0..1 through the current hop, landed = hops finished */
const hops = (u: number, len: number, n: number) => {
  const p = (u / len) * n;
  const landed = Math.min(n, Math.floor(p + 1e-9));
  return { f: p >= n ? 0 : p - Math.floor(p), landed, each: len / n, hits: Array.from({ length: landed }, (_, k) => ((k + 1) * len) / n) };
};

/** u = beats since the action began, len = beats the action lasts (> 0). Outside 0..len it rests (a run stays gone). */
export const moveAt = (def: MoveDef, u: number, len: number): MoveOut => {
  if (u < 0 || !(len > 0)) return REST_MOVE;
  const dir = def.dir ?? 1;
  const pace = def.pace ?? 1;
  if (u > len && def.kind !== "run") return REST_MOVE;
  const env = envelope(u, len);
  switch (def.kind) {
    case "reach": {
      // stretch up tall and come back, once every two beats (slower with a low pace)
      const cycles = Math.max(1, Math.round((len / 2) * pace));
      const a = env * Math.pow(Math.sin(Math.PI * cycles * (u / len)), 2);
      return { ...REST_MOVE, m: { h: 34 * a, sx: 1 - 0.1 * a, sy: 1 + 0.2 * a, scale: 1 } };
    }
    case "bounce": {
      const { f, hits } = hops(u, len, Math.max(1, Math.round(len * pace)));
      const air = 4 * f * (1 - f);
      // squash on each floor contact, stretch a little in the air
      const c = env * Math.max(0, 1 - Math.min(f, 1 - f) / 0.14);
      return { ...REST_MOVE, m: { h: 170 * air, sx: 1 + 0.14 * c - 0.04 * air, sy: 1 - 0.14 * c + 0.06 * air, scale: 1 }, hits };
    }
    case "tuck": {
      // bow / curl small, hold, and open up again
      const a = envelope(u, len, 0.4);
      return { ...REST_MOVE, m: { h: 0, sx: 1 - 0.2 * a, sy: 1 - 0.2 * a, scale: 1 }, rot: dir * 18 * a };
    }
    case "run": {
      if (u >= len) return { ...REST_MOVE, dx: dir * RUN_OFF, gone: u > len };
      const laps = Math.max(1, Math.round(def.laps ?? 1));
      const p = (u / len) * laps;
      const lap = Math.min(laps - 1, Math.floor(p));
      const q = p - lap; // 0..1 through this crossing
      const slow = pace < 1;
      let x: number;
      if (lap === 0) {
        // from its spot off the frame: a tiptoe goes in small steps, a run speeds up
        const steps = Math.max(2, Math.round(len * 2));
        const s = q * steps;
        x = slow ? ((Math.floor(s) + smooth(s - Math.floor(s))) / steps) * RUN_OFF : q * q * RUN_OFF;
      } else x = -RUN_OFF + q * 2 * RUN_OFF; // later laps cross the whole frame
      const hop = (slow ? 14 : 26) * Math.abs(Math.sin(TAU * u));
      return { ...REST_MOVE, dx: dir * x, m: { ...REST, h: hop }, rot: dir * (slow ? 3 : 8) * Math.min(1, u * 4) };
    }
    case "shake":
      return { ...REST_MOVE, dx: 6 * env * Math.sin(TAU * u * 5.3), rot: 4 * env * Math.sin(TAU * u * 4) };
    case "spin": {
      if (def.roll) {
        // roll along the floor and back: one full turn out, the same turn back
        const s = Math.sin(Math.PI * clamp01(u / len));
        return { ...REST_MOVE, dx: dir * 500 * s, spin: dir * 360 * s };
      }
      const turns = Math.max(1, Math.round(len / 2));
      return { ...REST_MOVE, spin: 360 * turns * smooth(u / len), m: { ...REST, h: 20 * env } };
    }
    case "swing": {
      const cycles = Math.max(1, Math.round(len / 2));
      const ang = 14 * env * Math.sin(TAU * cycles * (u / len));
      return def.hang ? { ...REST_MOVE, spin: ang, m: { ...REST, h: 60 * env } } : { ...REST_MOVE, rot: ang };
    }
    case "stomp": {
      const n = Math.max(1, Math.round(len * (pace < 1 ? 0.5 : 1)));
      const { f, landed, each, hits } = hops(u, len, n);
      const air = Math.pow(4 * f * (1 - f), 0.6); // hangs at the top, comes down hard
      const since = landed > 0 ? u - hits[landed - 1] : Infinity;
      const thud = since < 0.6 ? Math.exp(-since * 8) : 0;
      // the last stomp may lunge forward and step back
      const lunge = def.dir !== undefined && landed === n - 1 ? dir * 120 * Math.sin(Math.PI * f) : 0;
      return { ...REST_MOVE, dx: lunge, m: { h: 70 * air * Math.min(1, each), sx: 1 + 0.16 * thud * env, sy: 1 - 0.16 * thud * env, scale: 1 }, shake: 10 * thud, hits };
    }
    default:
      if (isMove3(def.kind)) return moreMoves3At({ ...def, kind: def.kind }, u, len);
      return moreMoveAt({ ...def, kind: def.kind }, u, len);
  }
};
