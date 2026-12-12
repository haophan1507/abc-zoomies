import { loadFont } from "@remotion/google-fonts/DynaPuff";
import { FONT_METRICS } from "../../engine/characters/fonts";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["latin"] });
const metrics = FONT_METRICS.dynapuff;

/** soft but deep pastels, one per letter, distinct neighbours, readable against a pale sky */
const COLORS = [
  "#FF6F8E", "#5B7CFA", "#FF9A4D", "#3DBB82", "#EDB83A", "#2FB5BF", "#EE63AE", "#9273F0", "#4A9BE8",
  "#FF7F5E", "#7DBA3E", "#E8628F", "#3E92DB", "#F3A532", "#B96FE4", "#27AE90", "#6E74EC", "#F86F62",
  "#2DB3A0", "#F28E45", "#557EE3", "#DA6BC6", "#C9A925", "#E5537A", "#3DB8A9", "#8569EA",
];

export const cloud: SetDef = {
  id: "cloud",
  title: "Cloud Puff ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "soft",
      outline: "#FFFFFF",
      outlineW: 0.012,
      face: { eye: "sparkle", blush: "#FF9BB8", mouth: "smile" },
      limbs: { color: "#5A6A9A", shoe: "#FF8FAB", width: 0.028 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#45507A",
    faceInk: "#2E3560",
    neutralStage: "#BFE4FF",
    confetti: ["#FF6F8E", "#5B7CFA", "#FFD166", "#3DBB82", "#B96FE4", "#FFFFFF"],
    goodbye: "#5B7CFA",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Float away… bye bye!", introCast: ["P", "U", "F"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
