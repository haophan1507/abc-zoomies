// Group line, "pyramid" style: the letters drop in tier by tier, the bottom tier first, and stand on the heads of the
// tier below, each one between two below it, until they make a pyramid (the top tier has one or two letters, the lowest
// as many as the pyramid is tiers tall). Then the whole pyramid bends its knees together on every beat, the bottom
// tiers most, and the top ones wave. A golden star pops onto the peak when it is built and wobbles with the bounce. As the line ends the top tier springs away first. Up to 26 letters fit one pyramid
// (five to seven tiers): the letters and the pyramid shrink as it grows.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, popIn, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";

const BASE = FOOT_Y - 15; // foot line of the lowest tier
const PITCH = 0.93; // a tier stands this much of a letter's height above the one below: only the feet overlap the heads below
const TIER_STEP = 0.22; // beats between tiers dropping in
const SQUASH = 0.07; // how far the lowest tier bends on a beat

/** letters per tier, top first: 1, 2, 3 …, the top tiers left out when there are fewer letters than a full pyramid */
const tiers = (n: number): number[] => {
  if (n > 15) {
    // a flat-topped pyramid of five tiers, each one letter wider than the one above, the lowest taking the spare letters
    const a = Math.floor((n - 10) / 5);
    const sizes = Array.from({ length: 5 }, (_, j) => a + j);
    let extra = n - sizes.reduce((x, y) => x + y, 0);
    for (let j = 4; extra > 0; j = j === 0 ? 4 : j - 1, extra--) sizes[j]++;
    return sizes;
  }
  let r = 1;
  while ((r * (r + 1)) / 2 < n) r++;
  const sizes = Array.from({ length: r }, (_, j) => j + 1);
  let excess = (r * (r + 1)) / 2 - n;
  for (let j = 0; j < r && excess > 0; j++) {
    const take = Math.min(sizes[j], excess);
    sizes[j] -= take;
    excess -= take;
  }
  return sizes.filter((s) => s > 0);
};

export const GroupPyramid: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const { ids, beats: len } = shot;
  const n = ids.length;
  const rows = tiers(n);
  const R = rows.length;
  const widest = rows[R - 1];
  // the pyramid fits 700 px of height and 1700 of width
  const h = Math.min(250, 700 / ((R - 1) * PITCH + 1), 1700 / (widest * 0.92));
  const gap = Math.min(h * 0.92, 1700 / widest);
  const exitAt = len - 1.5;
  const landed = 0.15 + (R - 1) * TIER_STEP + DROP_TOTAL;
  const dipAmount = Math.min(1, Math.max(0, (c - landed + 0.3) / 0.5)) * (c < exitAt ? 1 : 0);
  // everybody bends on the beat: 1 on the beat, 0 half a beat later
  const dip = ((1 + Math.cos(2 * Math.PI * c)) / 2) * dipAmount;
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(landed / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  let k = 0;
  const out: React.ReactNode[] = [];
  rows.forEach((per, j) => {
    const fromBottom = R - 1 - j;
    const baseFoot = BASE - fromBottom * h * PITCH;
    for (let q = 0; q < per; q++, k++) {
      const L = letters[ids[k]];
      const x = W / 2 + (q - (per - 1) / 2) * gap;
      const t = c - 0.15 - fromBottom * TIER_STEP - q * 0.03;
      const te = c - exitAt - j * 0.1 - q * 0.03;
      if (t < 0) continue;
      // the tiers below bend, so this one sinks with them
      const foot = baseFoot + fromBottom * h * PITCH * SQUASH * dip;
      let m: Motion;
      let look: Look;
      if (te >= 0) {
        m = leave(te, 150);
        look = still("jump");
      } else if (t < DROP_TOTAL) {
        m = drop(t, 650);
        look = still(t < FALL ? "jump" : "stand");
      } else {
        const i0 = idle(c + k * 0.1, 0);
        const sq = SQUASH * dip * (0.4 + 0.6 * (fromBottom / Math.max(1, R - 1)));
        m = { ...i0, sy: 1 - sq, sx: 1 + sq * 0.8 };
        // the top tier waves, the others dance on the sched
        look = j === 0 && R > 1 ? still(Math.floor(c) % 2 === 0 ? "wave" : "stand") : poseAt(sched, c);
      }
      out.push(
        <React.Fragment key={L.upper}>
          <Puff x={x} y={foot} t={t - FALL} spread={h * 0.45} />
          <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} rot={Math.sin(c * Math.PI + k * 1.3) * 1.2} />
          <Sparkle x={x} y={foot - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />
        </React.Fragment>,
      );
    }
  });
  // the peak star: pops with an overshoot once the pyramid stands, rides on the top tier and shrinks away at the end
  const starT = c - landed + 0.3;
  const starS = popIn(starT, 0.5) * (1 - Math.min(1, Math.max(0, (c - exitAt) / 0.4)));
  const sz = h * 0.5;
  const star = starS > 0.01 && (
    <svg key="star" viewBox="0 0 100 100" width={sz} height={sz} style={{ position: "absolute", left: W / 2 - sz / 2, top: BASE - (R - 1) * h * PITCH - h * 1.12 + (R - 1) * h * PITCH * SQUASH * dip - sz * 0.4, scale: starS, rotate: `${Math.sin(c * Math.PI) * 9}deg`, filter: "drop-shadow(0 5px 0 rgba(0,0,0,0.12))" }}>
      <path d="M50 6 L63 36 L95 38 L70 58 L79 90 L50 72 L21 90 L30 58 L5 38 L37 36 Z" fill="#FFD84A" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
      <path d="M50 18 L58 38 L50 42 Z" fill="#FFF3B0" />
    </svg>
  );
  return (
    <>
      {out}
      {star}
    </>
  );
};
