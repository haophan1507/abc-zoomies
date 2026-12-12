import { loadFont } from "@remotion/google-fonts/Fredoka";
import meta from "../../../public/sets/ocean/meta.json";
import type { LetterDef, SetDef, SpriteMeta } from "../../engine/types";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

/** word, action (words.md, cell 6), body color matching the character */
const ROWS: [string, string, string][] = [
  ["anchor", "swing side to side", "#24407A"],
  ["boat", "bob on the waves", "#E04848"],
  ["crab", "snap the claws", "#EE6A3C"],
  ["dolphin", "leap and flip", "#2F6FC2"],
  ["eel", "wiggle and slither", "#3FAE5A"],
  ["fish", "swim", "#F58A1F"],
  ["goldfish", "blow bubbles", "#E8AE1C"],
  ["hat", "tip the hat", "#D93A52"],
  ["ice", "slide and sparkle", "#52B8E6"],
  ["jellyfish", "float and wobble", "#EC6FA6"],
  ["key", "jingle", "#D9A21A"],
  ["lobster", "wave the claws", "#D8452F"],
  ["mermaid", "swish the tail", "#1FA89A"],
  ["net", "swing the net", "#F29A3A"],
  ["octopus", "wave the tentacles", "#8E5BCB"],
  ["penguin", "slide and swim", "#4F5C78"],
  ["queen", "wave hello", "#B05AD0"],
  ["rock", "wobble", "#7C8794"],
  ["starfish", "spin around", "#F4803A"],
  ["turtle", "paddle slowly", "#3E9E5C"],
  ["umbrella", "spin", "#E0527A"],
  ["van", "drive and honk", "#2C86D6"],
  ["whale", "spout water", "#3A6FD0"],
  ["box", "open and sparkle", "#B8793A"],
  ["yoyo", "spin and bob", "#E64B4B"],
  ["zebra", "trot", "#4A4A5A"],
];

const letters: LetterDef[] = ROWS.map(([word, action, color], i) => {
  const def: LetterDef = { word, action, color };
  if (i === 23) def.hi = 2; // X -> "box"
  return def;
});

export const ocean: SetDef = {
  id: "ocean",
  title: "Under the Sea ABC",
  font: { family: fontFamily },
  letters,
  character: {
    kind: "sprite",
    meta: meta as unknown as SpriteMeta,
    fallback: {
      font: fontFamily,
      weight: 700,
      body: "flat",
      outline: "#4A2E22",
      outlineW: 0.022,
      face: { eye: "dot", blush: "#FF9DB5", mouth: "smile" },
      limbs: { color: "#4A2E22", shoe: "#E9D3A3", width: 0.022 },
    },
  },
  Background,
  palette: {
    ink: "#2A2F4F",
    neutralStage: "#7CCBEE",
    confetti: ["#FF8FA8", "#FFC23D", "#7ED6A6", "#9FE0F5", "#B79BF0", "#FF9F5B"],
    goodbye: "#2F6FC2",
    outline: "#4A2E22",
  },
  texts: { goodbye: "Sea you soon!", introCast: ["O", "J", "W"] },
  music: { file: null, bpm: 100, firstBeatSec: 0.603 },
};
