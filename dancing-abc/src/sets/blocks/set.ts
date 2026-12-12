import { loadFont as loadLilita } from "@remotion/google-fonts/LilitaOne";
import { loadFont as loadFredoka } from "@remotion/google-fonts/Fredoka";
import type { SetDef } from "../../engine/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const lilita = loadLilita("normal", { weights: ["400"], subsets: ["latin"] });
const fredoka = loadFredoka("normal", { weights: ["600", "700"], subsets: ["latin"] });

/** primary/toy colors, distinct neighbours, readable on a warm wood floor */
const COLORS = [
  "#E5322D", "#1F6FE0", "#F5A300", "#1FA64A", "#8A4FD6", "#12A8C8", "#E8489A", "#F26B1D", "#3D5BDB",
  "#7DB82A", "#D62F66", "#0E9E8E", "#F0C000", "#6A3FC4", "#E5472E", "#2A8CF0", "#2EAF55", "#C93FB5",
  "#F58A1F", "#1E7FC4", "#D9382F", "#14A892", "#9A4BD0", "#E0A100", "#2F6BE8", "#E8508C",
];

export const blocks: SetDef = {
  id: "blocks",
  title: "Toy Blocks ABC",
  font: { family: lilita.fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: fredoka.fontFamily,
      weight: 700,
      body: "block",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "dot", blush: "#FFB3C7", mouth: "smile" },
      limbs: { color: "#5A3A22", shoe: "#FFFFFF", width: 0.028 },
    },
  },
  Background,
  palette: {
    ink: "#4A2E18", // word card text (the card is white)
    faceInk: "#2E1B0E",
    neutralStage: "#E8B26A",
    confetti: ["#E5322D", "#F5A300", "#1FA64A", "#1F6FE0", "#8A4FD6", "#E8489A"],
    goodbye: "#E5322D",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Build you later!", introCast: ["B", "O", "X"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
