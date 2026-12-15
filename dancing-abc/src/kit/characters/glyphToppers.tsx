// What stands on top of a code-drawn letter (GlyphStyle.topper): a robot's antenna, a monster's horns.
// Drawn behind the body, with its base sunk into the letter, so it grows out of the ink whatever the font.
import React from "react";
import type { GlyphStyle } from "../types";
import { GLYPH_TOP } from "./glyphBodies";

/** Where the top of each capital has ink, as fractions of the half width (-1 left edge, 1 right edge). */
const TOPS: Record<string, number[]> = {
  A: [0], B: [-0.5, 0.15], C: [-0.25, 0.35], D: [-0.5, 0.2], E: [-0.6, 0.45], F: [-0.6, 0.45], G: [-0.25, 0.35],
  H: [-0.72, 0.72], I: [0], J: [0.5], K: [-0.7, 0.62], L: [-0.7], M: [-0.78, 0.78], N: [-0.75, 0.75], O: [-0.36, 0.36],
  P: [-0.5, 0.15], Q: [-0.36, 0.36], R: [-0.5, 0.15], S: [-0.22, 0.3], T: [-0.55, 0.55], U: [-0.74, 0.74],
  V: [-0.72, 0.72], W: [-0.82, 0.82], X: [-0.65, 0.65], Y: [-0.7, 0.7], Z: [-0.5, 0.5],
};
/** how far below the cap line a topper starts: round tops are lower away from their middle */
const SINK = 9;

export const Topper: React.FC<{ upper: string; topper: NonNullable<GlyphStyle["topper"]>; hw: number; outline: string }> = ({ upper, topper, hw, outline }) => {
  const tops = (TOPS[upper] ?? [0]).map((f) => f * hw);
  const base = GLYPH_TOP + SINK;
  if (topper.kind === "antenna") {
    // one antenna, on the top nearest the middle
    const x = tops.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
    const tipY = GLYPH_TOP - 12;
    return (
      <g>
        <path d={`M${x} ${base} L${x} ${tipY}`} stroke={topper.color} strokeWidth={2.6} strokeLinecap="round" />
        <circle cx={x} cy={tipY} r={4.2} fill={topper.tip} stroke={outline} strokeWidth={1} />
        <circle cx={x - 1.3} cy={tipY - 1.4} r={1.2} fill="#FFFFFF" opacity={0.8} />
      </g>
    );
  }
  // a horn on each top; a lone horn stands straight, a pair leans apart
  return (
    <g>
      {tops.map((x, i) => {
        const lean = tops.length === 1 ? 0 : i === 0 ? -1 : 1;
        const tx = x + lean * 4;
        const ty = GLYPH_TOP - 11;
        return (
          <g key={i}>
            <path d={`M${x - 4.6} ${base} Q${x - 3.4 + lean * 2} ${GLYPH_TOP - 3} ${tx} ${ty} Q${x + 3.4 + lean * 2} ${GLYPH_TOP - 3} ${x + 4.6} ${base} Z`} fill={topper.color} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" />
            <path d={`M${tx - 1.6 - lean * 0.6} ${ty + 5} Q${tx} ${ty + 3.6} ${tx + 1.6 - lean * 0.6} ${ty + 5}`} fill="none" stroke={topper.tip} strokeWidth={1.2} strokeLinecap="round" />
          </g>
        );
      })}
    </g>
  );
};
