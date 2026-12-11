// Layer 1: sky gradient, slow sunburst, stage floor, beat pulse, floating notes.
// Kept cheap on purpose (no blur filters) so it renders fast on a laptop iGPU.
import React from "react";
import { AbsoluteFill, random } from "remotion";
import { useBeat } from "../song";
import { theme } from "../theme";
import { H, W } from "../layout";

const NOTE_COUNT = 9;

const Note: React.FC<{ i: number; beat: number }> = ({ i, beat }) => {
  const x0 = random(`nx${i}`) * W;
  const speed = 0.012 + random(`ns${i}`) * 0.01; // screen heights per beat
  const phase = random(`np${i}`);
  const p = (phase + beat * speed) % 1;
  const y = H + 80 - p * (H + 200);
  const x = x0 + Math.sin(beat * 0.9 + i) * 40;
  const rot = Math.sin(beat * 0.7 + i * 2) * 18;
  const color = theme.letterColors[i % theme.letterColors.length];
  return (
    <svg
      width={70}
      height={90}
      viewBox="0 0 70 90"
      style={{ position: "absolute", left: x, top: y, rotate: `${rot}deg`, opacity: 0.55 }}
    >
      <path d="M24 10 L62 2 L62 58" stroke={color} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 10 L24 68" stroke={color} strokeWidth={7} strokeLinecap="round" />
      <ellipse cx={14} cy={70} rx={13} ry={10} fill={color} />
      <ellipse cx={52} cy={60} rx={13} ry={10} fill={color} />
    </svg>
  );
};

export const Background: React.FC = () => {
  const beat = useBeat();
  const f = beat - Math.floor(beat);
  const pulse = beat >= 0 ? Math.exp(-f * 5) : 0;
  return (
    <AbsoluteFill
      style={{ background: `linear-gradient(180deg, ${theme.colors.skyTop} 0%, ${theme.colors.skyBottom} 100%)` }}
    >
      <AbsoluteFill
        style={{
          background:
            "repeating-conic-gradient(from 0deg at 50% 62%, rgba(255,255,255,0.13) 0deg 10deg, rgba(255,255,255,0) 10deg 20deg)",
          rotate: `${beat * 1.5}deg`,
          scale: 1.9,
        }}
      />
      <AbsoluteFill
        style={{
          background: "radial-gradient(circle at 50% 60%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 55%)",
          opacity: 0.18 + 0.22 * pulse,
        }}
      />
      {Array.from({ length: NOTE_COUNT }, (_, i) => (
        <Note key={i} i={i} beat={beat} />
      ))}
      {/* stage floor */}
      <div
        style={{
          position: "absolute",
          left: -200,
          width: W + 400,
          top: 900,
          height: 600,
          borderRadius: "50%",
          background: `radial-gradient(ellipse at 50% 20%, ${theme.colors.stage} 0%, ${theme.colors.stageEdge} 70%)`,
          boxShadow: `0 -6px 0 ${theme.colors.white}`,
        }}
      />
      {/* soft vignette */}
      <AbsoluteFill
        style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 60%, rgba(43,35,80,0.28) 100%)" }}
      />
    </AbsoluteFill>
  );
};
