import { loadFont } from "@remotion/google-fonts/Fredoka";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });
const metrics = FONT_METRICS["fredoka-700"];

/** warm, rich felt colors, one per letter, distinct neighbours, dark enough for cream stitches and button eyes */
const COLORS = [
  "#C8453F", "#3F7FA6", "#D9822B", "#5E9A4A", "#C9962A", "#2F8F8A", "#B94C84", "#7A5AA6", "#4D6DB3",
  "#CF5B32", "#7F9A33", "#C25A6E", "#3E92A8", "#B8802A", "#9C5AA0", "#3C9A6E", "#6A62AE", "#B8483A",
  "#3D9C86", "#D68A3C", "#4A78B0", "#B04879", "#8E9B35", "#BF4F50", "#348F90", "#8A5BA8",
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
