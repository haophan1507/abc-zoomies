// Letter line, "umbrella" style: the letter floats down from above holding a big open umbrella in its colour, swaying a
// little, and lands beside its word card; the umbrella folds up and is held at its side. After the line the umbrella opens
// again and the letter floats up and away.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { clamp01, idle, REST, smooth, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const START = -0.8; // beat the letter starts to float down
const LAND = 0.9; // beat it touches down
const FOLD = 0.5; // beats the umbrella takes to fold
const UP_T = 1.3; // beats the float away takes
const UR = 210; // umbrella radius when open

/** an umbrella with its pole from the hand (hx, hy) up at `lean` degrees; open 1 = wide, 0 = folded */
const Umbrella: React.FC<{ hx: number; hy: number; lean: number; open: number; color: string; pole: number }> = ({ hx, hy, lean, open, color, pole }) => {
  const rx = UR * (0.14 + 0.86 * open);
  return (
    <svg width={1} height={1} style={{ position: "absolute", left: hx, top: hy, overflow: "visible", rotate: `${lean}deg`, transformOrigin: "0 0" }}>
      <line x1={0} y1={30} x2={0} y2={-pole} stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
      <path d={`M 0 30 q 0 28 -26 28`} fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
      <g transform={`translate(0 ${-pole})`}>
        <path d={`M ${-rx} 0 A ${rx} ${UR * 0.62} 0 0 1 ${rx} 0 Q ${rx * 0.5} -26 0 0 Q ${-rx * 0.5} -26 ${-rx} 0 Z`} fill={color} stroke="#FFFFFF" strokeWidth={9} strokeLinejoin="round" />
        <path d={`M ${-rx * 0.45} -${UR * 0.1} A ${rx * 0.5} ${UR * 0.6} 0 0 1 ${rx * 0.45} -${UR * 0.1}`} fill="none" stroke={lighten(color, 0.55)} strokeWidth={10} opacity={0.7} />
        <line x1={0} y1={0} x2={0} y2={-UR * 0.62} stroke="#FFFFFF" strokeWidth={7} opacity={0.8} />
        <circle cx={0} cy={-UR * 0.62 - 6} r={9} fill="#FFFFFF" />
      </g>
    </svg>
  );
};

export const LetterUmbrella: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 1.4; // the umbrella opens again
  const sched: Sched = [
    [-9, "jump"],
    [LAND - 0.05, "stand"],
    [LAND + 0.5, "wave"],
    [2.2, "action"],
  ];
  if (len > 4) for (let k = 3.2, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT + 0.2, "jump"]);

  // coming down: slowly, swaying; going up: slowly at first
  const fall = clamp01((b - START) / (LAND - START));
  const rise = clamp01((b - EXIT - 0.2) / UP_T);
  const drift = (1 - smooth(fall)) * Math.sin(b * 3.2) * 70 + smooth(rise) * Math.sin(b * 3.2) * 50;
  const lift = (1 - smooth(fall)) * (FOOT_Y + CHAR_H + 120) + rise * rise * (FOOT_Y + CHAR_H + 200);
  const settled = b >= LAND && b < EXIT;
  let m: Motion;
  if (!settled) m = { ...REST, h: lift };
  else {
    const w = wobble(b - LAND, 0.14);
    m = { ...idle(b - LAND, 10), sx: 1 + w, sy: 1 - w };
  }
  const lean = (b < LAND ? -Math.cos(b * 3.2) * 6 * (1 - smooth(fall)) : 0) + (b >= EXIT ? Math.cos(b * 3.2) * 5 * smooth(rise * 3) : 0);
  const open = b < LAND ? 1 : b < EXIT ? 1 - smooth((b - LAND) / FOLD) : smooth((b - EXIT) / FOLD);
  const mv = sceneMove(settled ? shot.move : undefined, b, len, EXIT, shot.cues);
  const x = CHAR_X + drift;
  // the pole: above the head when open (the hand is raised), at the side when folded
  const handX = x + (1 - open) * 150;
  const handY = FOOT_Y - m.h - CHAR_H * (0.42 + 0.51 * open);
  const poleLen = 110 + 150 * (1 - open);
  const foldLean = 22 * (1 - open);
  const front = open < 0.5; // folded, it is held in front of the body's side
  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      <Puff x={CHAR_X} y={FOOT_Y} t={b - LAND} spread={CHAR_H * 0.5} />
      {front ? null : <Umbrella hx={handX} hy={handY} lean={lean} open={open} color={L.color} pole={poleLen} />}
      <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={FOOT_Y} height={CHAR_H} m={mv.on ? withMove(m, mv.out) : m} rot={lean + mv.out.rot} spin={mv.out.spin} />
      {front ? <Umbrella hx={handX + mv.out.dx} hy={handY} lean={lean + foldLean} open={open} color={L.color} pole={poleLen} /> : null}
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
