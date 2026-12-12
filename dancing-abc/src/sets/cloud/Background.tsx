// Pale sky: a soft vertical gradient, a sun whose rays turn on the beat, puffy clouds drifting
// slowly across at three depths, and a bank of cloud along the floor for the letters to stand on.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const FLOOR = 930;

const Puff: React.FC<{ x: number; y: number; s: number; o: number }> = ({ x, y, s, o }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    <ellipse cx={0} cy={18} rx={120} ry={34} fill="#FFFFFF" />
    <circle cx={-55} cy={0} r={42} fill="#FFFFFF" />
    <circle cx={0} cy={-22} r={58} fill="#FFFFFF" />
    <circle cx={58} cy={2} r={44} fill="#FFFFFF" />
  </g>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "linear-gradient(180deg, #8ED1FF 0%, #C9EBFF 55%, #EAF7FF 100%)" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 900px 520px at 50% 64%, ${color}26 0%, ${color}00 100%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {/* sun with turning rays, top right */}
        <g transform={`translate(1660 170) rotate(${t * 7.5})`}>
          {Array.from({ length: 12 }, (_, k) => (
            <rect key={k} x={-7} y={-150 - 10 * pulse} width={14} height={46} rx={7} fill="#FFD95A" opacity={0.85} transform={`rotate(${k * 30})`} />
          ))}
        </g>
        <circle cx={1660} cy={170} r={84} fill="#FFE27A" />
        <circle cx={1660} cy={170} r={84} fill="none" stroke="#FFF3B8" strokeWidth={10} opacity={0.8} />
        {/* drifting clouds: far (small, faint, slow) to near */}
        {Array.from({ length: 9 }, (_, k) => {
          const depth = k % 3; // 0 far, 2 near
          const speed = 6 + depth * 5;
          const span = W + 600;
          const x = ((((random(`cx${k}`) * span + t * speed) % span) + span) % span) - 300;
          const y = 120 + depth * 120 + random(`cy${k}`) * 160;
          return <Puff key={k} x={x} y={y} s={0.5 + depth * 0.28} o={0.55 + depth * 0.15} />;
        })}
        {/* cloud bank floor */}
        {Array.from({ length: 14 }, (_, k) => (
          <circle key={`f${k}`} cx={k * 150 - 20} cy={FLOOR + 70 + (k % 2) * 18} r={110 + (k % 3) * 14} fill="#FFFFFF" />
        ))}
        <rect x={0} y={FLOOR + 80} width={W} height={H - FLOOR} fill="#FFFFFF" />
      </svg>
    </AbsoluteFill>
  );
};
