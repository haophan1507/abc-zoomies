import { loadFont } from "@remotion/google-fonts/Baloo2";
import { loadFont as loadFredoka } from "@remotion/google-fonts/Fredoka";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["700", "800"], subsets: ["latin"] });
const { fontFamily: glyphFont } = loadFredoka("normal", { weights: ["700"], subsets: ["latin"] });

/** saturated colors that stay distinct after the body lightens them 40% toward white */
const COLORS = [
  "#E8344E", "#2F7FE0", "#F58A1F", "#22A85A", "#E6B800", "#12A8A0", "#D6409F", "#7E4FD8", "#2FA8E8",
  "#F2622B", "#7DB82A", "#E8588A", "#1E8BD0", "#F0A20F", "#B83FC4", "#34B34A", "#5A63E0", "#E5472E",
  "#10A878", "#E88A3C", "#3C6EEA", "#D957B8", "#C9A800", "#CC2F68", "#2FB59A", "#6C54E8",
];

export const bubble: SetDef = {
  id: "bubble",
  title: "Bubble ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: glyphFont,
      weight: 700,
      body: "bubble",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "dot", blush: "#FF8FB0", mouth: "smile" },
      limbs: { color: "#5A4A7A", shoe: "#FFD23F", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#4A3A66", // word card text (the card is white)
    faceInk: "#3A2A5A", // dark faces on pale bubble bodies
    neutralStage: "#FFB88A",
    confetti: ["#E8344E", "#F5B800", "#34B34A", "#2FA8E8", "#7E4FD8", "#D6409F"],
    goodbye: "#E8588A",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Splish splash, bye bye!", introCast: ["B", "U", "B"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
