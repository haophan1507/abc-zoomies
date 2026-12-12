// Sprout ABC on the shared engine: the original Gemini pose images (public/letters/actions) with the
// Sprout words and colors. Sprout has no "lean"/"action" poses, so its blink and wink take those roles.
import { loadFont } from "@remotion/google-fonts/Fredoka";
import type { PoseName } from "../../engine/poses";
import type { LetterDef, SetDef, SpriteMeta } from "../../engine/types";
import { LETTERS, poseOf } from "../../sprout/data";
import { theme } from "../../theme";
import { Background } from "./Background";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

/** short toddler action line per letter, A..Z */
const ACTIONS = [
  "reach up high!",
  "bounce to the sky!",
  "curl up small!",
  "run down the hall!",
  "crack, crack, crack!",
  "swim there and back!",
  "pick a bunch!",
  "tip your hat!",
  "lick, lick, yum!",
  "sip, sip, sip!",
  "fly up high!",
  "float down slow!",
  "night, night!",
  "tweet, tweet!",
  "roll around!",
  "oink, oink, oink!",
  "wave hello!",
  "colors, wow!",
  "shine so bright!",
  "sway, sway, sway!",
  "twirl it, hey!",
  "drive away!",
  "splash, splash!",
  "twinkle, twinkle!",
  "roll it, roll!",
  "zoom around!",
];

/** engine pose -> Sprout pose image */
const POSE_FROM: Record<PoseName, Parameters<typeof poseOf>[1]> = {
  stand: "stand",
  wave: "wave",
  jump: "jump",
  lean: "blink",
  spin: "spin",
  action: "wink",
};

const meta: SpriteMeta = Object.fromEntries(
  LETTERS.map(({ upper }) => [
    upper,
    Object.fromEntries(Object.entries(POSE_FROM).map(([pose, from]) => [pose, poseOf(upper, from)])),
  ]),
) as SpriteMeta;

const letters: LetterDef[] = LETTERS.map((l, i) => ({ word: l.word.toLowerCase(), action: ACTIONS[i], color: l.color }));

export const sprout: SetDef = {
  id: "sprout",
  title: "Sprout ABC",
  font: { family: fontFamily },
  letters,
  character: {
    kind: "sprite",
    meta,
    fallback: {
      font: fontFamily,
      weight: 700,
      body: "flat",
      outline: "#5A3A28",
      outlineW: 0.022,
      face: { eye: "dot", blush: "#FF9DB5", mouth: "smile" },
      limbs: { color: "#5A3A28", shoe: "#6DBE45", width: 0.022 },
    },
  },
  Background,
  palette: {
    ink: theme.colors.ink,
    neutralStage: "#FFD36B",
    confetti: [...theme.letterColors],
    goodbye: "#FF5FA2",
    outline: "#5A3A28",
  },
  texts: { goodbye: "Bye bye! See you!", introCast: ["A", "O", "Z"] },
  music: { file: null, bpm: 110, firstBeatSec: 0 },
};
