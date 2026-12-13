// Stage layout shared by all scenes (1920x1080) and small style helpers.
import type React from "react";

export const W = 1920;
export const H = 1080;
/** "act" letter scenes: the character stands centre stage, with the words on a band below the floor */
export const ACT_X = 960;
export const ACT_FOOT = 800;
export const ACT_H = 500;
export const CHAR_X = 1290;
export const FOOT_Y = 965;
export const CHAR_H = 540;
export const SLOT_W = 66;
export const STRIP_FOOT = 120;
export const ICON_H = 60;
export const slotX = (i: number) => (W - 26 * SLOT_W) / 2 + SLOT_W / 2 + i * SLOT_W;

/** "#RRGGBB" -> "rgba(r,g,b,a)" */
export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Bold set font with a white outline and a soft ink drop shadow. */
export const outlineText = (font: string, ink: string, color: string, stroke: number): React.CSSProperties => ({
  fontFamily: font,
  fontWeight: 700,
  color,
  WebkitTextStroke: `${stroke}px #FFFFFF`,
  paintOrder: "stroke fill",
  textShadow: `0 9px 0 ${rgba(ink, 0.14)}`,
  lineHeight: 1,
});
