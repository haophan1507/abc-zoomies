// Puffy playroom: warm cream-to-peach wall with soft polka dots, a pale floor, and a few blurry balls that hop on the beat.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const BALLS = ["#FFB3C7", "#FFD98A", "#B5E8C3", "#BFD9FF", "#DCC4FF"];

export const Background: React.FC<{ beat: number; color: string }> = ({ beat }) => {
  const t = Math.max(0, beat);
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #FFF6E6 0%, #FFE9D6 55%, #FFD9C7 100%)", overflow: "hidden" }}>
      {Array.from({ length: 60 }, (_, i) => {
        const col = i % 12;
        const row = Math.floor(i / 12);
        return <div key={i} style={{ position: "absolute", left: 80 + col * 160 + (row % 2) * 80 - 11, top: 70 + row * 150 - 11, width: 22, height: 22, borderRadius: 11, background: "#FFFFFF", opacity: 0.55 }} />;
      })}
      {BALLS.map((c, i) => {
        const x = 140 + random(`puffy-x${i}`) * (W - 280);
        const size = 90 + random(`puffy-s${i}`) * 90;
        const phase = random(`puffy-p${i}`);
        const u = (t * 0.5 + phase) % 1;
        const hop = 4 * u * (1 - u) * (120 + 80 * random(`puffy-h${i}`));
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - size / 2,
              top: 760 - size - hop,
              width: size,
              height: size,
              borderRadius: "50%",
              background: `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${c} 45%, ${c} 100%)`,
              opacity: 0.5,
              filter: "blur(3px)",
            }}
          />
        );
      })}
      <div style={{ position: "absolute", left: 0, top: 760, width: W, height: H - 760, background: "linear-gradient(180deg, #FFF1DF 0%, #FFE2CC 100%)" }} />
      <div style={{ position: "absolute", left: 0, top: 756, width: W, height: 8, background: "#FFFFFF", opacity: 0.7 }} />
    </AbsoluteFill>
  );
};
