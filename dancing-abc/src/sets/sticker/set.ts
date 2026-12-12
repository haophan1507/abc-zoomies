import { loadFont } from "@remotion/google-fonts/TitanOne";
import { FONT_METRICS } from "../../engine/characters/fonts";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["400"], subsets: ["latin"] });
const metrics = FONT_METRICS["titan-one"];

/** bright primary sticker colors, one per letter, distinct neighbours, clear on cream paper */
const COLORS = [
  "#E53935", "#1E88E5", "#FB8C00", "#43A047", "#F9C80E", "#00ACC1", "#D81B60", "#8E24AA", "#3949AB",
  "#F4511E", "#7CB342", "#EC407A", "#039BE5", "#FFB300", "#AB47BC", "#00897B", "#5E35B1", "#E64A19",
  "#26A69A", "#FFA726", "#1565C0", "#C2185B", "#C0CA33", "#D32F2F", "#00BFA5", "#5C6BC0",
];

export const sticker: SetDef = {
  id: "sticker",
  title: "Sticker ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "sticker",
      outline: "#FFFFFF",
      outlineW: 0.045,
      face: { eye: "dot", blush: "#FF9DB0", mouth: "smile" },
      limbs: { color: "#3B3350", shoe: "#E53935", width: 0.03 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#3B3350",
    faceInk: "#2A2238",
    neutralStage: "#F2E6CC",
    confetti: ["#E53935", "#1E88E5", "#F9C80E", "#43A047", "#D81B60", "#8E24AA"],
    goodbye: "#E53935",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Stick with me… bye bye!", introCast: ["S", "T", "K"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
