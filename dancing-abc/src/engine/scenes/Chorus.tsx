// Group dance: a group of letters drops in, dances, does a roll call and springs away.
// Group and LetterRow are shared with the finale.
import React from "react";
import { Actor } from "../characters/Character";
import { Puff } from "../fx/Puff";
import { Sparkle } from "../fx/Sparkle";
import { clamp01, drop, DROP_TOTAL, FALL, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../motion";
import { poseAt, type PoseName, type Sched } from "../poses";
import { useSet } from "../SetContext";
import { FOOT_Y, outlineText, W } from "../stage";

export type Home = { x: number; y: number; h: number };
export const DANCE: PoseName[] = ["wave", "jump", "action", "stand", "lean", "wave", "action", "jump"];

/** callAt[k] (beats into the section; null = no hop) overrides the even callStart/callStep roll call */
type Roll = { dropStep: number; callStart: number; callStep: number; callAt?: (number | null)[] };
const callBeat = (r: Roll, k: number) => (r.callAt ? (r.callAt[k] ?? Infinity) : r.callStart + k * r.callStep);

/** c = beats since the section started, len = section length (sets how many dance moves are planned). */
export const Group: React.FC<Roll & { c: number; len: number; ids: number[]; homes: Home[]; exitAt: number }> = ({ c, len, ids, homes, exitAt, ...roll }) => {
  const { dropStep } = roll;
  const { letters } = useSet();
  return (
    <>
      {ids.map((i, k) => {
        const L = letters[i];
        const home = homes[k];
        const t = c - 0.2 - k * dropStep;
        if (t < 0) return null;
        const settled = 0.2 + k * dropStep + DROP_TOTAL;
        const sched: Sched = [
          [-9, "jump"],
          [0.2 + k * dropStep + FALL - 0.05, "stand"],
        ];
        for (let j = 1; j < (len - 2) / 2 + 1; j++) if (j * 2 > settled + 0.3) sched.push([j * 2, DANCE[(j - 1) % DANCE.length]]);
        let look = poseAt(sched, c);
        let m: Motion;
        let rot = 0;
        const te = c - exitAt - k * 0.07;
        if (te >= 0) {
          m = leave(te, 180);
          // the held pose keeps the start it had when the exit began, so a solid character caught mid-turn finishes its turn
          look = poseAt([[-(poseAt(sched, c - te).since ?? 9), look.pose], [0.1, "jump"]], te);
        } else if (t < DROP_TOTAL) {
          m = drop(t, 750);
        } else {
          const jumping = look.pose === "jump";
          m = idle(c, 8);
          if (jumping) m = { ...m, h: 40 * Math.abs(Math.sin(Math.PI * c)) };
          rot = Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4 * smooth((c - settled) / 0.5);
          // roll call: each letter in turn does a happy hop
          const u = (c - callBeat(roll, k)) / 0.9;
          if (u > 0 && u < 1) {
            const hop = Math.sin(Math.PI * u);
            m = { ...m, h: m.h + 100 * hop, sy: m.sy + 0.05 * hop, sx: m.sx - 0.03 * hop };
          }
        }
        return (
          <React.Fragment key={L.upper}>
            <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
            <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
            <Sparkle x={home.x} y={home.y - 180 - home.h * 0.5} t={te - SPARKLE_AT} color={L.color} size={home.h * 0.6} />
          </React.Fragment>
        );
      })}
    </>
  );
};

/** Letters above the dancers; each one grows while its character hops in the roll call. */
export const LetterRow: React.FC<Roll & { c: number; ids: number[]; xs: number[]; top: number; size: number; outAt: number }> = ({ c, ids, xs, top, size, outAt, ...roll }) => {
  const { dropStep } = roll;
  const { set, letters } = useSet();
  const out = 1 - smooth((c - outAt) / 0.5);
  if (out <= 0) return null;
  return (
    <>
      {ids.map((i, k) => {
        const L = letters[i];
        const p = popIn(c - 0.2 - k * dropStep - FALL, 0.5);
        const u = (c - callBeat(roll, k)) / 0.9;
        const call = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
        return (
          <div
            key={L.upper}
            style={{
              position: "absolute",
              left: xs[k] - size,
              width: size * 2,
              top,
              textAlign: "center",
              fontSize: size,
              ...outlineText(set.font.family, set.palette.ink, L.color, size * 0.14),
              scale: p * (1 + 0.35 * call) * out,
              translate: `0 ${-call * size * 0.2}px`,
              opacity: clamp01(p * 2) * out,
            }}
          >
            {L.upper}
          </div>
        );
      })}
    </>
  );
};

export const rowHomes = (n: number): Home[] => {
  // small groups get bigger, more spread-out characters
  const gap = Math.min(n <= 4 ? 340 : n <= 6 ? 270 : 225, 1780 / n);
  const h = n <= 4 ? 320 : n <= 6 ? 285 : n > 8 ? 225 : 255;
  return Array.from({ length: n }, (_, k) => ({ x: W / 2 + (k - (n - 1) / 2) * gap, y: FOOT_Y, h }));
};

/** c = beats since the group section started, len = its length (16 by default). */
export const Chorus: React.FC<{ c: number; len: number; ids: number[] }> = ({ c, len, ids }) => {
  const homes = rowHomes(ids.length);
  // roll call spans the middle of the section (~9 beats of 16)
  const cfg = { dropStep: 0.22, callStart: 4, callStep: Math.min(2, (len - 7) / ids.length) };
  return (
    <>
      <LetterRow c={c} ids={ids} xs={homes.map((h) => h.x)} top={300} size={150} outAt={len - 1.7} {...cfg} />
      <Group c={c} len={len} ids={ids} homes={homes} exitAt={len - 1.5} {...cfg} />
    </>
  );
};
