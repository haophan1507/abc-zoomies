// School chalkboard: dark green slate with eraser smudges, chalk doodles (stars, a sun, a cloud, hearts)
// that twinkle on the beat, a faint glow of the current letter color, a wooden frame and a chalk ledge.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const FRAME = 26;
const LEDGE = 960;

const DOODLES: { d: string; x: number; y: number; c: string }[] = [
  { d: "M0 -26 L7 -8 L26 -8 L11 4 L16 24 L0 12 L-16 24 L-11 4 L-26 -8 L-7 -8 Z", x: 140, y: 150, c: "#FFE066" },
  { d: "M0 -26 L7 -8 L26 -8 L11 4 L16 24 L0 12 L-16 24 L-11 4 L-26 -8 L-7 -8 Z", x: 1790, y: 420, c: "#F4F1E8" },
  { d: "M0 22 C-26 4 -26 -18 -10 -20 C-3 -21 0 -15 0 -12 C0 -15 3 -21 10 -20 C26 -18 26 4 0 22 Z", x: 230, y: 640, c: "#FF7EC7" },
  { d: "M0 22 C-26 4 -26 -18 -10 -20 C-3 -21 0 -15 0 -12 C0 -15 3 -21 10 -20 C26 -18 26 4 0 22 Z", x: 1700, y: 760, c: "#FF9AA2" },
  { d: "M-60 10 Q-62 -14 -38 -14 Q-30 -40 -4 -34 Q14 -50 34 -30 Q62 -30 58 -4 Q70 14 48 18 L-48 18 Q-62 18 -60 10 Z", x: 330, y: 330, c: "#F4F1E8" },
];

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#5B3A1E" }}>
      {/* slate */}
      <div
        style={{
          position: "absolute",
          left: FRAME,
          top: FRAME,
          width: W - 2 * FRAME,
          height: H - 2 * FRAME,
          background: "radial-gradient(ellipse 120% 90% at 50% 40%, #35553F 0%, #263D2E 70%, #1E3226 100%)",
          boxShadow: "inset 0 0 40px rgba(0,0,0,0.45)",
        }}
      />
      {/* eraser smudges */}
      {Array.from({ length: 7 }, (_, k) => (
        <div
          key={k}
          style={{
            position: "absolute",
            left: 120 + random(`ex${k}`) * (W - 600),
            top: 90 + random(`ey${k}`) * (H - 400),
            width: 360 + random(`ew${k}`) * 260,
            height: 110 + random(`eh${k}`) * 70,
            borderRadius: "50%",
            rotate: `${(random(`er${k}`) - 0.5) * 30}deg`,
            background: "radial-gradient(ellipse, rgba(240,240,230,0.07), rgba(240,240,230,0))",
          }}
        />
      ))}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 820px 520px at 50% 62%, ${color}22 0%, ${color}00 100%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <filter id="chalkline" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency={1.2} numOctaves={2} seed={3} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2 1.8" result="g" />
          <feComposite in="SourceGraphic" in2="g" operator="in" />
        </filter>
        {/* sun with rays, top right, rays breathing on the beat */}
        <g filter="url(#chalkline)" transform="translate(1660 170)" opacity={0.7}>
          <circle r={56} fill="none" stroke="#FFE066" strokeWidth={7} />
          {Array.from({ length: 10 }, (_, k) => (
            <line key={k} x1={0} y1={-78} x2={0} y2={-100 - 10 * pulse} stroke="#FFE066" strokeWidth={7} strokeLinecap="round" transform={`rotate(${k * 36})`} />
          ))}
        </g>
        {DOODLES.map((o, k) => (
          <g key={k} filter="url(#chalkline)" transform={`translate(${o.x} ${o.y}) scale(${1 + 0.08 * pulse * (k % 2)})`} opacity={0.45 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 + k * 1.9))}>
            <path d={o.d} fill="none" stroke={o.c} strokeWidth={6} strokeLinejoin="round" />
          </g>
        ))}
        {/* chalk ledge with a few sticks */}
        <rect x={FRAME} y={LEDGE} width={W - 2 * FRAME} height={H - LEDGE - FRAME} fill="#6B4423" />
        <rect x={FRAME} y={LEDGE} width={W - 2 * FRAME} height={8} fill="#83552C" />
        {["#F4F1E8", "#FFE066", "#FF7EC7", "#5EC8FF"].map((c, k) => (
          <rect key={c} x={1380 + k * 90} y={LEDGE - 12} width={64} height={14} rx={6} fill={c} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
