import { loadFont } from "@remotion/google-fonts/DynaPuff";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["latin"] });
const metrics = FONT_METRICS.dynapuff;

/** bright friendly-monster colors, one per letter, none dark, they glow against a dusky purple room */
const COLORS = [
  "#9BE22E", "#FF9A2E", "#FF5FA8", "#2EE0CF", "#FFE03D", "#5CC8FF", "#FF7A6B", "#7CF0B5", "#E27CFF",
  "#C6F03A", "#FF8A4C", "#FF7BC0", "#4FD8E8", "#FFD04F", "#7DB5FF", "#FF8F8F", "#5CF0A0", "#F58CFF",
  "#B5E83A", "#FFAD3D", "#FF6FB5", "#3FE0C0", "#FFEA66", "#6FC3FF", "#FF8672", "#9AF0C8",
];

export const monster: SetDef = {
  id: "monster",
  title: "Monster ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "fur",
      // a light rim: a dark one was hard to make out on the darker backdrops
      outline: "#FFFFFF",
      outlineW: 0.02,
      face: { eye: "googly", blush: "#FF8FB0", mouth: "open" },
      limbs: { color: "#2A1B4D", shoe: "#FFD23F", width: 0.032 },
      topper: { kind: "horns", color: "#FFF1C9", tip: "#D9A94E" },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#2A1B4D",
    faceInk: "#2A1B4D",
    neutralStage: "#6B4FA8",
    confetti: ["#9BE22E", "#FF9A2E", "#FF5FA8", "#2EE0CF", "#FFE03D", "#5CC8FF"],
    goodbye: "#FFE03D",
    outline: "#2A1B4D",
  },
  texts: { goodbye: "Roar… just kidding! Bye bye!", introCast: ["B", "O", "O"] },
};
