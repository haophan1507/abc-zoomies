// Recital, "stairs" style: a staircase rising from left to right; as each name is sung its step pops up and its letter
// lands on it, so the row climbs A, B, C… Once all are up they dance, then spring away and the steps sink. More than 13
// letters: two staircases, the first letters on the upper one.
import React from "react";
import { clamp01, popIn, smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { Home } from "../../../kit/acts/Chorus";
import type { SceneProps } from "./registry";
import { danceSched, LandedLetter } from "./landing";
import { rowSizes } from "./rowSplit";

const PER_STAIR = 13;

type Stair = { homes: Home[]; step: number; floor: number; w: number };

/** one staircase for m letters: base = the foot line of the first step, rise = how far the last step is above it */
const stair = (m: number, base: number, rise: number, h: number, floor: number): Stair => {
  const gap = Math.min(m <= 4 ? 300 : 230, 1560 / m);
  return {
    homes: Array.from({ length: m }, (_, k) => ({ x: W / 2 + (k - (m - 1) / 2) * gap, y: base - (m === 1 ? 0 : (k * rise) / (m - 1)), h: Math.min(h, gap * 1.35) })),
    step: gap,
    floor,
    w: gap,
  };
};

export const ReciteStairs: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const sizes = rowSizes(calls.length, PER_STAIR);
  const stairs: Stair[] = sizes.map((m, r) =>
    sizes.length === 1 ? stair(m, FOOT_Y - 10, Math.min(480, (m - 1) * 85), 280, FOOT_Y + 70) : r === 0 ? stair(m, 560, 150, 170, 595) : stair(m, 975, 150, 190, FOOT_Y + 70),
  );
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const sink = smooth((c - exitAt) / 0.8);
  return (
    <>
      {calls.map(({ i, at }, k) => {
        let r = 0;
        let j = k;
        while (j >= sizes[r]) j -= sizes[r++];
        const st = stairs[r];
        const home = st.homes[j];
        const L = letters[i];
        const up = popIn(c - (at - 0.9), 0.4) * (1 - sink); // the step comes up just before the letter lands
        if (up <= 0.01) return null;
        const top = home.y;
        const depth = st.floor - top;
        const lit = clamp01(1 - (c - at) / 1.5); // the step glows for a moment as its letter arrives
        return (
          <div
            key={L.upper}
            style={{
              position: "absolute",
              left: home.x - st.w / 2,
              width: st.w,
              top,
              height: depth,
              scale: `1 ${up}`,
              transformOrigin: "50% 100%",
              borderRadius: "14px 14px 0 0",
              background: `linear-gradient(180deg, ${lighten(L.color, 0.2 + 0.4 * lit)}, ${L.color})`,
              border: "6px solid #FFFFFF",
              boxShadow: `0 6px 0 ${rgba(ink, 0.15)}`,
            }}
          />
        );
      })}
      {calls.map(({ i, at }, k) => {
        let r = 0;
        let j = k;
        while (j >= sizes[r]) j -= sizes[r++];
        return <LandedLetter key={i} i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} home={stairs[r].homes[j]} fallH={520} />;
      })}
    </>
  );
};
