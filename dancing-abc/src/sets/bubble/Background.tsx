// Bubble bathtime backdrop: warm tiled wall, tub rim with foam, a rubber duck, and soap bubbles
// that rise and pop on the beat.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const TILE = 120;
const FOAM = [
  [80, 0, 130], [240, 20, 100], [400, -10, 140], [600, 15, 110], [1340, 10, 120], [1520, -5, 140], [1700, 20, 110], [1840, 0, 120],
];

const Duck: React.FC<{ x: number; y: number; bob: number }> = ({ x, y, bob }) => (
  <svg style={{ position: "absolute", left: x, top: y - bob, overflow: "visible" }} width={200} height={170} viewBox="0 0 200 170">
    <ellipse cx={95} cy={120} rx={85} ry={46} fill="#FFD23F" />
    <path d="M150 105 Q185 80 178 118 Q165 135 140 130 Z" fill="#FFC21F" />
    <circle cx={70} cy={60} r={42} fill="#FFD23F" />
    <path d="M100 58 Q142 52 140 72 Q125 84 100 76 Z" fill="#FF8A2B" />
    <circle cx={64} cy={50} r={6} fill="#3A2A5A" />
    <circle cx={50} cy={68} r={8} fill="#FF9BB5" opacity={0.7} />
  </svg>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat }) => {
  const t = Math.max(0, beat);
  const bob = Math.abs(Math.sin(t * Math.PI)) * 10;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#FFEBD6" }}>
      {/* soft tile grid */}
      <div
        style={{
          position: "absolute", inset: 0,
          backgroundImage: "linear-gradient(#FFD9B8 5px, transparent 5px), linear-gradient(90deg, #FFD9B8 5px, transparent 5px)",
          backgroundSize: `${TILE}px ${TILE}px`,
        }}
      />
      {/* tub rim + water at the bottom */}
      <div style={{ position: "absolute", left: 0, top: H - 150, width: W, height: 150, background: "#B8E6DA" }} />
      <div style={{ position: "absolute", left: -20, top: H - 190, width: W + 40, height: 70, borderRadius: 35, background: "#FFFFFF", boxShadow: "0 8px 0 #E8D2C0" }} />
      {/* foam clumps on the rim, corners only */}
      {FOAM.map(([x, dy, r], k) => (
        <div key={k} style={{ position: "absolute", left: x, top: H - 230 + dy, width: r, height: r, borderRadius: r, background: "#FFFFFF", boxShadow: "inset -6px -8px 0 #F0E4F8" }} />
      ))}
      <Duck x={W - 330} y={H - 300} bob={bob} />
      {/* rising soap bubbles that pop on the beat */}
      {Array.from({ length: 16 }, (_, k) => {
        const side = k % 2 === 0;
        const x = side ? 30 + random(`x${k}`) * 260 : W - 290 + random(`x${k}`) * 260;
        const size = 40 + random(`s${k}`) * 60;
        const period = 8 + (k % 4) * 2; // beats to rise
        const phase = (((t / period + random(`p${k}`)) % 1) + 1) % 1;
        const y = H - 200 - phase * (H - 160);
        const popping = phase > 0.94;
        const scale = popping ? 1.4 : 1;
        return (
          <div
            key={k}
            style={{
              position: "absolute", left: x + Math.sin(phase * 10 + k) * 14, top: y, width: size, height: size, borderRadius: size,
              scale: String(scale), opacity: popping ? 0.25 : 0.85,
              background: "radial-gradient(circle at 32% 28%, #FFFFFF 0%, rgba(255,255,255,0.15) 28%, rgba(255,160,220,0.25) 70%, rgba(120,220,255,0.55) 100%)",
              border: "3px solid rgba(255,255,255,0.9)",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
