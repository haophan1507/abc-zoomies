// Crayon "notebook paper" backdrop: cream graph paper with crayon doodles (sun, stars, hearts)
// that wiggle on the beat.
import React from "react";
import { AbsoluteFill } from "remotion";

const Star: React.FC<{ c: string }> = ({ c }) => (
  <svg width="110" height="110" viewBox="-55 -55 110 110">
    <path d="M0-44 L12-14 L44-12 L19 8 L28 40 L0 22 L-28 40 L-19 8 L-44-12 L-12-14Z" fill={c} stroke={c} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);
const Heart: React.FC<{ c: string }> = ({ c }) => (
  <svg width="110" height="110" viewBox="-55 -55 110 110">
    <path d="M0 38 C-52 0 -34 -40 -14 -34 C-6 -31 0 -24 0 -20 C0 -24 6 -31 14 -34 C34 -40 52 0 0 38Z" fill={c} stroke={c} strokeWidth={6} strokeLinejoin="round" />
  </svg>
);
const Sun: React.FC = () => (
  <svg width="220" height="220" viewBox="-110 -110 220 220">
    {Array.from({ length: 10 }, (_, k) => (
      <line key={k} x1={0} y1={-62} x2={0} y2={-92} stroke="#F78F1E" strokeWidth={10} strokeLinecap="round" transform={`rotate(${k * 36})`} />
    ))}
    <circle r={48} fill="#F5C400" stroke="#F78F1E" strokeWidth={8} />
    <circle cx={-16} cy={-8} r={5} fill="#4A3A2E" />
    <circle cx={16} cy={-8} r={5} fill="#4A3A2E" />
    <path d="M-16 12 Q0 28 16 12" fill="none" stroke="#4A3A2E" strokeWidth={5} strokeLinecap="round" />
  </svg>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const w = Math.sin(t * Math.PI) * 7; // wiggle, two swings per two beats
  const bob = Math.abs(Math.sin(t * Math.PI)) * 10;
  const grid = "#BFDCEF";
  const items: { x: number; y: number; r: number; el: React.ReactNode; k: number }[] = [
    { x: 40, y: 130, r: 0, k: 1, el: <Sun /> },
    { x: 1740, y: 140, r: 12, k: -1, el: <Star c="#E8B800" /> },
    { x: 60, y: 800, r: -10, k: -1, el: <Heart c="#EA4C9A" /> },
    { x: 1740, y: 820, r: 8, k: 1, el: <Heart c="#E5322D" /> },
    { x: 1780, y: 500, r: -8, k: 1, el: <Star c="#8A4FD0" /> },
    { x: 40, y: 500, r: 10, k: -1, el: <Star c="#2C7BE5" /> },
  ];
  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        backgroundColor: "#FFFBEA",
        backgroundImage: `linear-gradient(${grid} 2px, transparent 2px), linear-gradient(90deg, ${grid} 2px, transparent 2px)`,
        backgroundSize: "60px 60px",
      }}
    >
      {/* red margin line like a notebook */}
      <div style={{ position: "absolute", left: 170, top: 0, width: 5, height: 1080, background: "#F2A0A0", opacity: 0.8 }} />
      {/* soft wash so letters and cards stay readable over the grid */}
      <div style={{ position: "absolute", left: 300, top: 120, width: 1320, height: 840, borderRadius: 120, background: `radial-gradient(ellipse at 50% 50%, #FFFBEAEE 0%, ${color}14 55%, #FFFBEA00 80%)` }} />
      {items.map((d, i) => (
        <div key={i} style={{ position: "absolute", left: d.x, top: d.y - bob * (i % 2 ? 1 : 0.5), rotate: `${d.r + w * d.k}deg` }}>
          {d.el}
        </div>
      ))}
    </AbsoluteFill>
  );
};
