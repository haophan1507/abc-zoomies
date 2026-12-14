// The picture of a sung word (kit/wordArt) on a round card that pops in and leaves with the word card.
import React from "react";
import { clamp01 } from "../motion";
import { useSet } from "../SetContext";
import { rgba } from "../stage";
import { lighten } from "../theme";
import { WordArt } from "../WordArt.tsx";

/** x, y = centre, d = diameter; pop / out / float as the word card's (pop-in 0→1, fade-out 1→0, bob in px) */
export const WordBubble: React.FC<{ word: string; color: string; x: number; y: number; d: number; pop: number; out: number; float: number }> = ({
  word,
  color,
  x,
  y,
  d,
  pop,
  out,
  float,
}) => {
  const { ink } = useSet().set.palette;
  return (
    <div
      style={{
        position: "absolute",
        left: x - d / 2,
        top: y - d / 2,
        width: d,
        height: d,
        boxSizing: "border-box",
        borderRadius: "50%",
        background: "rgba(255,255,255,0.94)",
        border: `6px solid ${lighten(color, 0.55)}`,
        boxShadow: `0 12px 0 ${rgba(ink, 0.1)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        scale: pop * (0.85 + 0.15 * out),
        opacity: clamp01(pop * 2) * out,
        translate: `0 ${float}px`,
      }}
    >
      <WordArt word={word} size={Math.round(d * 0.82)} />
    </div>
  );
};
