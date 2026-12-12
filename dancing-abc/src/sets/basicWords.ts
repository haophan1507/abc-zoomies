// The 26 toddler first-words and action lines shared by the code-drawn sets. Each set supplies its own colors.
import type { LetterDef } from "../engine/types";

export const basicWords: Omit<LetterDef, "color">[] = [
  { word: "apple", action: "reach up high!" },
  { word: "ball", action: "bounce to the sky!" },
  { word: "cat", action: "curl up small!" },
  { word: "dog", action: "run down the hall!" },
  { word: "egg", action: "crack, crack, crack!" },
  { word: "fish", action: "swim there and back!" },
  { word: "goat", action: "jump, jump, go!" },
  { word: "hippo", action: "stomp it slow!" },
  { word: "igloo", action: "shiver, shake!" },
  { word: "jelly", action: "wiggle, wobble, quake!" },
  { word: "kangaroo", action: "hop and bounce!" },
  { word: "lion", action: "roar and pounce!" },
  { word: "monkey", action: "swing, swing, swing!" },
  { word: "nest", action: "flap your wing!" },
  { word: "octopus", action: "wave around!" },
  { word: "pig", action: "roll on the ground!" },
  { word: "queen", action: "bow down low!" },
  { word: "robot", action: "beep, beep, go!" },
  { word: "sun", action: "spin around!" },
  { word: "tiger", action: "tiptoe, no sound!" },
  { word: "umbrella", action: "twirl it, hey!" },
  { word: "van", action: "drive away!" },
  { word: "worm", action: "wiggle, wow!" },
  { word: "fox", action: "take a bow!", hi: 2 }, // X -> "fox"
  { word: "yo-yo", action: "up and down!" },
  { word: "zebra", action: "zoom around!" },
];

/** Attach one color per letter (26 expected). */
export const withColors = (colors: string[]): LetterDef[] => {
  if (colors.length !== basicWords.length) throw new Error(`withColors: need ${basicWords.length} colors, got ${colors.length}`);
  return basicWords.map((w, i) => ({ ...w, color: colors[i] }));
};
