// Falling confetti for the finale.
import React from "react";
import { random } from "remotion";
import { W } from "../stage";

/** t = beats since the confetti started. */
export const Confetti: React.FC<{ t: number; seed: string; colors: string[]; count?: number }> = ({ t, seed, colors, count = 70 }) => {
  if (t < 0) return null;
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const delay = random(`${seed}d${k}`) * 3;
        const tt = t - delay;
        if (tt < 0) return null;
        const speed = 90 + random(`${seed}s${k}`) * 110;
        const y = -40 + ((tt * speed) % 1180);
        const x = random(`${seed}x${k}`) * W + Math.sin(tt * 1.2 + k) * 50;
        const s = 14 + random(`${seed}z${k}`) * 14;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: s,
              height: s * 0.6,
              borderRadius: 3,
              rotate: `${tt * 120 + k * 37}deg`,
              background: colors[k % colors.length],
            }}
          />
        );
      })}
    </>
  );
};
