// Sunny meadow: sky, a big soft rainbow arc, a pulsing sun, drifting clouds, green hills with flowers that bob on the beat.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;
const BANDS = ["#FF5A5A", "#FF9F3D", "#FFD43D", "#5CD65C", "#46A8F0", "#9B6CF0"];
const FLOWER_COLORS = ["#FF6FA5", "#FFFFFF", "#FFD43D", "#FF9F3D", "#C79BFF"];

const Cloud: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#FFFFFF" opacity={0.95}>
    <ellipse cx={0} cy={0} rx={90} ry={34} />
    <circle cx={-30} cy={-24} r={34} />
    <circle cx={26} cy={-34} r={44} />
  </g>
);

const Flower: React.FC<{ x: number; y: number; c: string; bob: number }> = ({ x, y, c, bob }) => (
  <g transform={`translate(${x} ${y + bob})`}>
    <rect x={-3} y={0} width={6} height={44} rx={3} fill="#2E9E4F" />
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cx={0} cy={-16} rx={9} ry={14} fill={c} transform={`rotate(${a})`} />
    ))}
    <circle r={8} fill="#FFB300" />
  </g>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat }) => {
  const t = Math.max(0, beat);
  const pulse = 1 + 0.06 * Math.pow(Math.cos(Math.PI * (t % 1)), 2);
  const flowers = [
    [140, 930], [330, 990], [560, 950], [820, 1005], [1090, 960], [1340, 1000], [1580, 945], [1790, 995], [60, 1020], [1700, 900],
  ];
  const cx = 960;
  const cy = 800;
  const r0 = 640;
  const bw = 46;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "linear-gradient(#8FD3FF 0%, #CDEBFF 70%)" }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        {/* big soft rainbow arc */}
        {BANDS.map((c, i) => (
          <path key={c} d={`M ${cx - (r0 - i * bw)} ${cy} A ${r0 - i * bw} ${r0 - i * bw} 0 0 1 ${cx + (r0 - i * bw)} ${cy}`} fill="none" stroke={c} strokeWidth={bw + 1} opacity={0.55} />
        ))}
        {/* sun */}
        <g transform={`translate(1700 170) scale(${pulse})`}>
          <circle r={96} fill="#FFE98A" opacity={0.55} />
          <circle r={64} fill="#FFD43D" />
        </g>
        <Cloud x={((t * 6) % 2400) - 240} y={150} s={1.1} />
        <Cloud x={(((t * 4 + 900) % 2400)) - 240} y={260} s={0.8} />
        <Cloud x={(((t * 5 + 1700) % 2400)) - 240} y={110} s={0.9} />
        {/* meadow */}
        <ellipse cx={400} cy={1080} rx={900} ry={300} fill="#6CCB6F" />
        <ellipse cx={1500} cy={1090} rx={950} ry={290} fill="#5CC063" />
        <rect x={0} y={900} width={W} height={180} fill="#58BB5F" />
        {flowers.map(([x, y], i) => (
          <Flower key={i} x={x} y={y} c={FLOWER_COLORS[i % FLOWER_COLORS.length]} bob={Math.sin((t + i * 0.37) * Math.PI) * 5} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
