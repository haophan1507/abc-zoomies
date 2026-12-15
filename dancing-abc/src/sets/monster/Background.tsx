// Cosy bedroom at night: a dusky purple wall with a star wallpaper, a round window with a smiling moon and
// twinkling stars, glow-in-the-dark stickers, a string of pennants that bob on the beat, a wooden floor with a round rug.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const FLOOR = 940;
const STAR = "M0 -1 L0.3 -0.35 L1 -0.3 L0.45 0.15 L0.6 0.85 L0 0.5 L-0.6 0.85 L-0.45 0.15 L-1 -0.3 L-0.3 -0.35 Z";
const PENNANTS = ["#FF8FB0", "#FFD23F", "#7CF0B5", "#7DB5FF", "#E27CFF"];

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  const twinkle = (k: number) => 0.45 + 0.55 * (0.5 + 0.5 * Math.cos((t + (k % 4) / 4) * Math.PI)); // slow, offset per star
  // wallpaper stars sit on the wall edges only, the middle stays calm
  const paper = Array.from({ length: 46 }, (_, k) => {
    const left = random(`s${k}`) < 0.5;
    const x = left ? 20 + random(`x${k}`) * 520 : 1380 + random(`x${k}`) * 520;
    return { x, y: 100 + random(`y${k}`) * 800, r: 7 + random(`r${k}`) * 6 };
  });
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#4A3580" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 140% 100% at 50% 40%, #5A43A0 0%, #4A3580 70%, #3C2B6C 100%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 820px 520px at 50% 62%, ${color}33 0%, ${color}00 100%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {paper.map((s, k) => (
          <path key={k} d={STAR} transform={`translate(${s.x} ${s.y}) scale(${s.r})`} fill="#8A72C8" opacity={0.5} />
        ))}
        {/* round window, top right */}
        <g transform="translate(1640 250)">
          <circle r={150} fill="#2A1B5E" stroke="#E9C98A" strokeWidth={16} />
          <path d="M-150 0 H150 M0 -150 V150" stroke="#E9C98A" strokeWidth={8} />
          <path d="M-14 -60 A56 56 0 1 0 38 44 A44 44 0 0 1 -14 -60 Z" fill="#FFE9A0" transform="translate(-30 10)" />
          <circle cx={-34} cy={4} r={4} fill="#6B4FA8" />
          <path d="M-44 28 Q-30 40 -18 28" fill="none" stroke="#6B4FA8" strokeWidth={4} strokeLinecap="round" />
          {[[-90, -80], [80, -90], [95, 70], [-100, 90]].map(([x, y], k) => (
            <path key={k} d={STAR} transform={`translate(${x} ${y}) scale(${9 + 3 * twinkle(k)})`} fill="#FFF1B0" opacity={twinkle(k)} />
          ))}
        </g>
        {/* glow-in-the-dark star stickers */}
        {[[200, 250, 34], [380, 520, 24], [110, 640, 28], [1790, 600, 30], [1560, 520, 22]].map(([x, y, r], k) => (
          <path key={k} d={STAR} transform={`translate(${x} ${y}) scale(${r})`} fill="#D6FF8A" opacity={0.55 + 0.3 * twinkle(k + 1)} stroke="#B5E83A" strokeWidth={0.08} />
        ))}
        {/* pennant string across the top, bobbing on the beat */}
        <path d="M0 40 Q480 120 960 70 Q1440 20 1920 90" fill="none" stroke="#E9C98A" strokeWidth={4} />
        {Array.from({ length: 16 }, (_, k) => {
          const x = 60 + k * 118;
          const y = k < 8 ? 40 + 80 * Math.sin((x / 960) * (Math.PI / 2)) * 0.85 : 70 + (x - 960) * 0.026 - 50 * Math.sin(((x - 960) / 960) * Math.PI);
          const lit = k % 5 === Math.floor(t) % 5;
          return (
            <path key={k} d="M-26 0 L26 0 L0 62 Z" transform={`translate(${x} ${y + 2}) rotate(${(k % 2 ? 1 : -1) * 4 * pulse})`} fill={PENNANTS[k % 5]} opacity={lit ? 1 : 0.75} />
          );
        })}
        {/* wooden floor and a round rug */}
        <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill="#B07A4A" />
        <rect x={0} y={FLOOR} width={W} height={10} fill="#8E5E36" />
        {[0, 1, 2].map((i) => (
          <line key={i} x1={0} y1={FLOOR + 40 + i * 40} x2={W} y2={FLOOR + 40 + i * 40} stroke="#9A6639" strokeWidth={3} />
        ))}
        <ellipse cx={960} cy={1020} rx={560} ry={60} fill="#FF8FB0" opacity={0.85} />
        <ellipse cx={960} cy={1020} rx={430} ry={42} fill="#FFD23F" opacity={0.6} />
        <ellipse cx={960} cy={1020} rx={300} ry={26} fill="#FF8FB0" opacity={0.7} />
      </svg>
    </AbsoluteFill>
  );
};
