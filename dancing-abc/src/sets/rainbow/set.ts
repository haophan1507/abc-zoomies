import { loadFont } from "@remotion/google-fonts/Fredoka";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["latin"] });

/** bright, distinct neighbours; deep enough to read as scene letters / word highlight on the green meadow and white card */
const COLORS = [
  "#E53935", "#1E88E5", "#FB8C00", "#8E24AA", "#F9A825", "#00ACC1", "#EC407A", "#3949AB", "#43A047",
  "#FF7043", "#039BE5", "#D81B60", "#7E57C2", "#FFB300", "#00897B", "#E64A19", "#5C6BC0", "#C2185B",
  "#1976D2", "#F57C00", "#AB47BC", "#26A69A", "#EF5350", "#0288D1", "#FF8F00", "#9C27B0",
];

export const rainbow: SetDef = {
  id: "rainbow",
  title: "Rainbow ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: fontFamily,
      weight: 700,
      body: "rainbow",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "dot", blush: "#FF8FB1", mouth: "smile" },
      limbs: { color: "#3B2A6B", shoe: "#3B2A6B", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#3B2A6B", // word card text (the card is white)
    faceInk: "#3B2A6B", // dark face on the bright stripes
    neutralStage: "#8FD694",
    confetti: ["#FF5A5A", "#FF9F3D", "#FFD43D", "#5CD65C", "#46A8F0", "#9B6CF0"],
    goodbye: "#FFD43D",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Bye bye, rainbow friends!", introCast: ["R", "A", "Y"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
