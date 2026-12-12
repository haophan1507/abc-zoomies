import { loadFont } from "@remotion/google-fonts/Fredoka";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

/** bold crayon box colors, distinct neighbours, readable on cream paper */
const COLORS = [
  "#E5322D", "#2C7BE5", "#F78F1E", "#2EA84F", "#E8B800", "#8A4FD0", "#EA4C9A", "#1CA6A0", "#8B5A2B",
  "#F2622B", "#7DB82A", "#3C5CD6", "#D1327A", "#17A2D6", "#C9A000", "#E8563C", "#5E3FB8", "#22A06B",
  "#E87BA8", "#2B8FD8", "#D96A1A", "#A33FB5", "#4CAF2E", "#C42B4B", "#0F8FA0", "#F29B1D",
];

export const crayon: SetDef = {
  id: "crayon",
  title: "Crayon ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: fontFamily,
      weight: 700,
      body: "crayon",
      outline: "#FFFDF4",
      outlineW: 0.03,
      face: { eye: "dot", blush: "#FF8FA8", mouth: "smile" },
      limbs: { color: "#4A3A2E", shoe: "#E5322D", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#4A3A2E", // word card text (the card is white)
    faceInk: "#2E2018", // dark crayon-brown faces
    neutralStage: "#FFE9A8",
    confetti: ["#E5322D", "#E8B800", "#2EA84F", "#2C7BE5", "#8A4FD0", "#EA4C9A"],
    goodbye: "#2C7BE5",
    outline: "#FFFDF4",
  },
  texts: { goodbye: "Color you later!", introCast: ["C", "A", "T"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
