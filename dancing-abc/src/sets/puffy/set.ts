import { loadFont } from "@remotion/google-fonts/Baloo2";
import { FONT_METRICS } from "../../engine/characters/fonts";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "800"], subsets: ["latin"] });

/** saturated toy colors on a warm cream wall; neighbours always differ in hue */
const COLORS = [
  "#FF3B4E", "#FF9A00", "#1FB85C", "#2F8CFF", "#A24BE8", "#FF5FA8", "#12B5A6", "#F2C200", "#E8318C",
  "#5BC02B", "#3D6BFF", "#FF6B2E", "#8E4DE0", "#18AEDD", "#FF4F7B", "#F0A800", "#22B573", "#D63AD6",
  "#FF5A3C", "#2AA7F0", "#9BCB1F", "#F0408A", "#16A3A3", "#FF7A1A", "#7B5CF0", "#E5322D",
];

export const puffy: SetDef = {
  id: "puffy",
  title: "Puffy ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "solid",
    style: { fontFile: "fonts/baloo2-800.woff", metrics: FONT_METRICS["baloo2-800"], limb: "#5B3F8C", shoe: "#FF5FA8", blush: "#FFFFFF", ink: "#2A1B4D" },
  },
  Background,
  palette: {
    ink: "#4A2E5E",
    neutralStage: "#FFE3CF",
    confetti: ["#FF3B4E", "#FF9A00", "#1FB85C", "#2F8CFF", "#A24BE8", "#F2C200"],
    goodbye: "#FF5FA8",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Bounce, bounce… bye bye!", introCast: ["P", "U", "F"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
