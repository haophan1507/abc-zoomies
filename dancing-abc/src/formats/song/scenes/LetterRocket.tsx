// Letter line, "rocket" style: a small rocket comes down from the top right with the letter riding on it and lands to the
// right of the spot; the letter hops off, grows to its full size beside its word card and does its moves. After the line it
// hops back on and the rocket blasts off, straight up out of the frame.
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

const PAD_X = 1700; // where the rocket stands
const RH = 330; // rocket height
const RW = 130;
const RIDE_H = 230; // the letter's height while riding
const START = -0.6; // beat the rocket starts to come down
const LAND = 0.5; // beat it touches down
const HOP_T = 0.6; // beats the hop on or off takes
const OFF_T = 1.2; // beats the blast-off takes

const Rocket: React.FC<{ x: number; y: number; color: string; fire: number; tilt: number }> = ({ x, y, color, fire, tilt }) => (
  <svg width={RW * 2.4} height={RH * 1.6} viewBox={`${-RW * 1.2} ${-RH} ${RW * 2.4} ${RH * 1.6}`} style={{ position: "absolute", left: x - RW * 1.2, top: y - RH, overflow: "visible", rotate: `${tilt}deg`, transformOrigin: `${RW * 1.2}px ${RH}px` }}>
    {fire > 0 ? (
      <>
        <path d={`M ${-RW * 0.28} 0 Q 0 ${RH * 0.55 * fire} ${RW * 0.28} 0 Z`} fill="#FF7A1A" stroke="#FFFFFF" strokeWidth={5} />
        <path d={`M ${-RW * 0.14} 0 Q 0 ${RH * 0.3 * fire} ${RW * 0.14} 0 Z`} fill="#FFE066" />
      </>
    ) : null}
    <path d={`M ${-RW * 0.5} -${RH * 0.12} L ${-RW * 0.95} 0 L ${-RW * 0.5} -${RH * 0.4} Z`} fill={color} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
    <path d={`M ${RW * 0.5} -${RH * 0.12} L ${RW * 0.95} 0 L ${RW * 0.5} -${RH * 0.4} Z`} fill={color} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
    <path d={`M ${-RW * 0.5} 0 L ${-RW * 0.5} -${RH * 0.55} Q ${-RW * 0.45} -${RH * 0.9} 0 -${RH} Q ${RW * 0.45} -${RH * 0.9} ${RW * 0.5} -${RH * 0.55} L ${RW * 0.5} 0 Z`} fill="#F4F6FA" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
    <path d={`M ${-RW * 0.5} -${RH * 0.55} Q ${-RW * 0.45} -${RH * 0.9} 0 -${RH} Q ${RW * 0.45} -${RH * 0.9} ${RW * 0.5} -${RH * 0.55} Z`} fill={color} />
    <circle cx={0} cy={-RH * 0.4} r={RW * 0.24} fill={lighten(color, 0.7)} stroke={color} strokeWidth={8} />
    <rect x={-RW * 0.5} y={-RH * 0.2} width={RW} height={RH * 0.06} fill={color} />
  </svg>
);

export const LetterRocket: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 1.9; // the letter hops back on the rocket
  const BACK = EXIT + HOP_T;
  const sched: Sched = [
    [-9, "jump"],
    [LAND + HOP_T, "stand"],
    [LAND + HOP_T + 0.5, "wave"],
    [2.2, "action"],
  ];
  if (len > 5) for (let k = 3.2, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"]);

  // the rocket: down from above to its pad, and straight up again after the hop back
  const down = clamp01((b - START) / (LAND - START));
  const up = clamp01((b - BACK) / OFF_T);
  const ry = FOOT_Y - (1 - down * down) * (FOOT_Y + RH + 80) - up * up * (FOOT_Y + RH + 160);
  const rx = PAD_X + Math.sin(b * 9) * 2 * (1 - down) + (up > 0 ? Math.sin(b * 40) * 3 : 0);
  const fire = (down < 1 ? 0.5 + 0.5 * Math.abs(Math.sin(b * 14)) : 0) + (b >= BACK ? 0.4 + 0.6 * Math.abs(Math.sin(b * 14)) : 0);
  const rocketGone = ry + RH * 0.6 < 0;

  // the letter: riding on top, hopping to its spot, riding again
  const sit = { x: PAD_X, y: ry - RH * 0.62 }; // standing on the nose cone
  const hopOut = clamp01((b - LAND) / HOP_T);
  const hopBack = clamp01((b - EXIT) / HOP_T);
  let x: number;
  let foot: number;
  let height: number;
  let m: Motion;
  if (b < LAND + HOP_T) {
    const u = smooth(hopOut);
    x = sit.x + (CHAR_X - sit.x) * u;
    foot = b < LAND ? sit.y : sit.y + (FOOT_Y - sit.y) * u;
    height = RIDE_H + (CHAR_H - RIDE_H) * u;
    m = { ...REST, h: b < LAND ? 0 : 150 * Math.sin(Math.PI * hopOut) };
  } else if (b < EXIT) {
    x = CHAR_X;
    foot = FOOT_Y;
    height = CHAR_H;
    const w = wobble(b - LAND - HOP_T, 0.12);
    m = { ...idle(b, 10), sx: 1 + w, sy: 1 - w };
  } else {
    const u = smooth(hopBack);
    x = CHAR_X + (sit.x - CHAR_X) * u;
    foot = FOOT_Y + (sit.y - FOOT_Y) * u;
    height = CHAR_H + (RIDE_H - CHAR_H) * u;
    m = { ...REST, h: 150 * Math.sin(Math.PI * hopBack) };
  }
  const settled = b >= LAND + HOP_T && b < EXIT;
  const mv = settled ? sceneMove(shot.move, b, len, EXIT, shot.cues) : sceneMove(undefined, b, len, EXIT, shot.cues);
  const rot = settled ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 1.4) / 0.4) : 0;
  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {!rocketGone ? <Rocket x={rx} y={ry} color={L.color} fire={fire} tilt={0} /> : null}
      <Puff x={PAD_X} y={FOOT_Y} t={b - LAND} spread={RH * 0.5} />
      <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={foot} height={height} m={mv.on ? withMove(m, mv.out) : m} rot={rot + mv.out.rot} spin={mv.out.spin} />
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
