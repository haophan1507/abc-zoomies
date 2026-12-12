// Balloon sky: bright blue gradient, soft drifting clouds, a few small balloons floating in the distance that bob on the beat.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const PALE = ["#FF8FA3", "#FFD166", "#9BE564", "#C79BFF", "#FFB27A"];

const Cloud: React.FC<{ x: number; y: number; s: number; o: number }> = ({ x, y, s, o }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 260 * s, height: 90 * s, opacity: o }}>
    <div style={{ position: "absolute", left: 0, top: 30 * s, width: 260 * s, height: 60 * s, borderRadius: 60 * s, background: "#FFFFFF" }} />
    <div style={{ position: "absolute", left: 50 * s, top: 0, width: 100 * s, height: 100 * s, borderRadius: 50 * s, background: "#FFFFFF" }} />
    <div style={{ position: "absolute", left: 120 * s, top: 14 * s, width: 80 * s, height: 80 * s, borderRadius: 40 * s, background: "#FFFFFF" }} />
  </div>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "linear-gradient(180deg, #2E8CF0 0%, #6FBBFF 60%, #BFE3FF 100%)" }}>
      {/* clouds drifting right, wrapping */}
      {Array.from({ length: 6 }, (_, k) => {
        const span = W + 600;
        const x = ((random(`cx${k}`) * span + t * (5 + k * 1.5)) % span) - 400;
        const y = 60 + random(`cy${k}`) * 760;
        return <Cloud key={k} x={x} y={y} s={0.8 + random(`cs${k}`) * 0.9} o={0.55 + random(`co${k}`) * 0.3} />;
      })}

      {/* distant little balloons rising slowly and bobbing */}
      {Array.from({ length: 6 }, (_, k) => {
        const period = 160 + k * 20;
        const p = (((t + random(`b${k}`) * period) % period) + period) % period / period;
        const x = 120 + ((k * 337 + random(`bx${k}`) * 200) % (W - 240));
        const y = H + 60 - p * (H + 200) + 6 * Math.sin(t * Math.PI + k) * (0.5 + pulse * 0.5);
        const c = PALE[k % PALE.length];
        return (
          <div key={`b${k}`} style={{ position: "absolute", left: x, top: y, width: 54, height: 66, opacity: 0.75 }}>
            <div style={{ width: 54, height: 66, borderRadius: "50% 50% 48% 48%", background: c }} />
            <div style={{ position: "absolute", left: 13, top: 12, width: 12, height: 16, borderRadius: 8, background: "rgba(255,255,255,0.6)" }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
