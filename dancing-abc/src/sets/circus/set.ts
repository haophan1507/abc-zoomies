import { loadFont } from "@remotion/google-fonts/RammettoOne";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["400"], subsets: ["latin"] });
const metrics = FONT_METRICS["rammetto-one"];

/** bright fairground colors, one per letter, no reds or pinks (the sign's frame is red), distinct neighbours */
const COLORS = [
  "#FFC21A", "#1FB5C9", "#FF8A1F", "#3C8DEB", "#7CCB2E", "#8E5BE0", "#17B890", "#FFD23F", "#2F6FDB",
  "#B44FE0", "#FFA033", "#34C1E8", "#5BC236", "#7A4FD6", "#F2B705", "#20BFA9", "#4C7DF0", "#E6A400",
  "#9B6BEA", "#3FBF5A", "#FF9419", "#2AA7DF", "#C4D61F", "#A24AD8", "#12B5B0", "#5E8CF2",
];

export const circus: SetDef = {
  id: "circus",
  title: "Circus ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "bulbs",
      outline: "#B3202A",
      outlineW: 0.03,
      face: { eye: "sparkle", blush: "#FFB3C0", mouth: "smile" },
      limbs: { color: "#3A2A4A", shoe: "#FFD23F", width: 0.03 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#3A2A4A",
    faceInk: "#2A1B3A",
    neutralStage: "#FFF0D2",
    confetti: ["#FFC21A", "#1FB5C9", "#FF8A1F", "#3C8DEB", "#7CCB2E", "#8E5BE0"],
    goodbye: "#FFD23F",
    outline: "#B3202A",
  },
  texts: { goodbye: "The show is over… bye bye!", introCast: ["T", "A", "D"] },
};
