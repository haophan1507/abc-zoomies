import { loadFont } from "@remotion/google-fonts/Grandstander";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "900"], subsets: ["latin"] });
const metrics = FONT_METRICS.grandstander;

/** bright construction-paper colors, one per letter, distinct neighbours, mid-tone (the body adds darker and lighter sheets) */
const COLORS = [
  "#EE4B4B", "#2F9BE0", "#F59A23", "#43B05C", "#F2B81C", "#1BB3A6", "#E5509A", "#8E5FD8", "#4F7BE8",
  "#F26B2E", "#80BE2F", "#EC6B93", "#27AEDB", "#E8A31C", "#B462D6", "#2DB27F", "#6F67DD", "#E5533D",
  "#38BFA0", "#F7A440", "#3A8CE0", "#D9508F", "#A3BB2C", "#EA5C66", "#20B5B0", "#A068E0",
];

export const paper: SetDef = {
  id: "paper",
  title: "Paper ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "paper",
      outline: "#FFFFFF",
      outlineW: 0.02,
      face: { eye: "dot", blush: "#FF8FA8", mouth: "smile" },
      limbs: { color: "#4A3F5C", shoe: "#FF6B5A", width: 0.03 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#3F3552",
    faceInk: "#2E2640",
    neutralStage: "#DDEFF8",
    confetti: ["#EE4B4B", "#2F9BE0", "#F2B81C", "#43B05C", "#E5509A", "#8E5FD8"],
    goodbye: "#E5509A",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Snip, snip… bye bye!", introCast: ["P", "A", "P"] },
};
