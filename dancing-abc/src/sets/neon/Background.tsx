// Neon "arcade night" backdrop: deep indigo, a faint glowing grid in perspective-free tiles that drifts,
// a soft pool of the current letter color, and light streaks that sweep across on the beat.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const BASE = "#0B0820";
const GRID = 90;

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: BASE }}>
      {/* glow pool of the current color */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 900px 600px at 50% 62%, ${color}38 0%, ${color}00 100%)` }} />

      {/* dim neon grid, drifting slowly */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(120,110,255,0.13) 2px, transparent 2px), linear-gradient(90deg, rgba(120,110,255,0.13) 2px, transparent 2px)",
          backgroundSize: `${GRID}px ${GRID}px`,
          backgroundPosition: `${(t * 6) % GRID}px ${(t * 4) % GRID}px`,
        }}
      />

      {/* light streaks sweeping diagonally, one new pass every 4 beats */}
      {Array.from({ length: 6 }, (_, k) => {
        const period = 24 + k * 6;
        const p = (((t + random(`n${k}`) * period) % period) + period) % period / period;
        const x = -300 + p * (W + 600);
        const y = 80 + random(`y${k}`) * (H - 400);
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 260,
              height: 6,
              borderRadius: 3,
              rotate: "-18deg",
              background: `linear-gradient(90deg, rgba(255,255,255,0), ${color}, rgba(255,255,255,0))`,
              opacity: 0.35 + 0.25 * pulse,
              boxShadow: `0 0 18px ${color}`,
            }}
          />
        );
      })}

      {/* twinkling dots */}
      {Array.from({ length: 30 }, (_, k) => {
        const tw = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.9 + k * 1.7));
        return (
          <div
            key={`d${k}`}
            style={{
              position: "absolute",
              left: random(`dx${k}`) * W,
              top: random(`dy${k}`) * H,
              width: 6,
              height: 6,
              borderRadius: 3,
              background: "#FFFFFF",
              opacity: tw,
              boxShadow: `0 0 10px ${color}`,
            }}
          />
        );
      })}

      {/* glowing floor line */}
      <div style={{ position: "absolute", left: 0, top: 930, width: W, height: 4, background: color, opacity: 0.55, boxShadow: `0 0 30px 6px ${color}` }} />
      <div style={{ position: "absolute", left: 0, top: 934, width: W, height: H - 934, background: "linear-gradient(180deg, rgba(120,110,255,0.14), rgba(11,8,32,0))" }} />
    </AbsoluteFill>
  );
};
