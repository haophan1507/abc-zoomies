// 8-bit backdrop: flat pixel sky, blocky clouds that step on the beat, a blinking pixel star, brick-tile ground.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;
const P = 24; // one "pixel"
const GROUND_Y = 912; // multiple of P

/** a cloud as rows of [startCol, widthCols] in pixels */
const CLOUD: [number, number][] = [[2, 3], [1, 5], [0, 7], [0, 7]];

const Cloud: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <>
    {CLOUD.map(([c, w], r) => (
      <div key={r} style={{ position: "absolute", left: x + c * P, top: y + r * P, width: w * P, height: P, background: "#FFFFFF" }} />
    ))}
    <div style={{ position: "absolute", left: x, top: y + 3 * P, width: 7 * P, height: P / 2, background: "#CFE3FF" }} />
  </>
);

const STAR: [number, number][] = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const step = Math.floor(t); // clouds hop one pixel-block each beat
  const clouds = [
    { x: 120, y: 120, v: 1 },
    { x: 900, y: 200, v: 2 },
    { x: 1500, y: 96, v: 1 },
  ];
  const starOn = Math.floor(t * 2) % 2 === 0;
  const tiles = Array.from({ length: Math.ceil(W / 96) + 1 }, (_, i) => i);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#5C94FC" }}>
      {/* lighter sky band near the horizon */}
      <div style={{ position: "absolute", left: 0, top: 504, width: W, height: 216, background: "#7AAAFF" }} />
      <div style={{ position: "absolute", left: 0, top: 720, width: W, height: GROUND_Y - 720, background: "#9CC4FF" }} />

      {clouds.map((c, i) => {
        const span = W + 8 * P * 2;
        const x = ((((c.x + step * P * c.v) % span) + span) % span) - 8 * P;
        return <Cloud key={i} x={x} y={c.y} />;
      })}

      {/* blinking star in the current letter color */}
      <div style={{ position: "absolute", left: 1700, top: 380, opacity: starOn ? 1 : 0.25 }}>
        {STAR.map(([c, r], i) => (
          <div key={i} style={{ position: "absolute", left: c * P, top: r * P, width: P, height: P, background: color }} />
        ))}
      </div>
      <div style={{ position: "absolute", left: 150, top: 560, opacity: starOn ? 0.25 : 1 }}>
        {STAR.map(([c, r], i) => (
          <div key={i} style={{ position: "absolute", left: c * P, top: r * P, width: P, height: P, background: "#FFFFFF" }} />
        ))}
      </div>

      {/* grass strip + brick ground */}
      <div style={{ position: "absolute", left: 0, top: GROUND_Y, width: W, height: P, background: "#43B047" }} />
      <div style={{ position: "absolute", left: 0, top: GROUND_Y + P, width: W, height: P / 2, background: "#2E7D32" }} />
      <div style={{ position: "absolute", left: 0, top: GROUND_Y + P * 1.5, width: W, height: H - GROUND_Y, background: "#C8693A" }} />
      {Array.from({ length: 4 }, (_, r) =>
        tiles.map((i) => (
          <div
            key={`${r}-${i}`}
            style={{
              position: "absolute",
              left: i * 96 - (r % 2 ? 48 : 0),
              top: GROUND_Y + P * 1.5 + r * 48,
              width: 96,
              height: 48,
              boxSizing: "border-box",
              border: "4px solid #8A3F1E",
              borderTopColor: "#E0895A",
              borderLeftColor: "#E0895A",
            }}
          />
        )),
      )}
    </AbsoluteFill>
  );
};
