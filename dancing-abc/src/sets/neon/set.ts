import { loadFont } from "@remotion/google-fonts/Baloo2";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "800"], subsets: ["latin"] });

/** saturated neon, one per letter (a rainbow cycle that stays bright on #0B0820) */
const COLORS = [
  "#FF3B5C", "#2E9BFF", "#FF9A1F", "#39FF6A", "#FFE600", "#19E3D3", "#FF4FB8", "#B26BFF", "#5CE1FF",
  "#FF7A2E", "#C6FF2E", "#FF6F9C", "#27D3FF", "#FFC21F", "#FF4FD8", "#7DFF4F", "#8C6BFF", "#FF5A3C",
  "#00E5A0", "#FFB347", "#4FA8FF", "#FF8AE0", "#F5FF5C", "#FF2E6E", "#A0FFD6", "#6A8CFF",
];

export const neon: SetDef = {
  id: "neon",
  title: "Neon ABC Party",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: fontFamily,
      weight: 800,
      body: "neon",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "bright", blush: "#FF7AC8", mouth: "smile" },
      limbs: { color: "#EDE9FF", shoe: "#FF4FB8", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#2B2350", // word card text (the card is white)
    faceInk: "#F4F0FF", // faces sit on dark glowing bodies
    neutralStage: "#4A2D9C",
    confetti: ["#FF3B5C", "#FFE600", "#39FF6A", "#27D3FF", "#B26BFF", "#FF4FB8"],
    goodbye: "#27D3FF",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Glow you later!", introCast: ["N", "E", "O"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
