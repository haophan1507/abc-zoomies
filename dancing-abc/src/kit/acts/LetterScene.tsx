// One letter on stage: drops in, shows "Aa" + its word, waves, does its move, springs away.
import React from "react";
import { Actor } from "../characters/Character";
import { Puff } from "../fx/Puff";
import { Sparkle } from "../fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, smooth, SPARKLE_AT, type Motion } from "../motion";
import { poseAt, type Sched } from "../poses";
import { useSet } from "../SetContext";
import { CHAR_H, CHAR_X, FOOT_Y } from "../stage";
import { LetterText } from "./LetterText";
import { DANCE } from "./Chorus";

/** Pose plan for a letter bar of `len` beats that leaves the stage at `exit`. */
export const letterSched = (len: number, exit: number): Sched => {
  const s: Sched = [
    [-9, "jump"],
    [FALL - 0.05, "stand"],
    [1, "wave"],
    [2, "action"],
  ];
  // longer bars keep dancing instead of freezing on the action pose
  if (len > 4) for (let b = 3, j = 0; b < exit; b += 2, j++) s.push([b, DANCE[j % DANCE.length]]);
  s.push([exit + 0.1, "jump"]);
  return s;
};

/** i = letter index, b = beats since the bar started, len = bar length in beats. */
/** word / hi: the word card of a song line (default: the set's own word; "" hides the card). */
export const LetterScene: React.FC<{ i: number; b: number; len: number; word?: string; hi?: number }> = ({ i, b, len, word: songWord, hi: songHi }) => {
  const { letters } = useSet();
  const L = letters[i];
  const EXIT = len - 0.75; // beat inside the bar where the letter springs away
  const tDrop = b + FALL;
  let m: Motion;
  if (b >= EXIT) m = leave(b - EXIT, 260);
  else if (tDrop < DROP_TOTAL) m = drop(tDrop, 950);
  else m = idle(b, 10);
  const look = poseAt(letterSched(len, EXIT), b);
  const rot = b > 0.7 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 0.7) / 0.4) : 0;

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={songWord} hi={songHi} />

      <Puff x={CHAR_X} y={FOOT_Y} t={b} spread={CHAR_H * 0.55} />
      <Actor upper={L.upper} look={look} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} m={m} rot={rot} />
      <Sparkle x={CHAR_X} y={FOOT_Y - 260 - CHAR_H * 0.5} t={b - EXIT - SPARKLE_AT} color={L.color} size={240} />
    </>
  );
};
