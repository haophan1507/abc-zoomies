import { loadFont as loadFredoka } from "@remotion/google-fonts/Fredoka";
import { loadFont } from "@remotion/google-fonts/LuckiestGuy";
import { FONT_METRICS } from "../../kit/characters/fonts";
import type { SetDef } from "../../kit/types";
import { withColors } from "../basicWords";
import { Background } from "./Background";

loadFont("normal", { weights: ["400"], subsets: ["latin"] });
// Luckiest Guy has no lowercase: word cards and titles use Fredoka so words read as toddlers see them
const { fontFamily } = loadFredoka("normal", { weights: ["700"], subsets: ["latin"] });
const metrics = FONT_METRICS["luckiest-guy"];

/** loud comic-print colors, one per letter, distinct neighbours, inked in black */
const COLORS = [
  "#E62E2D", "#1D6FE0", "#FF8A00", "#14A44D", "#F50057", "#00A6C8", "#E0218A", "#7B2FF7", "#0091EA",
  "#FF5722", "#64B700", "#FF3D7F", "#0077C8", "#3D5AFE", "#B620E0", "#00B07A", "#4A3AFF", "#F4442E",
  "#00BFA5", "#00B8D4", "#2962FF", "#D500F9", "#AEEA00", "#FF1744", "#00C853", "#651FFF",
];

export const comic: SetDef = {
  id: "comic",
  title: "Comic Pow ABC",
  font: { family: fontFamily },
  letters: withColors(COLORS),
  character: {
    kind: "glyph",
    style: {
      font: metrics.family,
      weight: metrics.weight,
      body: "comic",
      // a light rim: a dark one was hard to make out on the darker backdrops
      outline: "#FFFFFF",
      outlineW: 0.035,
      face: { eye: "sparkle", blush: "#FF8FA0", mouth: "open" },
      limbs: { color: "#141414", shoe: "#E62E2D", width: 0.032 },
      metrics,
    },
  },
  Background,
  palette: {
    ink: "#141414",
    faceInk: "#141414",
    neutralStage: "#FFB300",
    confetti: ["#E62E2D", "#1D6FE0", "#FFC400", "#14A44D", "#E0218A", "#FFFFFF"],
    goodbye: "#E62E2D",
    outline: "#141414",
  },
  texts: { goodbye: "POW! See you!", introCast: ["P", "O", "W"] },
};
