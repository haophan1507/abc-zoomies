// Per-letter content for the Zoomies ABC video (song "Zoom, zoom, A-B-C").
import meta from "../../public/zoomies/meta.json";

export const POSES = ["stand", "wave", "jump", "lean", "spin", "action"] as const;
export type PoseName = (typeof POSES)[number];
export type PoseInfo = { file: string; w: number; h: number; comX: number };

const META = meta as Record<string, Record<PoseName, PoseInfo>>;

export type LetterInfo = {
  upper: string;
  lower: string;
  /** Word as sung in the song */
  word: string;
  /** Index of the letter's sound inside the word (X -> "fox" ends in x) */
  hi: number;
  /** Action line from the lyrics */
  action: string;
  /** Main body color of the character (text fill, glow) */
  color: string;
};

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

export const LETTERS: LetterInfo[] = ROWS.map(([word, action, color], i) => {
  const upper = String.fromCharCode(65 + i);
  const lower = upper.toLowerCase();
  return { upper, lower, word, hi: Math.max(0, word.indexOf(lower)), action, color };
});

/** True when the cut pose images exist for this letter (U and Z are still missing). */
export const hasArt = (upper: string) => Boolean(META[upper]);

export const poseOf = (upper: string, pose: PoseName): PoseInfo => META[upper][pose];

/** Scale so the standing pose of every letter has the same height on screen. */
export const scaleFor = (upper: string, targetHeight: number) => targetHeight / poseOf(upper, "stand").h;

// ---------- timeline (beats, 100 BPM, 1 bar = 4 beats) ----------
// Letters come in the classic alphabet-song groups. Each group first dances together
// (GROUP_BEATS), then its letters take the stage one bar each.
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
export const GROUPS: number[][] = [range(0, 6), range(7, 15), range(16, 21), range(22, 25)]; // A-G | H-P | Q-V | W-Z
export const BEATS_PER_LETTER = 4;
const INTRO_BEATS = 8;
const GROUP_BEATS = 16;

const groupStarts: number[] = [];
const starts: number[] = [];
let cursor = INTRO_BEATS;
for (const g of GROUPS) {
  groupStarts.push(cursor);
  cursor += GROUP_BEATS;
  for (const i of g) {
    starts[i] = cursor;
    cursor += BEATS_PER_LETTER;
  }
}

export const SEC = {
  intro: 0,
  /** beat where each group's dance starts */
  groups: groupStarts,
  firstLetter: starts[0],
  /** all 26 dance together, then say goodbye */
  finalChorus: cursor,
  /** beats from finalChorus to the end of the video */
  finaleBeats: 22,
};
export const GROUP_LEN = GROUP_BEATS;
/** Total timeline length in beats */
export const TOTAL_BEATS = SEC.finalChorus + SEC.finaleBeats;

export const letterStart = (i: number) => starts[i];

export const CHORUS_LINES = ["Zoom, zoom, A-B-C,", "Say it, move it, follow me!", "Zoom, zoom, A to Z,", "Zoomies sing it, you and me!"];
export const FINAL_LINES = ["Now we know our A-B-Cs,", "Every letter, every sound!", "Zoom, zoom, A to Z,", "Come back soon and zoom with me!"];
