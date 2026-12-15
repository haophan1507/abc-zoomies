// Letter line, "slide" style: the letter runs in from the left, does its moves, and runs off to the right.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { idle, runIn, runOut, RUN_T, smooth, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/Chorus";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const LEAD = 0.5; // beats before the bar that the run begins
const OFF = 320; // px past the frame edge

export const LetterSlide: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const len = shot.beats;
  const EXIT = len - 1;
  const sched: Sched = [
    [-9, "lean"],
    [RUN_T - LEAD, "stand"],
    [1, "wave"],
    [2, "action"],
  ];
  if (len > 4) for (let k = 3, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "lean"]);
  let dx = 0;
  let lean = 0;
  let m: Motion;
  if (b >= EXIT) ({ dx, m, lean } = runOut(b - EXIT, W - CHAR_X + OFF));
  else if (b + LEAD < RUN_T) ({ dx, m, lean } = runIn(b + LEAD, -(CHAR_X + OFF)));
  else m = idle(b, 10);
  const sway = b > 0.7 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 0.7) / 0.4) : 0;
  const mv = sceneMove(shot.move, b, len, EXIT, shot.cues);
  return (
    <>
      <LetterText i={i} b={b} exit={EXIT + 0.25} word={shot.word ?? ""} hi={shot.hi} />
      <Actor upper={String.fromCharCode(65 + i)} look={poseAt(sched, b)} x={CHAR_X + dx + mv.out.dx} footY={FOOT_Y} height={CHAR_H} m={mv.on ? withMove(m, mv.out) : m} rot={lean + sway + mv.out.rot} spin={mv.out.spin} />
      {shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={letters[i].color} /> : null}
    </>
  );
};
