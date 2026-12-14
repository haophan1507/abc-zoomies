// A short text that pops up as a line starts ("One more time!"), holds a few beats and goes.
import React from "react";
import { clamp01, popIn, smooth } from "../motion";
import { useSet } from "../SetContext";
import { outlineText, W } from "../stage";

/** beats before its moment that a card pops in (the drum fill before a chorus) */
export const CARD_LEAD = 0.6;
/** beats after its moment that it starts to leave */
export const CARD_HOLD = 3.5;
const LEAD = CARD_LEAD;
const HOLD = CARD_HOLD;


/** t = beats since the line started */
export const Card: React.FC<{ text: string; t: number }> = ({ text, t }) => {
  const { set } = useSet();
  if (t < -LEAD || t > HOLD + 0.5) return null;
  const pop = popIn(t + LEAD, 0.4);
  const out = 1 - smooth((t - HOLD) / 0.5);
  const size = Math.min(124, Math.floor(1500 / (text.length * 0.58)));
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: 190, textAlign: "center", whiteSpace: "nowrap" }}>
      <span
        style={{
          display: "inline-block",
          fontSize: size,
          ...outlineText(set.font.family, set.palette.ink, set.palette.goodbye, size * 0.12),
          scale: pop * (0.8 + 0.2 * out),
          opacity: clamp01(pop * 2) * out,
          rotate: `${-3 + Math.sin(t * Math.PI) * 1.5}deg`,
        }}
      >
        {text}
      </span>
    </div>
  );
};
