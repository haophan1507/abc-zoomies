// Stars bursting outward when a character springs away.
import React from "react";
import { theme } from "../../theme";

const starD = (() => {
  const pts: string[] = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = k % 2 === 0 ? 50 : 24;
    pts.push(`${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
})();

/** t = beats since the burst. */
export const Sparkle: React.FC<{ x: number; y: number; t: number; color: string; size: number }> = ({ x, y, t, color, size }) => {
  if (t < 0 || t > 0.9) return null;
  const p = theme.ease.out(t / 0.9);
  return (
    <>
      {Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2 + 0.4;
        const d = size * (0.15 + 0.9 * p);
        const s = size * 0.34 * (k % 2 ? 0.7 : 1) * (1 - 0.6 * p);
        return (
          <svg
            key={k}
            viewBox="0 0 100 100"
            width={s}
            height={s}
            style={{ position: "absolute", left: x + Math.cos(a) * d - s / 2, top: y + Math.sin(a) * d - s / 2, rotate: `${p * 90}deg`, opacity: 1 - p * p }}
          >
            <path d={starD} fill={k % 2 ? "#FFFFFF" : color} stroke={k % 2 ? color : "#FFFFFF"} strokeWidth={6} strokeLinejoin="round" />
          </svg>
        );
      })}
    </>
  );
};
