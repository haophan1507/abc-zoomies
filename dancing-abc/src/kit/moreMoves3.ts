// Twelve more action moves (twirlJump, march, rock, shiver, stretch, squash, zigzag, lean, pendulum, hopForward, tumble,
// cheer), in the style of moreMoves.ts: pure functions of the beats since the action began, calm, on the beat, at rest at
// both ends, art never mirrored, squash within 0.75..1.25, and no more than ~100 px off its spot (small scenes keep the
// character beside its word card).
import { REST, smooth } from "./motion";
import type { MoreMove3Kind } from "./moveNames";
import type { MoveDef, MoveOut } from "./moves";

const REST_OUT: MoveOut = { dx: 0, m: REST, rot: 0, spin: 0, shake: 0, gone: false, hits: [] };
const TAU = Math.PI * 2;
const env = (u: number, len: number, edge = 0.25) => smooth(u / Math.min(edge, len / 2)) * smooth((len - u) / Math.min(edge, len / 2));
const cyclesOf = (len: number, per: number) => Math.max(1, Math.round(len / per));
/** 0..1 through the current of n equal parts of len, the part index, and the floor contacts so far */
const part = (u: number, len: number, n: number) => {
  const p = Math.min(n - 1e-9, Math.max(0, (u / len) * n));
  return { f: p - Math.floor(p), k: Math.floor(p), hits: Array.from({ length: Math.min(n, Math.floor((u / len) * n + 1e-9)) }, (_, j) => ((j + 1) * len) / n) };
};
const sq = (a: number) => ({ h: 0, sx: 1 + a, sy: 1 - a, scale: 1 });

export const moreMoves3At = (def: MoveDef & { kind: MoreMove3Kind }, u: number, len: number): MoveOut => {
  const dir = def.dir ?? 1;
  const pace = def.pace ?? 1;
  const e = env(u, len);
  switch (def.kind) {
    case "twirlJump": {
      // a jump on every two beats, turning half way round in the air and back upright on landing
      const { f, hits } = part(u, len, cyclesOf(len * pace, 2));
      const air = 4 * f * (1 - f);
      const c = Math.max(0, 1 - Math.min(f, 1 - f) / 0.12);
      return { ...REST_OUT, spin: dir * 150 * e * Math.sin(Math.PI * f), m: { h: 110 * air * e, sx: 1 + 0.1 * c * e, sy: 1 - 0.1 * c * e, scale: 1 }, hits };
    }
    case "march": {
      // knees up: a small lift and a tilt, one step per beat, left then right
      const { f, k, hits } = part(u, len, Math.max(2, Math.round(len * pace)));
      const air = Math.pow(Math.sin(Math.PI * f), 2);
      return { ...REST_OUT, rot: (k % 2 ? 1 : -1) * 5 * air * e, m: { h: 34 * air * e, sx: 1, sy: 1 + 0.03 * air * e, scale: 1 }, hits };
    }
    case "rock": {
      // rock side to side like a boat on the water, once every two beats
      const n = cyclesOf(len * pace, 2);
      const s = Math.sin(TAU * n * (u / len));
      return { ...REST_OUT, rot: dir * 10 * e * s, dx: 12 * e * s, m: { ...REST, h: 6 * e * (1 - Math.cos(TAU * n * (u / len))) } };
    }
    case "shiver": {
      // a small quick shake for a beat, then still for a beat
      const n = cyclesOf(len * pace, 2);
      const { f } = part(u, len, n);
      const burst = f < 0.5 ? Math.sin(Math.PI * (f / 0.5)) : 0;
      return { ...REST_OUT, dx: 4 * e * burst * Math.sin(TAU * u * 4), rot: 1.8 * e * burst * Math.sin(TAU * u * 3), m: sq(0.015 * e * burst * Math.sin(TAU * u * 4)) };
    }
    case "stretch": {
      // grow tall slowly, hold, and come back, once every four beats
      const { f } = part(u, len, cyclesOf(len * pace, 4));
      const a = e * smooth(f / 0.3) * (1 - smooth((f - 0.65) / 0.3));
      return { ...REST_OUT, m: { h: 14 * a, sx: 1 - 0.07 * a, sy: 1 + 0.2 * a, scale: 1 + 0.05 * a } };
    }
    case "squash": {
      // squash low, then spring up and settle, once every two beats
      const { f, hits } = part(u, len, cyclesOf(len * pace, 2));
      const low = smooth(f / 0.4) * (1 - smooth((f - 0.45) / 0.1));
      const spring = f > 0.45 ? Math.sin(Math.PI * Math.min(1, (f - 0.45) / 0.55)) : 0;
      return { ...REST_OUT, m: { h: 70 * spring * e, sx: 1 + 0.2 * low * e - 0.05 * spring * e, sy: 1 - 0.2 * low * e + 0.1 * spring * e, scale: 1 }, hits };
    }
    case "zigzag": {
      // small steps left, right, left, one a beat, each a little hop
      const { f, k } = part(u, len, Math.max(2, Math.round(len * pace)));
      const side = (j: number) => (j < 0 ? 0 : j % 2 === 0 ? -dir : dir);
      const x = 45 * (side(k - 1) + (side(k) - side(k - 1)) * smooth(f));
      return { ...REST_OUT, dx: x * e, rot: (side(k) - side(k - 1)) * 3 * Math.sin(Math.PI * f) * e, m: { ...REST, h: 14 * Math.sin(Math.PI * f) * e } };
    }
    case "lean": {
      // lean far to one side, hold, lean to the other, hold, and upright again (once every four beats)
      const { f } = part(u, len, cyclesOf(len * pace, 4));
      const a = smooth(f / 0.15) - 2 * smooth((f - 0.35) / 0.15) + smooth((f - 0.65) / 0.15);
      return { ...REST_OUT, rot: dir * 14 * a * e, dx: dir * 30 * a * e };
    }
    case "pendulum": {
      // swing from the top like a bell: turn about the body centre, lifted, the foot swinging the other way
      const n = cyclesOf(len * pace, 2);
      const ang = 18 * e * Math.sin(TAU * n * (u / len));
      return { ...REST_OUT, spin: dir * ang, dx: -dir * 3 * ang, m: { ...REST, h: 60 * e } };
    }
    case "hopForward": {
      // hop towards the viewer: a little bigger at the top of the hop, back to size on landing
      const { f, hits } = part(u, len, cyclesOf(len * pace, 2));
      const air = 4 * f * (1 - f);
      const c = Math.max(0, 1 - Math.min(f, 1 - f) / 0.12);
      return { ...REST_OUT, m: { h: 50 * air * e, sx: 1 + 0.08 * c * e, sy: 1 - 0.08 * c * e, scale: 1 + 0.14 * Math.sin(Math.PI * f) * e }, hits };
    }
    case "tumble": {
      // one slow roll all the way round, then upright again
      const s = smooth(Math.min(1, u / len));
      return { ...REST_OUT, spin: dir * 360 * s, dx: dir * 60 * Math.sin(Math.PI * s), m: { ...REST, h: 24 * e } };
    }
    case "cheer": {
      // two quick jumps with a tilt to each side, every two beats
      const { f, k, hits } = part(u, len, cyclesOf(len * pace, 2) * 2);
      const air = 4 * f * (1 - f);
      const c = Math.max(0, 1 - Math.min(f, 1 - f) / 0.12);
      return { ...REST_OUT, rot: (k % 2 ? 1 : -1) * 8 * Math.sin(Math.PI * f) * e, m: { h: 80 * air * e, sx: 1 + 0.08 * c * e - 0.03 * air * e, sy: 1 - 0.08 * c * e + 0.05 * air * e, scale: 1 }, hits };
    }
  }
};
