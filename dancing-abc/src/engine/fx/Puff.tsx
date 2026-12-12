// Little dust puffs at the feet on landing.
import React from "react";
import { theme } from "../../theme";

/** t = beats since touchdown. */
export const Puff: React.FC<{ x: number; y: number; t: number; spread: number }> = ({ x, y, t, spread }) => {
  if (t < 0 || t > 0.7) return null;
  const p = theme.ease.out(t / 0.7);
  return (
    <>
      {[-1, 1].map((side) =>
        [0, 1].map((k) => {
          const r = (18 + k * 10) * (0.6 + p * 0.8) * (spread / 300);
          const cx = x + side * (spread * 0.35 + p * spread * (0.4 + k * 0.25));
          const cy = y - r * 0.6 - k * 8 - p * 10;
          return (
            <div
              key={`${side}${k}`}
              style={{ position: "absolute", left: cx - r, top: cy - r, width: r * 2, height: r * 2, borderRadius: "50%", background: "#FFFFFF", opacity: 0.9 * (1 - p) }}
            />
          );
        }),
      )}
    </>
  );
};
