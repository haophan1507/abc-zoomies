// Last line of the song, "trophy" style: a three-step podium stands in the middle with two soft spotlights crossing on it
// and 26 letters drop in round it (8 along the back, 10 beside the cup, 8 in front: every row inside x 60..1860 with clear space round the cup). Then
// the gold cup, with a happy face, floats down from the sky on a small parachute of ribbon, lands on the top step with a
// squash and a bounce, a ring of stars bursts off it, a glint sweeps over its gold, confetti falls and the letters keep
// dancing; the goodbye pops above. Timing follows the goodbye cue so even a short shot has the cup land before it.
import React from "react";
import { Confetti } from "../../../kit/fx/Confetti";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { Group, type Home } from "../../../kit/acts/Chorus";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const CX = W / 2;
const FLOOR = 985;
const TOP = 835; // top of the middle step
const homes: Home[] = (() => {
  const out: Home[] = [];
  for (let k = 0; k < 8; k++) out.push({ x: CX + (k < 4 ? -1 : 1) * (215 + (k < 4 ? 3 - k : k - 4) * 185), y: 600, h: 165 });
  for (let k = 0; k < 10; k++) out.push({ x: CX + (k < 5 ? -1 : 1) * (225 + (k < 5 ? 4 - k : k - 5) * 150), y: 790, h: 150 });
  for (let k = 0; k < 8; k++) out.push({ x: CX + (k < 4 ? -1 : 1) * (370 + (k < 4 ? 3 - k : k - 4) * 150), y: FLOOR, h: 170 });
  return out;
})();

export const FinaleTrophy: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set } = useSet();
  const { ink, confetti } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const landAt = Math.max(2.2, bye - 1.5);
  const fall = clamp01((c - (landAt - 1.4)) / 1.4);
  const y = -520 * (1 - smooth(fall)) ; // the cup's height above its place
  const hit = c - landAt;
  const squash = hit > 0 ? Math.exp(-hit * 6) * Math.cos(hit * 20) : 0; // lands, then a wobble
  const chute = fall < 1 ? 1 : Math.max(0, 1 - (c - landAt) / 0.5); // the parachute folds away on landing
  const glint = ((c - landAt - 0.3) % 3) / 1.2;
  const lamp = smooth((c - 0.8) / 1.2);
  const cupY = TOP + y;
  return (
    <>
      {/* spotlights from the top corners, crossing on the podium */}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: lamp }}>
        <defs>
          <linearGradient id="tr-lamp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
            <stop offset="1" stopColor="#FFF3B0" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <path d={`M 120 -20 L 260 -20 L ${CX + 150} ${FLOOR} L ${CX - 150} ${FLOOR} Z`} fill="url(#tr-lamp)" />
        <path d={`M ${W - 120} -20 L ${W - 260} -20 L ${CX - 150} ${FLOOR} L ${CX + 150} ${FLOOR} Z`} fill="url(#tr-lamp)" />
        {/* the podium */}
        <ellipse cx={CX} cy={FLOOR + 6} rx={330} ry={26} fill={rgba(ink, 0.14)} />
        {[
          { x: CX - 280, w: 187, top: 880, col: "#C9D3EA", dots: 2 },
          { x: CX + 93, w: 187, top: 910, col: "#E2A468", dots: 3 },
          { x: CX - 93, w: 186, top: TOP, col: "#FFD45E", dots: 1 },
        ].map((b, k) => (
          <g key={k}>
            <rect x={b.x} y={b.top} width={b.w} height={FLOOR - b.top} rx={16} fill={b.col} stroke="#FFFFFF" strokeWidth={8} />
            <rect x={b.x + 14} y={b.top + 12} width={b.w - 28} height={12} rx={6} fill="#FFFFFF" opacity={0.55} />
            {Array.from({ length: b.dots }, (_, d) => <circle key={d} cx={b.x + b.w / 2 + (d - (b.dots - 1) / 2) * 34} cy={b.top + 62} r={11} fill="#FFFFFF" opacity={0.9} />)}
          </g>
        ))}
      </svg>
      <Group c={c} len={Math.max(len, 12)} ids={IDS} homes={homes} exitAt={Infinity} dropStep={0.04} callStart={0} callStep={0} callAt={[]} />
      {/* the cup */}
      <svg width={W} height={1100} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <g transform={`translate(${CX} ${cupY}) scale(${0.8 * (1 + 0.1 * squash)} ${0.8 * (1 - 0.14 * squash)})`}>
          {chute > 0.02 ? (
            <g opacity={chute}>
              <path d="M -150 -300 Q 0 -420 150 -300 Q 75 -330 0 -300 Q -75 -330 -150 -300 Z" fill="#FF8FB1" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
              {[-150, -75, 0, 75, 150].map((sx) => <line key={sx} x1={sx} y1={-300} x2={sx * 0.2} y2={-250} stroke="#FFFFFF" strokeWidth={4} />)}
            </g>
          ) : null}
          <ellipse cx={0} cy={-6} rx={74} ry={14} fill="#C98E1E" stroke="#FFFFFF" strokeWidth={6} />
          <rect x={-60} y={-40} width={120} height={36} rx={10} fill="#E6A82A" stroke="#FFFFFF" strokeWidth={6} />
          <rect x={-18} y={-96} width={36} height={60} rx={8} fill="#F6C445" stroke="#FFFFFF" strokeWidth={6} />
          {/* handles */}
          <path d="M -88 -232 Q -140 -232 -128 -170 Q -116 -130 -76 -128" fill="none" stroke="#FFFFFF" strokeWidth={24} strokeLinecap="round" />
          <path d="M -88 -232 Q -140 -232 -128 -170 Q -116 -130 -76 -128" fill="none" stroke="#F6C445" strokeWidth={12} strokeLinecap="round" />
          <path d="M 88 -232 Q 140 -232 128 -170 Q 116 -130 76 -128" fill="none" stroke="#FFFFFF" strokeWidth={24} strokeLinecap="round" />
          <path d="M 88 -232 Q 140 -232 128 -170 Q 116 -130 76 -128" fill="none" stroke="#F6C445" strokeWidth={12} strokeLinecap="round" />
          {/* the bowl, with a face */}
          <clipPath id="tr-bowl"><path d="M -96 -250 L 96 -250 Q 100 -130 0 -96 Q -100 -130 -96 -250 Z" /></clipPath>
          <path d="M -96 -250 L 96 -250 Q 100 -130 0 -96 Q -100 -130 -96 -250 Z" fill="#FFD45E" stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          <g clipPath="url(#tr-bowl)">
            <rect x={-96} y={-250} width={50} height={160} fill="#FFF3B0" opacity={0.7} />
            <rect x={glint * 300 - 120} y={-260} width={26} height={180} fill="#FFFFFF" opacity={glint > 0 && glint < 1 ? 0.85 : 0} transform={`rotate(20 ${glint * 300 - 120} -170)`} />
          </g>
          <circle cx={-30} cy={-188} r={8} fill="#7A4A12" />
          <circle cx={30} cy={-188} r={8} fill="#7A4A12" />
          <path d="M -22 -166 Q 0 -146 22 -166" fill="none" stroke="#7A4A12" strokeWidth={6} strokeLinecap="round" />
          <circle cx={-52} cy={-170} r={9} fill="#FF9AA8" opacity={0.8} />
          <circle cx={52} cy={-170} r={9} fill="#FF9AA8" opacity={0.8} />
          <path d={`M 0 -234 l 6 14 l 15 1 l -11 10 l 4 15 l -14 -8 l -14 8 l 4 -15 l -11 -10 l 15 -1 Z`} fill="#FFFFFF" opacity={0.75} transform="translate(0 6) scale(0.8)" />
        </g>
      </svg>
      <Sparkle x={CX} y={TOP - 150} t={hit} color="#F6C445" size={330} />
      <Sparkle x={CX} y={TOP - 150} t={hit - 0.3} color="#FF8FB1" size={260} />
      <Confetti t={c - landAt} seed="trophy" colors={confetti} count={80} />
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
