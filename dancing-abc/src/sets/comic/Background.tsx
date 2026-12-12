// Comic panel: warm yellow-orange with speed rays turning slowly from the center, a halftone dot screen,
// and a jagged "POW" burst behind the stage in the current letter color that flashes on the beat.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;
const CX = W / 2;
const CY = 560;

const burst = (r: number, points: number) =>
  Array.from({ length: points * 2 }, (_, k) => {
    const a = (k / (points * 2)) * Math.PI * 2;
    const rr = k % 2 === 0 ? r : r * 0.68;
    return `${CX + Math.cos(a) * rr * 1.25},${CY + Math.sin(a) * rr}`;
  }).join(" ");

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#FFC83D" }}>
      {/* speed rays */}
      <AbsoluteFill
        style={{
          background: `repeating-conic-gradient(from ${t * 3}deg at 50% 52%, #FFB627 0deg 7deg, #FFD34F 7deg 15deg)`,
        }}
      />
      {/* halftone screen, denser toward the edges */}
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(circle, rgba(230,90,20,0.32) 3.2px, transparent 3.6px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 70% 70% at 50% 52%, transparent 35%, black 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 70% at 50% 52%, transparent 35%, black 100%)",
        }}
      />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <g transform={`translate(${CX} ${CY}) scale(${0.94 + 0.08 * pulse}) translate(${-CX} ${-CY})`}>
          <polygon points={burst(430, 14)} fill="#FFFFFF" stroke="#141414" strokeWidth={8} strokeLinejoin="round" />
          <polygon points={burst(360, 14)} fill={color} opacity={0.28} />
        </g>
      </svg>
      {/* panel border */}
      <AbsoluteFill style={{ border: "14px solid #141414", boxShadow: "inset 0 0 0 8px #FFFFFF" }} />
    </AbsoluteFill>
  );
};
