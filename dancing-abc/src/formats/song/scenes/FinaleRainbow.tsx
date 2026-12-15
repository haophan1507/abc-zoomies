// Last line of the song, "rainbow" style: three rainbows, one inside the other, paint themselves across the screen from
// left to right (the outer one spans almost the whole width) and puffy clouds bounce up at the feet of the outer one. Then
// the letters hop onto them one after another, A to K on the outer arch, L to T on the middle one and U to Z on the inner
// one, each standing upright (a little tilted to the slope) with clear space around it, and wave. Once they are all there a
// "wave" of hops runs along the arches again and again; the goodbye pops above the top arch. The hops are spread over the
// first part of the shot so a short one is on the rainbows at once.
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
const COLORS = ["#F0595A", "#FF9D4D", "#FFD84D", "#6CC96F", "#4BB7F0", "#5C7CFA", "#A66CE6"];
const BAND = 11; // thickness of one coloured stripe
/** the arches, outer first: half widths and heights of the (middle of the) band, and the letters on it */
const ARCHES = [
  { rx: 905, ry: 520, n: 11, from: 0 },
  { rx: 700, ry: 330, n: 9, from: 11 },
  { rx: 480, ry: 140, n: 6, from: 20 },
];
const LETTER_H = 138;
/** the point on arch a for its q-th letter, spread evenly across the width */
const spot = (a: number, q: number) => {
  const { rx, ry, n } = ARCHES[a];
  const f = ((q + 0.5) / n) * 2 - 1; // -1 .. 1
  const th = Math.acos(f * 0.93);
  return { x: CX + rx * Math.cos(th), y: BASE - ry * Math.sin(th) + 4, th };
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
    const x = CX + side * (ARCHES[0].rx - 20);
    const rock = Math.sin(c * 1.3 + side) * 6;
    return (
      <g key={side} transform={`translate(${x} ${BASE - 6 + rock}) scale(${g})`}>
        <ellipse cx={0} cy={22} rx={150} ry={40} fill={rgba(ink, 0.1)} />
        {[[-70, 0, 54], [0, -20, 70], [74, 0, 56], [-26, 12, 52], [38, 14, 50]].map(([cx2, cy2, r], k) => <circle key={k} cx={cx2} cy={cy2} r={r} fill="#FFFFFF" stroke="#E2ECFA" strokeWidth={5} />)}
      </g>
    );
  };
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {ARCHES.map(({ rx, ry }, a) => {
          const w = BAND * 7;
          return (
            <g key={a}>
              <path d={`M ${CX - rx} ${BASE} A ${rx} ${ry} 0 0 1 ${CX + rx} ${BASE}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - paint} fill="none" stroke="#FFFFFF" strokeWidth={w + 14} />
              {COLORS.map((col, k) => {
                const r = (k - 3) * BAND;
                return <path key={k} d={`M ${CX - rx - r} ${BASE} A ${rx + r} ${ry + r} 0 0 1 ${CX + rx + r} ${BASE}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - paint} fill="none" stroke={col} strokeWidth={BAND + 0.6} />;
              })}
            </g>
          );
        })}
        {cloud(-1)}
        {cloud(1)}
      </svg>
      {ARCHES.map((arch, a) =>
        Array.from({ length: arch.n }, (_, q) => {
          const i = IDS[arch.from + q];
          const L = letters[i];
          const p = spot(a, q);
          const t = c - 0.6 - (i / 25) * hopSpan;
          if (t < 0) return null;
          let m: Motion;
          let look = poseAt(sched, c);
          if (t < DROP_TOTAL) {
            m = drop(t, 520);
            look = still(t < FALL ? "jump" : "stand");
          } else {
            m = idle(c + i * 0.08, 5);
            // a wave of hops runs along the arches, A to Z, every four beats
            const w = ((c - allOn - 1 - i * 0.07) % 4 + 4) % 4;
            if (c > allOn + 1 && w < 0.6) m = { ...m, h: m.h + 50 * Math.sin((Math.PI * w) / 0.6) };
          }
          const tilt = Math.max(-22, Math.min(22, (-(p.th * 180) / Math.PI + 90) * 0.3));
          return (
            <React.Fragment key={L.upper}>
              <Puff x={p.x} y={p.y} t={t - FALL} spread={70} />
              <Actor upper={L.upper} look={look} x={p.x} footY={p.y} height={LETTER_H} m={m} rot={tilt} />
            </React.Fragment>
          );
        }),
      )}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
