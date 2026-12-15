import { loadFont } from "@remotion/google-fonts/DynaPuff";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["latin"] });
const metrics = FONT_METRICS.dynapuff;

/** saturated modelling-clay colors, one per letter, distinct neighbours, mid-tone so a dark face reads */
const COLORS = [
  "#E5484D", "#2E9BD6", "#F28C28", "#3DAA5C", "#E8B21A", "#17A398", "#D8559A", "#8A5CCB", "#4C74D9",
  "#E86A33", "#7DB32E", "#E56B8F", "#2AA8C4", "#D99A1E", "#B15FC8", "#2FA877", "#6C63D0", "#D9503F",
  "#3FB59A", "#EE9A3A", "#3A86D1", "#CF4F8C", "#9DAF2A", "#DC5A5F", "#27A9A0", "#9A62D6",
];

export const clay: SetDef = {
  id: "clay",
  title: "Clay ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "clay",
      outline: "#FFF8EC",
      outlineW: 0.02,
      face: { eye: "dot", blush: "#FF9DB0", mouth: "smile" },
      limbs: { color: "#6B4A3A", shoe: "#FFD23F", width: 0.03 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#5A3E31",
    faceInk: "#4A3226",
    neutralStage: "#DDF1E6",
    confetti: ["#E5484D", "#2E9BD6", "#E8B21A", "#3DAA5C", "#D8559A", "#8A5CCB"],
    goodbye: "#D8559A",
    outline: "#FFF8EC",
  },
  texts: { goodbye: "Squish, squash… bye bye!", introCast: ["C", "L", "A"] },
};
