// Per-letter content for the Sprout ABC video: example word, colors, pose images.
import meta from "../../public/letters/actions/meta.json";

export const POSES = ["stand", "blink", "wink", "jump", "spin", "wave"] as const;
export type PoseName = (typeof POSES)[number];
export type PoseInfo = { file: string; w: number; h: number; comX: number };

const META = meta as Record<string, Record<PoseName, PoseInfo>>;

/** Which action sheet to use per letter ("J2" = the glossier, clearer J). */
export const SHEET: Record<string, string> = { J: "J" };

export type LetterInfo = {
  upper: string;
  lower: string;
  /** Example word shown under the big letter. Edit freely. */
  word: string;
  /** Main body color (text fill, glow) */
  color: string;
};

export const LETTERS: LetterInfo[] = [
  ["Apple", "#FF6B5B"],
  ["Ball", "#F5B700"],
  ["Cat", "#3FBF86"],
  ["Dog", "#4FA3EA"],
  ["Egg", "#9C7FE0"],
  ["Fish", "#FF6FAE"],
  ["Grapes", "#F2A20C"],
  ["Hat", "#3E9E80"],
  ["Ice cream", "#FF8FB0"],
  ["Juice", "#6DBE45"],
  ["Kite", "#5AAEF0"],
  ["Leaf", "#9A7BDA"],
  ["Moon", "#FF6FAE"],
  ["Nest", "#FF8C2E"],
  ["Orange", "#FF7A2E"],
  ["Pig", "#FF8FA8"],
  ["Queen", "#F2B705"],
  ["Rainbow", "#E8548A"],
  ["Sun", "#F5B700"],
  ["Tree", "#5E9E3C"],
  ["Umbrella", "#9576D6"],
  ["Van", "#EF4A43"],
  ["Water", "#3DAAE8"],
  ["Xmas tree", "#2F7A47"],
  ["Yarn", "#C23A7A"],
  ["Zebra", "#3A3A46"],
].map(([word, color], i) => ({
  upper: String.fromCharCode(65 + i),
  lower: String.fromCharCode(97 + i),
  word,
  color,
}));

export const poseOf = (upper: string, pose: PoseName): PoseInfo =>
  META[SHEET[upper] ?? upper][pose];

/** Scale so the standing pose of every letter has the same height on screen. */
export const scaleFor = (upper: string, targetHeight: number) =>
  targetHeight / poseOf(upper, "stand").h;
