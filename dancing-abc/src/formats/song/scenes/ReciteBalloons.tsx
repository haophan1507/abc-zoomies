// Recite, "balloons" style: every letter stands on the floor holding a balloon on a string. As its name is sung the
// letter crouches, the balloon pulls the string tight and lifts it off the ground, feet dangling, and it floats there
// bobbing (its shadow stays behind on the floor). Once all float they dance in the air, then spring away while the
// balloons drift up and fade. More than 9 letters: two or three rows, every second row shifted half a step so the
// balloons rise between the letters of the row above.
import React from "react";
import { backOut, clamp01, idle, popIn, smooth, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const LIFT: Record<number, number> = { 1: 170, 2: 60, 3: 26 };

export const ReciteBalloons: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [300, 170, 120], stagger: 0.5, pitch: [300, 200] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const drift = smooth((c - exitAt) / 1.2); // the balloons float away after the letters spring off
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const cell = cs[k];
        const L = letters[i];
        const h = cell.h;
        const t = c - at;
        const lift = LIFT[Math.min(3, cell.rows)] * (t < 0 ? 0 : backOut(t / 0.65)) * (c < exitAt ? 1 : 1);
        // crouch before the pull, a stretch as it leaves the ground
        const crouch = t > -0.2 && t < 0 ? Math.sin(Math.PI * (-t / 0.2) * 0.5) * 0.1 : 0;
        const stretch = t >= 0 && t < 0.45 ? 0.07 * Math.sin(Math.PI * (t / 0.45)) : 0;
        const bob = t > 0.65 ? Math.sin(c * 2.6 + k * 1.1) * 9 : 0;
        const air = lift + bob;
        const base = idle(c + k * 0.2, 4);
        const m: Motion = { ...base, h: air, sx: base.sx - stretch * 0.6 + crouch, sy: base.sy + stretch - crouch, scale: Math.min(1, popIn(c + 0.6 - k * 0.04, 0.45)) };
        const look: Sched = [[-9, "stand"], [at - 0.05, "jump"], [at + 2, "wave"], ...dance.slice(1)];
        const rb = h * 0.31;
        const sl = h * 0.42;
        const top = cell.floor - h - air; // top of the letter's head
        const sway = Math.sin(c * 1.7 + k * 0.9) * 8;
        const bx = cell.x + sway + (cell.row % 2 ? 0 : 0);
        const by = top - sl - rb * 1.1 - drift * 500;
        const taut = t >= 0 ? Math.exp(-Math.max(0, t - 0.5) * 3) : 0; // the string wiggles once taut
        const bal = Math.min(1, popIn(c + 0.6 - k * 0.04, 0.45)) * out;
        return (
          <React.Fragment key={L.upper}>
            <Performer i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} x={cell.x} y={cell.floor} h={h} m={m} bob={0} look={poseAt(look, c)} />
            {bal > 0.01 ? (
              <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: clamp01(bal * 2) }}>
                <path
                  d={`M${cell.x},${top + 6 - drift * 500 * 0} Q${cell.x + sway * 1.5 + Math.sin(c * 14) * 7 * taut},${(top + by + rb * 1.1) / 2} ${bx},${by + rb * 1.1}`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={4}
                  strokeLinecap="round"
                />
                <g transform={`translate(${bx} ${by}) scale(${bal * (1 + (t >= 0 && t < 0.4 ? 0.1 * Math.sin(Math.PI * t / 0.4) : 0))})`}>
                  <ellipse cx={0} cy={rb * 0.16} rx={rb} ry={rb * 1.12} fill={rgba(ink, 0.1)} />
                  <path d={`M0 ${rb * 1.2} L${-rb * 0.16} ${rb * 1.5} L${rb * 0.16} ${rb * 1.5} Z`} fill={mix(L.color, "#000000", 0.15)} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
                  <ellipse cx={0} cy={0} rx={rb} ry={rb * 1.12} fill={L.color} stroke="#FFFFFF" strokeWidth={5} />
                  <ellipse cx={rb * 0.25} cy={rb * 0.35} rx={rb * 0.62} ry={rb * 0.62} fill={mix(L.color, "#000000", 0.12)} opacity={0.35} />
                  <ellipse cx={-rb * 0.36} cy={-rb * 0.42} rx={rb * 0.17} ry={rb * 0.3} fill="#FFFFFF" opacity={0.8} transform={`rotate(28 ${-rb * 0.36} ${-rb * 0.42})`} />
                  <circle cx={-rb * 0.1} cy={-rb * 0.78} r={rb * 0.06} fill={lighten(L.color, 0.8)} />
                </g>
              </svg>
            ) : null}
          </React.Fragment>
        );
      })}
    </>
  );
};
