// Letter line, "pop" style: the big "Aa" shows first, the character pops out of a burst of stars, and shrinks away.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { grow, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/Chorus";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import type { SceneProps } from "./registry";

const TEXT_LEAD = 0.3; // the "Aa" is this many beats ahead of the bar
const POP_AT = 0.3;
const POP_T = 0.6;

export const LetterPop: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 0.75;
  const sched: Sched = [
    [-9, "jump"],
    [POP_AT + POP_T, "stand"],
    [1.3, "wave"],
    [2.3, "action"],
  ];
  if (len > 4) for (let k = 3.3, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  let m: Motion;
  if (b >= EXIT) m = grow(EXIT + 0.5 - b, 0.5);
  else if (b < POP_AT + POP_T) m = grow(b - POP_AT, POP_T);
  else m = idle(b, 10);
  const rot = b > 1 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 1) / 0.4) : 0;
  const mid = FOOT_Y - CHAR_H * 0.5;
  const mv = sceneMove(shot.move, b, len, EXIT, shot.cues);
  return (
    <>
      <LetterText i={i} b={b + TEXT_LEAD} exit={EXIT + TEXT_LEAD} word={shot.word ?? ""} hi={shot.hi} />
      <Actor upper={L.upper} look={poseAt(sched, b)} x={CHAR_X + mv.out.dx} footY={FOOT_Y} height={CHAR_H} m={mv.on ? withMove(m, mv.out) : m} rot={rot + mv.out.rot} spin={mv.out.spin} />
      {shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
      <Sparkle x={CHAR_X} y={mid} t={b - POP_AT} color={L.color} size={300} />
      <Sparkle x={CHAR_X} y={mid} t={b - EXIT - 0.2} color={L.color} size={240} />
    </>
  );
};
