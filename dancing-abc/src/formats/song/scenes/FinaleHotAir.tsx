// Last line of the song, "hot air balloons" style: eleven striped balloons float up from below the screen one after the
// other (each overshoots a little and settles), in two staggered rows: six low ones with three letters standing side by
// side on the rim of a wicker basket, and five higher ones between them with two letters each; no letter overlaps another
// and every one is whole. The burners whoosh a flame on every second beat and the envelope puffs out with it, the letters
// dance and wave while the balloons bob and sway. Then the balloons lift off one by one, each rope swinging, and drift up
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

const S = 0.66; // the envelope is the unit envelope (about 336 x 352) scaled down
const H = 112; // letter height
/** the baskets: cx = middle, rim = the line the letters stand on, n = letters in it. Letters go A to Z low row first, left to right. */
const BALLOONS = [
  ...[0, 1, 2, 3, 4, 5].map((k) => ({ cx: 160 + k * 320, rim: 975, n: k < 4 ? 3 : 2 })),
  ...[0, 1, 2, 3, 4].map((k) => ({ cx: 320 + k * 320, rim: 580, n: 2 })),
];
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
  const balloons = BALLOONS.map(({ cx, rim, n }, k) => {
    const inT = (c - 0.1 - k * 0.12) / 1.5;
    const enter = 1 - backOut(clamp01(inT)); // 1 = far below the screen
    const lt = c - liftAt - ((k * 7) % 11) * 0.12;
    const lift = lt > 0 ? 1500 * Math.pow(clamp01(lt / 2.4), 2.1) : 0;
    const bob = Math.sin(c * 1.3 + k * 1.1) * 12 * smooth(inT);
    const y = enter * 900 + bob - lift;
    const sway = Math.sin(c * 0.9 + k) * 2.2 + (lt > 0 ? Math.sin(lt * 5) * 3 * Math.exp(-lt * 0.8) : 0);
    const pulse = ((c + k * 0.5) % 2) / 2; // the burner, every second beat
    const burn = pulse < 0.22 ? Math.sin((pulse / 0.22) * Math.PI) : 0;
    const [c1, c2] = PALETTES[k % PALETTES.length];
    const envBottom = rim - H - 36;
    const cy = envBottom - 176 * S;
    const hw = n === 3 ? 150 : 118; // half width of the basket
    const people = Array.from({ length: n }, (_, q) => {
      const i = IDS[idx++];
      const L = letters[i];
      const x = cx + (q - (n - 1) / 2) * (n === 3 ? 98 : 112);
      const look = inT < 1 ? still("jump") : poseAt(sched(k), c);
      const m: Motion = idle(c + i * 0.15, 5);
      return <Actor key={L.upper} upper={L.upper} look={look} x={x} footY={rim - 2} height={H} m={m} rot={Math.sin(c * Math.PI * 0.5 + i) * 2} />;
    });
    if (y < -1400) return null;
    const env = `M 0 -176 C 220 -176 210 80 70 176 L -70 176 C -210 80 -220 -176 0 -176 Z`;
    return (
      <div key={k} style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `0 ${y}px`, rotate: `${sway}deg`, transformOrigin: `${cx}px ${cy}px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* ropes from the rim corners up to the envelope, either side of the letters */}
          {[-1, 1].map((s) => <path key={s} d={`M ${cx + s * hw} ${rim + 4} L ${cx + s * 46} ${envBottom - 4}`} stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" />)}
          {[-1, 1].map((s) => <path key={`i${s}`} d={`M ${cx + s * hw} ${rim + 4} L ${cx + s * 46} ${envBottom - 4}`} stroke={rgba(ink, 0.35)} strokeWidth={3} strokeLinecap="round" />)}
          {/* the envelope: stripes in two colours, puffing with the burner */}
          <g transform={`translate(${cx} ${cy}) scale(${S * (1 + 0.035 * burn)} ${S * (1 + 0.05 * burn)})`}>
            <clipPath id={`hb${k}`}><path d={env} /></clipPath>
            <g clipPath={`url(#hb${k})`}>
              <rect x={-240} y={-200} width={480} height={420} fill={c1} />
              {[-3, -1, 1, 3].map((s2) => <ellipse key={s2} cx={s2 * 42} cy={0} rx={42} ry={200} fill={c2} />)}
              <ellipse cx={-78} cy={-70} rx={22} ry={52} fill="#FFFFFF" opacity={0.45} transform="rotate(14 -78 -70)" />
            </g>
            <path d={env} fill="none" stroke="#FFFFFF" strokeWidth={8 / S} strokeLinejoin="round" />
          </g>
          {/* the burner flame */}
          {burn > 0 ? <path d="M 0 0 C 14 20 10 40 0 52 C -10 40 -14 20 0 0 Z" fill="#FFB43C" stroke="#FFFFFF" strokeWidth={4} transform={`translate(${cx} ${envBottom + 4}) scale(${0.6 + 0.5 * burn})`} /> : null}
        </svg>
        {people}
        {/* the basket: the letters stand on its rim, so nothing hides them */}
        <div style={{ position: "absolute", left: cx - hw - 6, top: rim, width: hw * 2 + 12, height: 56, borderRadius: "10px 10px 28px 28px", background: `repeating-linear-gradient(90deg, ${WICKER} 0px, ${WICKER} 22px, #C48A44 22px, #C48A44 28px)`, border: "7px solid #FFFFFF", boxSizing: "border-box", boxShadow: `0 8px 0 ${rgba(ink, 0.14)}` }} />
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
