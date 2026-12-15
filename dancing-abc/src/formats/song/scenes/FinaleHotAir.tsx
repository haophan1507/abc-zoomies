// Last line of the song, "hot air balloons" style: six big striped balloons float up from below the screen one after the
// other (each overshoots a little and settles), a basket of four or five letters hanging from each; the burners whoosh
// a flame on every second beat and the envelope puffs out with it, the letters dance and wave in their baskets while the
// balloons bob and sway at different heights. Then the balloons lift off one by one, each rope swinging, and drift up
// out of the top of the screen, leaving the goodbye. The lift-off follows the goodbye cue.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { backOut, clamp01, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const COUNTS = [5, 4, 5, 4, 4, 4];
const BASE_Y = [925, 880, 935, 875, 930, 885]; // bottom of each basket when floating
const PALETTES: [string, string][] = [["#FF8FB1", "#FFE29A"], ["#6EC6FF", "#FFFFFF"], ["#FFD45E", "#FF8FB1"], ["#8EDC9D", "#FFFFFF"], ["#C9A2F0", "#FFE29A"], ["#FF9D5C", "#FFFFFF"]];
const WICKER = "#D9A25E";

export const FinaleHotAir: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const liftAt = Math.max(2.6, bye - 2.0);
  let idx = 0;
  const sched = (k: number): Sched => {
    const out: Sched = [[-9, "wave"]];
    for (let b = 1.5 + k * 0.3, j = k; b < liftAt - 0.4; b += 2, j++) out.push([b, DANCE[j % DANCE.length]]);
    out.push([liftAt - 0.3, "wave"]);
    return out;
  };
  const balloons = COUNTS.map((n, k) => {
    const cx = 165 + k * 318;
    const inT = (c - 0.1 - k * 0.14) / 1.5;
    const enter = 1 - backOut(clamp01(inT)); // 1 = far below the screen
    const lt = c - liftAt - k * 0.22;
    const lift = lt > 0 ? 1500 * Math.pow(clamp01(lt / 2.4), 2.1) : 0;
    const bob = Math.sin(c * 1.3 + k * 1.1) * 14 * smooth(inT);
    const y = enter * 900 + bob - lift;
    const sway = Math.sin(c * 0.9 + k) * 2.2 + (lt > 0 ? Math.sin(lt * 5) * 3 * Math.exp(-lt * 0.8) : 0);
    const pulse = ((c + k * 0.5) % 2) / 2; // the burner, every second beat
    const burn = pulse < 0.22 ? Math.sin((pulse / 0.22) * Math.PI) : 0;
    const [c1, c2] = PALETTES[k];
    const by = BASE_Y[k];
    const env = { cy: by - 480, rx: 168, ry: 176 };
    const people = Array.from({ length: n }, (_, q) => {
      const i = IDS[idx++];
      const L = letters[i];
      const x = cx + (q - (n - 1) / 2) * 56;
      const back = q % 2 === 0;
      const look = inT < 1 ? still("jump") : poseAt(sched(k), c);
      const m: Motion = idle(c + i * 0.15, 6);
      return <Actor key={L.upper} upper={L.upper} look={look} x={x} footY={by - 44 + (back ? -8 : 10)} height={back ? 140 : 150} m={m} rot={Math.sin(c * Math.PI * 0.5 + i) * 3} />;
    });
    if (y < -1400) return null;
    return (
      <div key={k} style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `0 ${y}px`, rotate: `${sway}deg`, transformOrigin: `${cx}px ${env.cy - 60}px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <ellipse cx={cx} cy={by + 22} rx={150} ry={14} fill={rgba(ink, 0.12)} opacity={lt > 0 || inT < 1 ? 0 : 1} />
          {/* ropes */}
          {[-1, 1].map((s) => <path key={s} d={`M ${cx + s * 130} ${by - 70} L ${cx + s * 104} ${env.cy + env.ry - 6}`} stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" />)}
          {[-1, 1].map((s) => <path key={`i${s}`} d={`M ${cx + s * 130} ${by - 70} L ${cx + s * 104} ${env.cy + env.ry - 6}`} stroke={rgba(ink, 0.35)} strokeWidth={3} strokeLinecap="round" />)}
          {/* the envelope: stripes in two colours, puffing with the burner */}
          <g transform={`translate(${cx} ${env.cy}) scale(${1 + 0.035 * burn} ${1 + 0.05 * burn}) translate(${-cx} ${-env.cy})`}>
            <clipPath id={`hb${k}`}><path d={`M ${cx} ${env.cy - env.ry} C ${cx + 220} ${env.cy - env.ry} ${cx + 210} ${env.cy + 80} ${cx + 70} ${env.cy + env.ry} L ${cx - 70} ${env.cy + env.ry} C ${cx - 210} ${env.cy + 80} ${cx - 220} ${env.cy - env.ry} ${cx} ${env.cy - env.ry} Z`} /></clipPath>
            <g clipPath={`url(#hb${k})`}>
              <rect x={cx - 240} y={env.cy - 200} width={480} height={420} fill={c1} />
              {[-3, -1, 1, 3].map((s) => <ellipse key={s} cx={cx + s * 42} cy={env.cy} rx={42} ry={200} fill={c2} />)}
              <ellipse cx={cx - 78} cy={env.cy - 70} rx={22} ry={52} fill="#FFFFFF" opacity={0.45} transform={`rotate(14 ${cx - 78} ${env.cy - 70})`} />
            </g>
            <path d={`M ${cx} ${env.cy - env.ry} C ${cx + 220} ${env.cy - env.ry} ${cx + 210} ${env.cy + 80} ${cx + 70} ${env.cy + env.ry} L ${cx - 70} ${env.cy + env.ry} C ${cx - 210} ${env.cy + 80} ${cx - 220} ${env.cy - env.ry} ${cx} ${env.cy - env.ry} Z`} fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          </g>
          {/* the burner flame */}
          {burn > 0 ? (
            <g transform={`translate(${cx} ${env.cy + env.ry + 4}) scale(${0.6 + 0.6 * burn})`}>
              <path d="M0 -4 C 24 30 18 62 0 74 C -18 62 -24 30 0 -4 Z" fill="#FFB43C" stroke="#FFFFFF" strokeWidth={5} transform="rotate(180) translate(0 -70)" />
            </g>
          ) : null}
        </svg>
        {people}
        {/* the basket in front of the feet */}
        <div style={{ position: "absolute", left: cx - 150, top: by - 62, width: 300, height: 82, borderRadius: "10px 10px 30px 30px", background: `repeating-linear-gradient(90deg, ${WICKER} 0px, ${WICKER} 22px, #C48A44 22px, #C48A44 28px)`, border: "7px solid #FFFFFF", boxSizing: "border-box", boxShadow: `0 8px 0 ${rgba(ink, 0.14)}` }} />
        <div style={{ position: "absolute", left: cx - 156, top: by - 70, width: 312, height: 18, borderRadius: 9, background: "#E8B870", border: "6px solid #FFFFFF", boxSizing: "border-box" }} />
      </div>
    );
  });
  return (
    <>
      {balloons}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
