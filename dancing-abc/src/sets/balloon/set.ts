import { loadFont } from "@remotion/google-fonts/Baloo2";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "800"], subsets: ["latin"] });

/** party-balloon colors; no sky blues, neighbours always differ in hue */
const COLORS = [
  "#FF3B4E", "#FFB000", "#2DBE60", "#FF5FA8", "#8E4DE0", "#FF7A1A", "#12B5A6", "#F2D100", "#E8318C",
  "#6BC72B", "#FF5A3C", "#7B5CF0", "#FFA11F", "#1FA85A", "#D63AD6", "#FFD21F", "#FF4F7B", "#3FBF9F",
  "#9B3FD1", "#FF8C42", "#B8D61F", "#F0408A", "#16A3A3", "#FF6B2E", "#A66BFF", "#E5322D",
];

export const balloon: SetDef = {
  id: "balloon",
  title: "Balloon ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: fontFamily,
      weight: 800,
      body: "balloon",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "dot", blush: "#FFFFFF", mouth: "smile" },
      limbs: { color: "#FFFFFF", shoe: "#FF5FA8", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#23306B",
    faceInk: "#2A1B4D",
    neutralStage: "#3A9BF0",
    confetti: ["#FF3B4E", "#FFB000", "#2DBE60", "#FF5FA8", "#8E4DE0", "#FFD21F"],
    goodbye: "#FFFFFF",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Up, up and away… bye bye!", introCast: ["B", "A", "L"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
