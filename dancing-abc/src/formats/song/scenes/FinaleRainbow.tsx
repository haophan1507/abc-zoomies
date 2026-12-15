// Last line of the song, "rainbow" style: a rainbow paints itself across the screen from left to right, and puffy clouds
// bounce up at its two feet. Then the letters hop onto it one after another, A at the left foot to Z at the right foot,
// standing in two staggered rows along the curve (each tilted to the slope), and wave. Once they are all there a "wave"
// of hops runs along the arch again and again, and the clouds rock gently; the goodbye pops above the arch. The timing of
// the hops is spread over the first part of the shot so a short one is on the rainbow at once.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { backOut, clamp01, drop, DROP_TOTAL, FALL, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const CX = W / 2;
const BASE = 1060;
const RX = 880;
const RY = 560;
const BAND = 21;
const COLORS = ["#F0595A", "#FF9D4D", "#FFD84D", "#6CC96F", "#4BB7F0", "#5C7CFA", "#A66CE6"];
/** the point on the arch for letter i: f = 0 outer edge .. 1 inner edge */
const spot = (i: number, f: number) => {
  const th = Math.acos((i / 25 * 2 - 1) * 0.96); // evenly along the width, so the steep ends are not crowded
  const rx = RX - 150 * f;
  const ry = RY - 150 * f;
  return { x: CX + rx * Math.cos(th), y: BASE - ry * Math.sin(th), th };
};

export const FinaleRainbow: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const paint = smooth(c / 1.4);
  const hopSpan = Math.max(1.2, Math.min(3, bye - 1.2)); // beats over which the 26 hop on
  const allOn = 0.6 + hopSpan + DROP_TOTAL;
  const sched: Sched = [[-9, "stand"], [0.6, "wave"]];
  for (let b = Math.ceil(allOn / 2) * 2 + 2, j = 0; b < 400; b += 4, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const cloud = (side: number) => {
    const g = backOut(clamp01((c - 0.5) / 0.7));
    const x = CX + side * (RX - 70);
    const rock = Math.sin(c * 1.3 + side) * 6;
    return (
      <g key={side} transform={`translate(${x} ${BASE - 10 + rock}) scale(${g})`}>
        <ellipse cx={0} cy={22} rx={170} ry={44} fill={rgba(ink, 0.1)} />
        {[[-80, 0, 62], [0, -22, 80], [84, 0, 64], [-30, 14, 60], [44, 16, 56]].map(([cx2, cy2, r], k) => <circle key={k} cx={cx2} cy={cy2} r={r} fill="#FFFFFF" stroke="#E2ECFA" strokeWidth={5} />)}
      </g>
    );
  };
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <path d={`M ${CX - RX + 75} ${BASE} A ${RX - 75} ${RY - 75} 0 0 1 ${CX + RX - 75} ${BASE}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - paint} fill="none" stroke="#FFFFFF" strokeWidth={BAND * 7 + 16} strokeLinecap="butt" />
        {COLORS.map((col, k) => {
          const rx = RX - BAND * (k + 0.5);
          const ry = RY - BAND * (k + 0.5);
          return <path key={k} d={`M ${CX - rx} ${BASE} A ${rx} ${ry} 0 0 1 ${CX + rx} ${BASE}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - paint} fill="none" stroke={col} strokeWidth={BAND + 0.6} />;
        })}
        {cloud(-1)}
        {cloud(1)}
      </svg>
      {[0, 1].map((par) =>
        IDS.filter((i) => i % 2 === par).map((i) => {
          const L = letters[i];
          const f = par === 0 ? 0.22 : 0.78;
          const p = spot(i, f);
          const t = c - 0.6 - (i / 25) * hopSpan;
          if (t < 0) return null;
          let m: Motion;
          let look = poseAt(sched, c);
          if (t < DROP_TOTAL) {
            m = drop(t, 520);
            look = still(t < FALL ? "jump" : "stand");
          } else {
            m = idle(c + i * 0.08, 5);
            // a wave of hops runs along the arch, A to Z, every four beats
            const w = ((c - allOn - 1 - i * 0.07) % 4 + 4) % 4;
            if (c > allOn + 1 && w < 0.6) m = { ...m, h: m.h + 60 * Math.sin((Math.PI * w) / 0.6) };
          }
          const tilt = Math.max(-30, Math.min(30, (-(p.th * 180) / Math.PI + 90) * 0.4));
          return (
            <React.Fragment key={L.upper}>
              <Puff x={p.x} y={p.y} t={t - FALL} spread={70} />
              <Actor upper={L.upper} look={look} x={p.x} footY={p.y} height={150} m={m} rot={tilt} />
            </React.Fragment>
          );
        }),
      )}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
