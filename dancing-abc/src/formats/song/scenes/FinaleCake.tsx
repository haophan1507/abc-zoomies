// Last line of the song, "birthday cake" style: a big two-tier cake pops up in the middle, bunting hangs along the top and
// all 26 letters drop in round it (ten along the back with a gap for the candles, eight and eight at its sides); five candles flicker. Just before
// the goodbye every letter leans in and puffs: gusts of wind sweep in from both sides, the flames bend, pop out and curl
// away as smoke, the cake does a happy squash, and confetti rains down. Then the goodbye. The cake and the candles keep
// their own colours; the timing follows the goodbye cue so a short shot blows the candles at once and a long one dances first.
import React from "react";
import { Confetti } from "../../../kit/fx/Confetti";
import { clamp01, popIn, smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { Group, type Home } from "../../../kit/acts/Chorus";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const CX = W / 2;
const FLOOR = 985;
const CANDLE_X = [-110, -55, 0, 55, 110];
const CANDLE_COLORS = ["#FF8FB1", "#6EC6FF", "#FFD45E", "#8EDC9D", "#C9A2F0"];

const homes: Home[] = (() => {
  const out: Home[] = [];
  for (let k = 0; k < 10; k++) out.push({ x: CX + (k < 5 ? -1 : 1) * (212 + (k < 5 ? 4 - k : k - 5) * 166), y: 600, h: 170 });
  for (let k = 0; k < 8; k++) out.push({ x: CX + (k < 4 ? -1 : 1) * (275 + (k < 4 ? 3 - k : k - 4) * 180), y: 790, h: 185 });
  for (let k = 0; k < 8; k++) out.push({ x: CX + (k < 4 ? -1 : 1) * (345 + (k < 4 ? 3 - k : k - 4) * 172), y: FLOOR, h: 195 });
  return out;
})();

/** one flame; bend = -1..1 sideways (the puff), out = 0 alive .. 1 gone */
const Flame: React.FC<{ x: number; y: number; c: number; k: number; bend: number; out: number }> = ({ x, y, c, k, bend, out }) => {
  const s = (1 - out) * (1 + 0.1 * Math.sin(c * 9 + k * 2));
  if (s <= 0.02) return null;
  return (
    <g transform={`translate(${x} ${y}) rotate(${bend * 38 + Math.sin(c * 6 + k) * 4}) scale(${s})`}>
      <path d="M0 -62 C 22 -34 20 -6 0 0 C -20 -6 -22 -34 0 -62 Z" fill="#FFB43C" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
      <path d="M0 -34 C 10 -20 9 -6 0 -2 C -9 -6 -10 -20 0 -34 Z" fill="#FFF3A8" />
    </g>
  );
};

export const FinaleCake: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set } = useSet();
  const { ink, confetti } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const blowAt = Math.max(2.3, bye - 1.5); // the puff
  const outAt = blowAt + 0.45; // the flames are out
  const grow = popIn(c - 0.1, 0.6);
  const hug = c > blowAt + 0.4 ? Math.sin(Math.PI * clamp01((c - blowAt - 0.4) / 0.7)) : 0; // the happy squash
  const bend = smooth((c - blowAt) / 0.35) * (c < outAt ? 1 : 0);
  const out = smooth((c - outAt) / 0.2);
  const wisp = (c - outAt) / 1.4;
  // gusts from both sides while blowing
  const gust = (side: number) => {
    const u = (c - blowAt) / 0.7;
    if (u < 0 || u > 1) return null;
    return [0, 1, 2].map((r) => (
      <path key={r} d={`M ${CX + side * (560 - u * 330)} ${640 + r * 26} q ${side * -50} -16 ${side * -100} 0`} fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" opacity={0.85 * Math.sin(Math.PI * u)} />
    ));
  };
  return (
    <>
      {/* bunting along the top */}
      <svg width={W} height={200} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <path d={`M -20 20 Q ${CX} 120 ${W + 20} 20`} fill="none" stroke={rgba(ink, 0.45)} strokeWidth={4} />
        {Array.from({ length: 17 }, (_, k) => {
          const u = (k + 0.5) / 17;
          const x = -20 + (W + 40) * u;
          const y = 20 + 200 * u * (1 - u) * 0.5 + 0;
          const sway = Math.sin(c * Math.PI * 0.5 + k) * 5;
          return <path key={k} transform={`translate(${x} ${y - 4}) rotate(${sway})`} d="M -34 0 L 34 0 L 0 76 Z" fill={confetti[k % confetti.length]} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" opacity={smooth((c - k * 0.05) / 0.4)} />;
        })}
      </svg>
      {/* the cake */}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transformOrigin: `${CX}px ${FLOOR}px`, scale: `${grow * 1.15 * (1 + 0.05 * hug)} ${grow * 1.15 * (1 - 0.07 * hug)}` }}>
        <ellipse cx={CX} cy={FLOOR + 6} rx={300} ry={34} fill={rgba(ink, 0.16)} />
        <ellipse cx={CX} cy={FLOOR - 4} rx={290} ry={30} fill="#FFFFFF" />
        <rect x={CX - 230} y={835} width={460} height={142} rx={38} fill="#FF9DBB" stroke="#FFFFFF" strokeWidth={8} />
        <path d={`M ${CX - 226} 868 q 18 44 36 0 q 18 52 36 0 q 18 40 36 0 q 18 50 36 0 q 18 44 36 0 q 18 52 36 0 q 18 40 36 0 q 18 50 36 0 q 18 44 36 0 q 18 50 36 0 q 18 40 36 0 q 18 48 36 0 L ${CX + 226} 835 L ${CX - 226} 835 Z`} fill="#FFF6E8" />
        <rect x={CX - 214} y={900} width={428} height={14} rx={7} fill="#FFFFFF" opacity={0.5} />
        {[-170, -110, -40, 30, 100, 160].map((dx, k) => <rect key={k} x={CX + dx} y={930 + (k % 2) * 16} width={18} height={7} rx={3.5} fill={CANDLE_COLORS[k % 5]} transform={`rotate(${(k * 53) % 90 - 40} ${CX + dx} 930)`} />)}
        <rect x={CX - 150} y={715} width={300} height={124} rx={34} fill="#FFE29A" stroke="#FFFFFF" strokeWidth={8} />
        <path d={`M ${CX - 146} 744 q 20 40 40 0 q 20 46 40 0 q 20 36 40 0 q 20 46 40 0 q 20 40 40 0 q 20 46 40 0 q 20 36 40 0 L ${CX + 146} 715 L ${CX - 146} 715 Z`} fill="#FFFFFF" />
        <rect x={CX - 134} y={792} width={268} height={12} rx={6} fill="#FFFFFF" opacity={0.55} />
        {/* candles with their flames */}
        {CANDLE_X.map((dx, k) => (
          <g key={k}>
            <rect x={CX + dx - 11} y={655} width={22} height={64} rx={9} fill={CANDLE_COLORS[k]} stroke="#FFFFFF" strokeWidth={5} />
            <rect x={CX + dx - 5} y={662} width={5} height={40} rx={2.5} fill="#FFFFFF" opacity={0.55} />
            <Flame x={CX + dx} y={646} c={c} k={k} bend={bend} out={out} />
            {/* smoke curling up once it is out */}
            {wisp > 0 && wisp < 1 ? <path d={`M ${CX + dx} 646 q ${14 * Math.sin(wisp * 6 + k)} -30 0 -${50 + wisp * 70}`} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.8 * (1 - wisp)} /> : null}
          </g>
        ))}
        {gust(-1)}
        {gust(1)}
      </svg>
      <Confetti t={c - blowAt - 0.3} seed="cake" colors={confetti} count={80} />
      <Group c={c} len={Math.max(len, 12)} ids={IDS} homes={homes} exitAt={Infinity} dropStep={0.04} callStart={0} callStep={0} callAt={[]} />
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
