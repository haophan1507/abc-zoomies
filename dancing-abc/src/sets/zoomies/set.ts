import { loadFont } from "@remotion/google-fonts/Fredoka";
import meta from "../../../public/sets/zoomies/meta.json";
import type { LetterDef, SetDef, SpriteMeta } from "../../engine/types";
import { ROWS } from "../../zoomies/data";
import { ZoomiesBackground } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

const letters: LetterDef[] = ROWS.map(([word, action, color], i) => {
  const def: LetterDef = { word, action, color };
  if (i === 25) def.stageColor = "#9C8FE0"; // Z
  if (i === 23) def.hi = 2; // X -> "fox"
  return def;
});

export const zoomies: SetDef = {
  id: "zoomies",
  title: "Zoom Zoom ABC",
  font: { family: fontFamily },
  letters,
  character: { kind: "sprite", meta: meta as unknown as SpriteMeta, fallback: { font: fontFamily } },
  Background: ZoomiesBackground,
  palette: {
    ink: "#3B2A20",
    neutralStage: "#6CC6E8",
    confetti: ["#FF8FA8", "#FFC23D", "#7ED6A6", "#6EC3EA", "#B79BF0", "#FF9F5B"],
    goodbye: "#3D8FD6",
    outline: "#5A3A28",
  },
  texts: { goodbye: "See you soon!", introCast: ["A", "O", "X"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
