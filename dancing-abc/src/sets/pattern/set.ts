import { loadFont } from "@remotion/google-fonts/TitanOne";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["400"], subsets: ["latin"] });
const metrics = FONT_METRICS["titan-one"];

/** fairly deep party colors, one per letter (the print adds a lighter tone), distinct neighbours */
const COLORS = [
  "#E5484D", "#1E7FD8", "#F08A00", "#2E9E5B", "#8E44C9", "#0FA3A3", "#D6338A", "#3F5FD0", "#E06A1B",
  "#5AA02C", "#C2338F", "#1493C9", "#D99A00", "#7B4FD1", "#E0475A", "#12997D", "#4A6FE0", "#D2691E",
  "#9B3FC4", "#2B9A48", "#E8593A", "#2A86D0", "#B8860B", "#C23B7E", "#0E9AA7", "#6A4BD8",
];

export const pattern: SetDef = {
  id: "pattern",
  title: "Pattern ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "pattern",
      outline: "#FFFFFF",
      outlineW: 0.03,
      face: { eye: "dot", blush: "#FF8FB0", mouth: "smile" },
      limbs: { color: "#4A3A6B", shoe: "#FF5FA8", width: 0.03 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#4A3A6B",
    faceInk: "#2A1B4D",
    neutralStage: "#FFEFE6",
    confetti: ["#E5484D", "#1E7FD8", "#F08A00", "#2E9E5B", "#8E44C9", "#D6338A"],
    goodbye: "#D6338A",
    outline: "#FFFFFF",
  },
  texts: { goodbye: "Dots and stripes… bye bye!", introCast: ["D", "O", "T"] },
};
