import { loadFont } from "@remotion/google-fonts/Fredoka";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

/** juicy jelly colors, one per letter, distinct neighbours, strong enough on pastel pink */
const COLORS = [
  "#E8344E", "#2F7FE0", "#F58A1F", "#22A85A", "#E6B800", "#12A8A0", "#D6409F", "#7E4FD8", "#3FB6E8",
  "#F2622B", "#7DB82A", "#E8588A", "#1E9BD0", "#F0A20F", "#B83FC4", "#34B34A", "#5A63E0", "#E5472E",
  "#10A878", "#E88A3C", "#3C8EEA", "#D957B8", "#C9A800", "#CC2F68", "#2FB59A", "#6C74E8",
];

export const jelly: SetDef = {
  id: "jelly",
  title: "Jelly Wobble ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: fontFamily,
      weight: 700,
      body: "jelly",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "dot", blush: "#FF8FB0", mouth: "smile" },
      limbs: { color: "#6A4A7A", shoe: "#FFFFFF", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#5A3A66", // word card text (the card is white)
    faceInk: "#3A2347", // dark faces on glossy bodies
    neutralStage: "#F59AC0",
    confetti: ["#E8344E", "#F5B800", "#34B34A", "#3FB6E8", "#7E4FD8", "#D6409F"],
    goodbye: "#D6409F",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Wobble bye-bye!", introCast: ["J", "E", "L"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
