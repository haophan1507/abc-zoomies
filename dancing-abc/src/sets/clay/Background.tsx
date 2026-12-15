// Craft table seen front-on: a pale mint cutting mat with a faint grid, clay balls, a rolled snake and
// cookie-cutter shapes near the edges. One clay ball hops on the beat; a faint pool of the letter color sits behind the stage.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;
const FLOOR = 945;

const BALLS = [
  { x: 150, y: 905, r: 52, c: "#F28C28" },
  { x: 290, y: 925, r: 34, c: "#E8B21A" },
  { x: 1780, y: 910, r: 48, c: "#8A5CCB" },
  { x: 1650, y: 930, r: 30, c: "#2E9BD6" },
];
const CUTTERS: { d: string; x: number; y: number; c: string }[] = [
  { d: "M0 -34 L10 -11 L35 -11 L15 5 L22 30 L0 16 L-22 30 L-15 5 L-35 -11 L-10 -11 Z", x: 130, y: 210, c: "#E8B21A" },
  { d: "M0 30 C-40 4 -36 -28 -14 -28 C-6 -28 0 -20 0 -16 C0 -20 6 -28 14 -28 C36 -28 40 4 0 30 Z", x: 1790, y: 250, c: "#E56B8F" },
  { d: "M0 -30 A30 30 0 1 1 -0.1 -30 Z", x: 1700, y: 560, c: "#3FB59A" },
  { d: "M0 -34 L10 -11 L35 -11 L15 5 L22 30 L0 16 L-22 30 L-15 5 L-35 -11 L-10 -11 Z", x: 200, y: 600, c: "#4C74D9" },
];

const Ball: React.FC<{ x: number; y: number; r: number; c: string }> = ({ x, y, r, c }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx={0} cy={r * 0.95} rx={r * 1.05} ry={r * 0.22} fill="#6B4A3A" opacity={0.18} />
    <circle r={r} fill={c} />
    <circle r={r} fill="none" stroke="#000" strokeOpacity={0.12} strokeWidth={3} />
    <ellipse cx={-r * 0.35} cy={-r * 0.4} rx={r * 0.28} ry={r * 0.16} fill="#FFF" opacity={0.35} transform={`rotate(-30 ${-r * 0.35} ${-r * 0.4})`} />
  </g>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  const hop = Math.abs(Math.sin(t * Math.PI)) * 46; // one hop per beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#E4F4EA" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 820px 520px at 50% 62%, ${color}26 0%, ${color}00 100%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {/* cutting-mat grid */}
        {Array.from({ length: 19 }, (_, k) => (
          <line key={`v${k}`} x1={(k + 1) * 100} y1={0} x2={(k + 1) * 100} y2={FLOOR} stroke="#B9DCC8" strokeOpacity={0.45} strokeWidth={2} />
        ))}
        {Array.from({ length: 9 }, (_, k) => (
          <line key={`h${k}`} x1={0} y1={(k + 1) * 100} x2={W} y2={(k + 1) * 100} stroke="#B9DCC8" strokeOpacity={0.45} strokeWidth={2} />
        ))}
        {/* cookie cutters pressed into the mat */}
        {CUTTERS.map((o, k) => (
          <g key={k} transform={`translate(${o.x} ${o.y})`} opacity={0.85}>
            <path d={o.d} fill={o.c} fillOpacity={0.35} stroke={o.c} strokeWidth={6} strokeLinejoin="round" />
          </g>
        ))}
        {/* table edge in front */}
        <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill="#CBE6D6" />
        <rect x={0} y={FLOOR} width={W} height={10} fill="#A9D2BC" />
        {/* rolled snake lying on the table, left */}
        <path d="M380 985 C440 940 500 1030 560 985 C620 940 680 1030 740 985" fill="none" stroke="#17A398" strokeWidth={34} strokeLinecap="round" opacity={0.9} />
        <path d="M380 975 C440 930 500 1020 560 975 C620 930 680 1020 740 975" fill="none" stroke="#FFF" strokeOpacity={0.25} strokeWidth={8} strokeLinecap="round" />
        {BALLS.map((b, k) => (
          <Ball key={k} {...b} r={b.r * (1 + 0.03 * pulse * (k % 2))} />
        ))}
        {/* the hopping ball, right of centre on the table */}
        <Ball x={1480} y={975 - hop} r={36} c="#E5484D" />
      </svg>
    </AbsoluteFill>
  );
};
