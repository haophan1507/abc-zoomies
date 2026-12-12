import { loadFont } from "@remotion/google-fonts/Baloo2";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "800"], subsets: ["latin"] });

/** bright console colors; mid-dark enough for a white outline, light enough to read on the sky and bricks */
const COLORS = [
  "#E53935", "#1E88E5", "#FB8C00", "#43A047", "#FDD835", "#8E24AA", "#EC407A", "#00ACC1", "#7CB342",
  "#F4511E", "#3949AB", "#FFB300", "#D81B60", "#00897B", "#C0CA33", "#5E35B1", "#E64A19", "#039BE5",
  "#6D4C41", "#26A69A", "#AB47BC", "#FF7043", "#2E7D32", "#F06292", "#5C6BC0", "#FFA000",
];

export const pixel: SetDef = {
  id: "pixel",
  title: "8-Bit ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: fontFamily,
      weight: 800,
      body: "pixel",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "pixel", blush: "#FFB3C7", mouth: "smile" },
      limbs: { color: "#1B1B3A", shoe: "#1B1B3A", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#1B1B3A", // word card text (the card is white)
    faceInk: "#1B1B3A", // dark pixel eyes on the bright bodies
    neutralStage: "#5C94FC",
    confetti: ["#E53935", "#FDD835", "#43A047", "#1E88E5", "#8E24AA", "#FB8C00"],
    goodbye: "#FDD835",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Game over… see you next level!", introCast: ["G", "A", "M"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
