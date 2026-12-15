import { loadFont } from "@remotion/google-fonts/TitanOne";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["400"], subsets: ["latin"] });
const metrics = FONT_METRICS["titan-one"];

/** painted toy-robot colors, one per letter, mid-tone, neighbours differ in hue */
const COLORS = [
  "#E5484D", "#3E8EF0", "#F59E0B", "#3FB950", "#E8B923", "#14A3A3", "#D6489A", "#8B5CF6", "#2EB0E8",
  "#F2692E", "#7FBF2A", "#EC5E8B", "#2F7DE0", "#E9A21A", "#A855D8", "#1FAE7A", "#5B6EF0", "#E8573A",
  "#17B3B8", "#F08A24", "#4A9BEA", "#CF4FB0", "#B5C21F", "#DC3E5C", "#27B58F", "#7C6CF2",
];

export const robot: SetDef = {
  id: "robot",
  title: "Robot ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "metal",
      // a light rim: a dark one was hard to make out on the darker backdrops
      outline: "#FFFFFF",
      outlineW: 0.022,
      face: { eye: "bright", blush: null, mouth: "smile" },
      limbs: { color: "#8A94A3", shoe: "#39424E", width: 0.032 },
      topper: { kind: "antenna", color: "#8A94A3", tip: "#FF4B4B" },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#2B3440",
    faceInk: "#1E2530",
    neutralStage: "#C9D6E4",
    confetti: ["#E5484D", "#3E8EF0", "#E8B923", "#3FB950", "#D6489A", "#8B5CF6"],
    goodbye: "#3E8EF0",
    outline: "#39424E",
  },
  texts: { goodbye: "Beep boop… bye bye!", introCast: ["B", "O", "T"] },
};
