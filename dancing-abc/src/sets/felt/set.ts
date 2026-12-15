import { loadFont } from "@remotion/google-fonts/Fredoka";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });
const metrics = FONT_METRICS["fredoka-700"];

/** bright felt colors, one per letter, distinct neighbours, still deep enough for cream stitches and button eyes */
const COLORS = [
  "#E44E47", "#3997CF", "#F69431", "#66C048", "#F0AF27", "#24BEB6", "#D45596", "#8B64C0", "#567BCE",
  "#EC6739", "#9FCA27", "#D95972", "#38B2D1", "#EB991B", "#B762BC", "#32C882", "#756BC7", "#DC4C39",
  "#33CAA7", "#F19A41", "#5089CE", "#CF4D8A", "#B6CB29", "#DA5859", "#2ABCBE", "#9E65C2",
];

export const felt: SetDef = {
  id: "felt",
  title: "Felt ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "felt",
      outline: "#FFF6E0",
      outlineW: 0.015,
      face: { eye: "button", blush: "#FF9DB0", mouth: "smile" },
      limbs: { color: "#5A4636", shoe: "#E2574C", width: 0.03 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#4F3B2D",
    faceInk: "#3A2A20",
    neutralStage: "#F6E6D2",
    confetti: ["#C8453F", "#3F7FA6", "#D9822B", "#5E9A4A", "#B94C84", "#FFF6E0"],
    goodbye: "#C8453F",
    outline: "#FFF6E0",
  },
  texts: { goodbye: "Sew long… bye bye!", introCast: ["F", "E", "L"] },
};
