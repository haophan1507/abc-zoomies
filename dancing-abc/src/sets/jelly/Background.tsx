// Jelly "candy plate" backdrop: soft pastel table, a big round plate with a shimmer sweep,
// and a few sprinkles that hop on the beat.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const SPRINKLES = ["#FF7FA8", "#FFC94D", "#6FD3C2", "#8FB5FF", "#C79BFF"];

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const hop = Math.abs(Math.sin(t * Math.PI)); // one hop per beat
  const shimmer = (((t * 0.15) % 1) + 1) % 1;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "linear-gradient(180deg, #FFE9F1 0%, #FFD6E6 100%)" }}>
      {/* big pastel plate */}
      <div style={{ position: "absolute", left: 160, top: 120, width: 1600, height: 1000, borderRadius: 800, background: "#FFF8FB", boxShadow: "0 12px 0 #F7C3D8" }} />
      <div style={{ position: "absolute", left: 260, top: 200, width: 1400, height: 840, borderRadius: 700, background: `radial-gradient(ellipse at 50% 55%, ${color}22 0%, #FFFFFF00 70%)`, border: "6px solid #FFE0EC" }} />
      {/* shimmer sweep on the plate rim */}
      <div style={{ position: "absolute", left: 160 + shimmer * 1300, top: 150, width: 120, height: 40, borderRadius: 20, rotate: "-12deg", background: "rgba(255,255,255,0.9)", opacity: 0.8 }} />
      {/* sprinkles */}
      {Array.from({ length: 22 }, (_, k) => {
        const side = k % 2 === 0;
        const x = side ? 20 + random(`x${k}`) * 200 : W - 220 + random(`x${k}`) * 200;
        const y = 80 + random(`y${k}`) * (H - 200);
        const up = hop * (14 + random(`h${k}`) * 16) * (k % 3 === 0 ? 1 : 0.6);
        return (
          <div key={k} style={{ position: "absolute", left: x, top: y - up, width: 44, height: 14, borderRadius: 7, rotate: `${random(`r${k}`) * 180}deg`, background: SPRINKLES[k % SPRINKLES.length] }} />
        );
      })}
    </AbsoluteFill>
  );
};
