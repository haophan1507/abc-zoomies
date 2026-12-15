// Twelve more action moves, in the style of moves.ts: pure functions of the beats since the action began, calm, on the
// beat, back at rest at both ends (so they chain), never mirroring the art and keeping the squash within 0.75..1.25.
// None leaves its spot by more than 200 px, so a small scene can keep the character beside its word card.
import { clamp01, REST, smooth } from "./motion";
import type { MoreMoveKind } from "./moveNames";
import type { MoveDef, MoveOut } from "./moves";

const REST_OUT: MoveOut = { dx: 0, m: REST, rot: 0, spin: 0, shake: 0, gone: false, hits: [] };
const TAU = Math.PI * 2;
const env = (u: number, len: number, edge = 0.25) => smooth(u / Math.min(edge, len / 2)) * smooth((len - u) / Math.min(edge, len / 2));
/** whole cycles over len, about one every `per` beats (at least one) */
const cyclesOf = (len: number, per: number) => Math.max(1, Math.round(len / per));
/** 0..1 through the current of n equal parts of len, and the parts finished */
const part = (u: number, len: number, n: number) => {
  const p = Math.min(n - 1e-9, (u / len) * n);
  return { f: p - Math.floor(p), k: Math.floor(p), hits: Array.from({ length: Math.min(n, Math.floor((u / len) * n + 1e-9)) }, (_, j) => ((j + 1) * len) / n) };
};
const sq = (a: number) => ({ h: 0, sx: 1 + a, sy: 1 - a, scale: 1 });

/** u = beats since the action began (0..len), len = beats it lasts */
export const moreMoveAt = (def: MoveDef & { kind: MoreMoveKind }, u: number, len: number): MoveOut => {
  const dir = def.dir ?? 1;
  const pace = def.pace ?? 1;
  const e = env(u, len);
  switch (def.kind) {
    case "nod": {
      // a little forward nod on every beat, like keeping time
      const n = cyclesOf(len * pace, 1);
      const a = e * Math.pow(Math.sin(Math.PI * n * (u / len)), 2);
      return { ...REST_OUT, rot: dir * 7 * a, m: { h: 0, sx: 1 + 0.03 * a, sy: 1 - 0.05 * a, scale: 1 } };
    }
    case "tiptoe": {
      // up on the toes, hold, and down: once every two beats
      const n = cyclesOf(len * pace, 2);
      const { f } = part(u, len, n);
      const a = e * smooth(f / 0.3) * (1 - smooth((f - 0.65) / 0.3));
      return { ...REST_OUT, m: { h: 28 * a, sx: 1 - 0.05 * a, sy: 1 + 0.1 * a, scale: 1 } };
    }
    case "sway": {
      // lean side to side with the body, one side per beat
      const n = cyclesOf(len * pace, 2);
      const s = Math.sin(TAU * n * (u / len));
      return { ...REST_OUT, dx: 26 * e * s, rot: 8 * e * s };
    }
    case "circle": {
      // the body goes round a small circle, once every two beats
      const n = cyclesOf(len * pace, 2);
      const ang = TAU * n * (u / len);
      return { ...REST_OUT, dx: dir * 50 * e * Math.sin(ang), m: { ...REST, h: 50 * e * (1 - Math.cos(ang)) }, rot: dir * 4 * e * Math.sin(ang) };
    }
    case "glide": {
      // slide over to one side on the floor and back, leaning into it
      const s = Math.sin(Math.PI * Math.min(1, u / len));
      const x = smooth(s);
      return { ...REST_OUT, dx: dir * 190 * x, rot: -dir * 6 * Math.cos(Math.PI * Math.min(1, u / len)) * e };
    }
    case "peekaboo": {
      // duck down small and hide, then pop up tall on the next beat ("boo!"), once every two beats
      const n = cyclesOf(len * pace, 2);
      const { f, hits } = part(u, len, n);
      const down = smooth(f / 0.35) * (1 - smooth((f - 0.5) / 0.12));
      const pop = f > 0.5 ? Math.sin(Math.PI * Math.min(1, (f - 0.5) / 0.5)) : 0;
      return { ...REST_OUT, m: { h: 30 * pop * e, sx: 1 + 0.12 * down * e - 0.04 * pop * e, sy: 1 - 0.22 * down * e + 0.12 * pop * e, scale: 1 }, hits };
    }
    case "float": {
      // rise gently off the floor, bob in the air on the beat, and come down softly
      const lift = smooth(u / Math.min(1, len / 3)) * smooth((len - u) / Math.min(1, len / 3));
      return { ...REST_OUT, m: { ...REST, h: lift * (110 + 16 * Math.sin(TAU * (u / 2))) }, rot: 3 * lift * Math.sin(Math.PI * u) };
    }
    case "bow": {
      // a deep slow bow every two beats, held a moment at the bottom
      const n = cyclesOf(len * pace, 2);
      const { f } = part(u, len, n);
      const a = smooth(f / 0.35) * (1 - smooth((f - 0.6) / 0.35));
      return { ...REST_OUT, rot: dir * 24 * a * e, m: sq(0.05 * a * e) };
    }
    case "hopSides": {
      // hop to one side, then to the other, landing on each beat
      const n = Math.max(2, Math.round(len * pace));
      const { f, k, hits } = part(u, len, n);
      const side = (k2: number) => (k2 < 0 || k2 >= n - 1 ? 0 : k2 % 2 === 0 ? dir : -dir);
      const from = side(k - 1);
      const to = side(k);
      const x = 70 * (from + (to - from) * smooth(f));
      const air = 4 * f * (1 - f);
      const c = Math.max(0, 1 - Math.min(f, 1 - f) / 0.12);
      return { ...REST_OUT, dx: x * e, m: { h: 60 * air * e, sx: 1 + 0.1 * c * e, sy: 1 - 0.1 * c * e, scale: 1 }, rot: (to - from) * 6 * air, hits };
    }
    case "puff": {
      // fill up round like a balloon and let the air out, once every two beats
      const n = cyclesOf(len * pace, 2);
      const a = e * Math.pow(Math.sin(Math.PI * n * (u / len)), 2);
      return { ...REST_OUT, m: { h: 0, sx: 1 + 0.2 * a, sy: 1 + 0.08 * a, scale: 1 } };
    }
    case "flip": {
      // one jump with a full turn in the air, in the middle of the action, landing on a beat
      const air = Math.min(2, len);
      const t0 = Math.max(0, Math.round((len - air) / 2));
      const f = (u - t0) / air;
      if (f <= 0 || f >= 1) {
        // a crouch before and a soft landing after
        const c = f <= 0 ? Math.sin(Math.PI * clamp01((u - (t0 - 0.4)) / 0.4)) : Math.sin(Math.PI * clamp01((u - t0 - air) / 0.35));
        return { ...REST_OUT, m: sq(0.1 * c * e), hits: f >= 1 ? [t0 + air] : [] };
      }
      return { ...REST_OUT, m: { ...REST, h: 230 * 4 * f * (1 - f) }, spin: dir * 360 * smooth(f) };
    }
    case "wiggle": {
      // a soft jelly wobble, two to the beat
      const s = Math.sin(TAU * 2 * u * pace);
      return { ...REST_OUT, m: sq(0.06 * e * s), rot: 2.5 * e * Math.sin(TAU * u * pace) };
    }
  }
};
