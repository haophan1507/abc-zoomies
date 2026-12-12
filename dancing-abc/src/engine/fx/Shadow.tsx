// Soft oval shadow under a character; shrinks and fades as the character lifts off the floor.
import React from "react";
import { rgba } from "../stage";

export const Shadow: React.FC<{ x: number; y: number; w: number; lift: number; ink: string }> = ({ x, y, w, lift, ink }) => {
  const k = 1 / (1 + lift / 250);
  return (
    <div
      style={{
        position: "absolute",
        left: x - (w * k) / 2,
        top: y - 12 * k,
        width: w * k,
        height: 24 * k,
        borderRadius: "50%",
        background: rgba(ink, 0.16),
        opacity: k,
      }}
    />
  );
};
