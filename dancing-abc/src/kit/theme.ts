// Single source of truth for colors, easings and spring presets.
import { Easing } from "remotion";

export const theme = {
  colors: {
    skyTop: "#6FCBFF",
    skyBottom: "#C7B3FF",
    stage: "#FFE6A3",
    stageEdge: "#F4BE5E",
    ink: "#2B2350",
    white: "#FFFFFF",
    cheek: "#FF8FB1",
    mouth: "#8A1F45",
    tongue: "#FF7A93",
    slot: "rgba(255,255,255,0.35)",
    hero: "#FFF36B", // spotlight glow: max one element per frame
  },
  // Rainbow cycle, one color per letter (index % length)
  letterColors: [
    "#FF4D4D",
    "#FF9F1C",
    "#FFC300",
    "#3DD56D",
    "#22C1EE",
    "#5B7CFA",
    "#A95BFF",
    "#FF5FA2",
  ],
  ease: {
    out: Easing.bezier(0.16, 1, 0.3, 1), // entrances
    inOut: Easing.bezier(0.83, 0, 0.17, 1), // moves, spins
    in: Easing.bezier(0.7, 0, 0.84, 0), // exits only
  },
  spring: {
    snappy: { damping: 14, stiffness: 160, mass: 0.6 },
    smooth: { damping: 20, stiffness: 90, mass: 1 },
    bouncy: { damping: 10, stiffness: 170, mass: 0.7 },
  },
} as const;

export const letterColor = (index: number) =>
  theme.letterColors[index % theme.letterColors.length];

const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** Mix a hex color with another hex color. t=0 → a, t=1 → b */
export const mix = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = ((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t;
  const g = ((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t;
  const bl = (pa & 255) * (1 - t) + (pb & 255) * t;
  return `#${((1 << 24) | (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(bl))
    .toString(16)
    .slice(1)}`;
};

export const darken = (hex: string, t = 0.4) => mix(hex, "#1A1033", t);
export const lighten = (hex: string, t = 0.4) => mix(hex, "#FFFFFF", t);
