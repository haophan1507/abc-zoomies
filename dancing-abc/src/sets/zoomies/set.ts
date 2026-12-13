import { loadFont } from "@remotion/google-fonts/Fredoka";
import meta from "../../../public/sets/zoomies/meta.json";
import type { MoveDef } from "../../engine/moves";
import type { LetterDef, SetDef, SpriteMeta } from "../../engine/types";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

/**
 * word, action line from the lyrics, main body color, and how the letter acts the line out.
 * The moves follow the "action" pictures: runners go the way their picture faces (never mirrored), and a prop is
 * named only where the picture does not already show it.
 */
const ROWS: [string, string, string, MoveDef][] = [
  ["apple", "reach up high!", "#E8453C", { kind: "reach", prop: "glint" }],
  ["ball", "bounce to the sky!", "#3D8FD6", { kind: "bounce", prop: "dust" }],
  ["cat", "curl up small!", "#F2932E", { kind: "tuck", prop: "zz" }],
  ["dog", "run down the hall!", "#B97A3F", { kind: "run", dir: -1 }],
  ["egg", "crack, crack, crack!", "#E3AE3A", { kind: "shake" }],
  ["fish", "swim there and back!", "#2FB3AD", { kind: "swing", prop: "wave" }],
  ["goat", "jump, jump, go!", "#B88E56", { kind: "bounce", prop: "dust" }],
  ["hippo", "stomp it slow!", "#9A79D0", { kind: "stomp", pace: 0.5 }],
  ["igloo", "shiver, shake!", "#5BB5E8", { kind: "shake" }],
  ["jelly", "wiggle, wobble, quake!", "#EE5577", { kind: "shake" }],
  ["kangaroo", "hop and bounce!", "#D9843A", { kind: "bounce", prop: "dust" }],
  ["lion", "roar and pounce!", "#EBA21F", { kind: "stomp", dir: 1 }],
  ["monkey", "swing, swing, swing!", "#9A5B2E", { kind: "swing", hang: true }],
  ["nest", "flap your wing!", "#8A6440", { kind: "swing" }],
  ["octopus", "wave around!", "#EC5F98", { kind: "swing" }],
  ["pig", "roll on the ground!", "#EE7F98", { kind: "spin", roll: true, dir: 1 }],
  ["queen", "bow down low!", "#7A4BC4", { kind: "tuck" }],
  ["robot", "beep, beep, go!", "#6F8DB5", { kind: "stomp", prop: "beep" }],
  ["sun", "spin around!", "#F2B705", { kind: "spin" }],
  ["tiger", "tiptoe, no sound!", "#F07D14", { kind: "run", dir: 1, pace: 0.4 }],
  ["umbrella", "twirl it, hey!", "#1FA89A", { kind: "spin" }],
  ["van", "drive away!", "#45AEE0", { kind: "run", dir: -1 }],
  ["worm", "wiggle, wow!", "#EE8AA6", { kind: "shake" }],
  ["fox", "take a bow!", "#F0731E", { kind: "tuck" }],
  ["yo-yo", "up and down!", "#3AA6DE", { kind: "reach", pace: 0.5 }],
  ["zebra", "zoom around!", "#3A3A46", { kind: "run", dir: 1, laps: 2 }],
];

const letters: LetterDef[] = ROWS.map(([word, action, color, move], i) => {
  const def: LetterDef = { word, action, color, move };
  if (i === 25) def.stageColor = "#9C8FE0"; // Z
  if (i === 23) def.hi = 2; // X -> "fox"
  return def;
});

export const zoomies: SetDef = {
  id: "zoomies",
  title: "Zoom Zoom ABC",
  font: { family: fontFamily },
  letters,
  character: {
    kind: "sprite",
    meta: meta as unknown as SpriteMeta,
    fallback: {
      font: fontFamily,
      weight: 700,
      body: "flat",
      outline: "#5A3A28",
      outlineW: 0.022,
      face: { eye: "dot", blush: "#FF9DB5", mouth: "smile" },
      limbs: { color: "#5A3A28", shoe: "#E8453C", width: 0.022 },
    },
  },
  Background,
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
