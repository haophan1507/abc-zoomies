import { loadFont } from "@remotion/google-fonts/Grandstander";
import { FONT_METRICS } from "../../engine/characters/fonts";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "900"], subsets: ["latin"] });
const metrics = FONT_METRICS.grandstander;

/** bright chalk colors, one per letter, distinct neighbours, clear on a dark green board */
const COLORS = [
  "#FF6B6B", "#5EC8FF", "#FFB347", "#7EE081", "#FFE066", "#4DE1D2", "#FF7EC7", "#B39DFF", "#7FB2FF",
  "#FF8C5A", "#C5E86C", "#FF9AA2", "#64D2FF", "#FFC857", "#D99BFF", "#5FE3A1", "#9AA8FF", "#FF7A6B",
  "#6FE7C8", "#FFA96B", "#82C4FF", "#F59BD6", "#E8E26A", "#FF6F91", "#7DEBD0", "#A78BFA",
];

export const chalk: SetDef = {
  id: "chalk",
  title: "Chalkboard ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "chalk",
      outline: "#F4F1E8",
      outlineW: 0.02,
      face: { eye: "dot", blush: "#FF8FA3", mouth: "smile" },
      limbs: { color: "#F4F1E8", shoe: "#FFE066", width: 0.03 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#24332B", // word card text (the card is white)
    faceInk: "#1E2A23",
    neutralStage: "#2F4A3A",
    confetti: ["#FF6B6B", "#5EC8FF", "#FFE066", "#7EE081", "#FF7EC7", "#F4F1E8"],
    goodbye: "#FFE066",
    outline: "#F4F1E8",
  },
  texts: { goodbye: "Class is over… bye bye!", introCast: ["A", "B", "C"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
