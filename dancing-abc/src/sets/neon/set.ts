import { loadFont } from "@remotion/google-fonts/Baloo2";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "800"], subsets: ["latin"] });

/** saturated neon, one per letter (a rainbow cycle that stays bright on #0B0820) */
const COLORS = [
  "#FF3B5C", "#2E9BFF", "#FF9A1F", "#FFB347", "#FFE600", "#19E3D3", "#39FF6A", "#B26BFF", "#5CE1FF",
  "#FF4FB8", "#FF7A2E", "#FFD21F", "#FF8A5C", "#7DFF4F", "#FF5FD2", "#FF6FA3", "#A855FF", "#4FA8FF",
  "#FFC21F", "#FF6A1F", "#35F2B8", "#27D3FF", "#FF7AE0", "#FF5A3C", "#2BE3FF", "#8C7BFF",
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
      face: { eye: "sparkle", blush: "#FF7AC8", mouth: "smile" },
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
