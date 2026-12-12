import { loadFont } from "@remotion/google-fonts/Fredoka";
import meta from "../../../public/sets/zoomies/meta.json";
import type { LetterDef, SetDef, SpriteMeta } from "../../engine/types";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

/** word, action line from the lyrics, main body color */
const ROWS: [string, string, string][] = [
  ["apple", "reach up high!", "#E8453C"],
  ["ball", "bounce to the sky!", "#3D8FD6"],
  ["cat", "curl up small!", "#F2932E"],
  ["dog", "run down the hall!", "#B97A3F"],
  ["egg", "crack, crack, crack!", "#E3AE3A"],
  ["fish", "swim there and back!", "#2FB3AD"],
  ["goat", "jump, jump, go!", "#B88E56"],
  ["hippo", "stomp it slow!", "#9A79D0"],
  ["igloo", "shiver, shake!", "#5BB5E8"],
  ["jelly", "wiggle, wobble, quake!", "#EE5577"],
  ["kangaroo", "hop and bounce!", "#D9843A"],
  ["lion", "roar and pounce!", "#EBA21F"],
  ["monkey", "swing, swing, swing!", "#9A5B2E"],
  ["nest", "flap your wing!", "#8A6440"],
  ["octopus", "wave around!", "#EC5F98"],
  ["pig", "roll on the ground!", "#EE7F98"],
  ["queen", "bow down low!", "#7A4BC4"],
  ["robot", "beep, beep, go!", "#6F8DB5"],
  ["sun", "spin around!", "#F2B705"],
  ["tiger", "tiptoe, no sound!", "#F07D14"],
  ["umbrella", "twirl it, hey!", "#1FA89A"],
  ["van", "drive away!", "#45AEE0"],
  ["worm", "wiggle, wow!", "#EE8AA6"],
  ["fox", "take a bow!", "#F0731E"],
  ["yo-yo", "up and down!", "#3AA6DE"],
  ["zebra", "zoom around!", "#3A3A46"],
];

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
