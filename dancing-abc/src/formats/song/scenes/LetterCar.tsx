// Letter line, "car" style: a small car in the letter's colour drives in from the right with the letter sitting in it
// (small), brakes on a pad at the right edge, and the letter hops out and grows to full size beside its word card. After
// the line it hops back in, the car turns round on the spot and drives off to the right.
// The car stays right of the letter (x 1535-1865) and below its shoulders, so the word card and picture are never covered;
// it carries its own colours, so it reads on any backdrop. Short lines shorten the way out, never the way in.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { clamp01, idle, REST, smooth, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const PAD_X = 1700; // where the car parks
const FAR = 700; // px the car starts (and ends) beyond the pad
const START = -0.7; // beat the car starts to drive in
const STOP = 0.4; // beat it has stopped
const HOP_AT = 0.45; // beat the letter hops out
const HOP_T = 0.55;
const RIDE_H = 250; // the letter's height while it rides
const SEAT = 92; // px above the ground that its feet are while it rides
const WHEEL_R = 38;

/** the car seen from the side facing left, standing at (x, y = ground); `face` 1 = left, -1 = right (passing 0 = turning round) */
const Car: React.FC<{ x: number; y: number; color: string; face: number; spin: number; tilt: number; front: boolean }> = ({ x, y, color, face, spin, tilt, front }) => {
  const dark = mix(color, "#2B2350", 0.45);
  const wheel = (cx: number) => (
    <g transform={`translate(${cx} ${-WHEEL_R}) rotate(${spin})`}>
      <circle r={WHEEL_R} fill="#3A3558" stroke="#FFFFFF" strokeWidth={6} />
      <circle r={WHEEL_R * 0.5} fill="#E8ECF4" />
      <line x1={-WHEEL_R * 0.5} y1={0} x2={WHEEL_R * 0.5} y2={0} stroke="#9AA3B8" strokeWidth={5} strokeLinecap="round" />
      <line x1={0} y1={-WHEEL_R * 0.5} x2={0} y2={WHEEL_R * 0.5} stroke="#9AA3B8" strokeWidth={5} strokeLinecap="round" />
    </g>
  );
  return (
    <svg width={400} height={230} viewBox="-200 -200 400 230" style={{ position: "absolute", left: x - 200, top: y - 200, overflow: "visible", scale: `${face} 1`, rotate: `${tilt}deg`, transformOrigin: "200px 200px" }}>
      {front ? (
        <>
          {/* the body in front of the seated letter, with a glass screen at the front */}
          <rect x={-155} y={-122} width={310} height={78} rx={30} fill={color} stroke="#FFFFFF" strokeWidth={7} />
          <rect x={-155} y={-70} width={310} height={26} rx={12} fill={dark} opacity={0.35} />
          <path d="M -118 -124 L -92 -176 L -62 -176 L -62 -124 Z" fill={lighten(color, 0.75)} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" opacity={0.92} />
          <circle cx={-134} cy={-96} r={15} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={4} />
          <circle cx={-139} cy={-95} r={7} fill="#2B2350" />
          <path d="M -146 -68 q 12 12 26 0" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
          <rect x={138} y={-96} width={14} height={20} rx={5} fill="#FF6B6B" />
          <circle cx={30} cy={-92} r={7} fill="#FFFFFF" opacity={0.85} />
        </>
      ) : (
        <>
          {/* parked: the whole car, the cabin a window in the letter's colour */}
          <rect x={-155} y={-122} width={310} height={78} rx={30} fill={color} stroke="#FFFFFF" strokeWidth={7} />
          <rect x={-155} y={-70} width={310} height={26} rx={12} fill={dark} opacity={0.35} />
          <path d="M -90 -124 L -60 -186 L 70 -186 L 100 -124 Z" fill={color} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
          <path d="M -72 -128 L -52 -172 L -8 -172 L -8 -128 Z" fill={lighten(color, 0.75)} />
          <path d="M 8 -128 L 8 -172 L 62 -172 L 84 -128 Z" fill={lighten(color, 0.75)} />
          <circle cx={-134} cy={-96} r={15} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={4} />
          <circle cx={-139} cy={-95} r={7} fill="#2B2350" />
          <path d="M -146 -68 q 12 12 26 0" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
          <rect x={138} y={-96} width={14} height={20} rx={5} fill="#FF6B6B" />
        </>
      )}
      {wheel(-88)}
      {wheel(88)}
    </svg>
  );
};

export const LetterCar: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const D = Math.min(1.5, Math.max(0.9, len - 1.3)); // beats the way out takes before the line ends
  const EXIT = len - D;
  const TAIL = D + 0.3; // …and until the car is off the frame
  const HOP_IN = EXIT + TAIL * 0.3;
  const TURN = HOP_IN + TAIL * 0.15;
  const GO = TURN + TAIL * 0.3;
  const sched: Sched = [
    [-9, "stand"],
    [HOP_AT - 0.05, "jump"],
    [HOP_AT + HOP_T, "stand"],
    [HOP_AT + HOP_T + 0.4, "wave"],
    [2.2, "action"],
  ];
  if (len > 5) for (let k = 3.2, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"], [HOP_IN + 0.4, "stand"]);

  // the car: driving in and braking, parked, turning round, driving off
  const arrive = clamp01((b - START) / (STOP - START));
  const drive = 1 - (1 - arrive) * (1 - arrive);
  const leave = clamp01((b - GO) / (len + 0.35 - GO));
  const carX = PAD_X + FAR * (1 - drive) + FAR * leave * leave * 1.2;
  let face = 1 - 2 * smooth((b - TURN) / (GO - TURN));
  if (face === 0) face = 0.001;
  const braking = b > STOP - 0.35 && b < STOP + 0.4 ? Math.sin(((b - (STOP - 0.35)) / 0.75) * Math.PI) : 0;
  const moving = (b < STOP && b > START) || b > GO;
  const bump = moving ? 5 * Math.abs(Math.sin(b * 11)) : 0;
  const spin = (face < 0 ? -1 : 1) * (carX / WHEEL_R) * 57.3;
  const tilt = (b < STOP + 0.4 ? -4.5 * braking : 0) * (face < 0 ? -1 : 1);

  // the letter: seated, hopping out, standing, hopping in
  const seatX = carX + 10 * (face < 0 ? -1 : 1);
  const seatY = FOOT_Y - SEAT - bump;
  const out = clamp01((b - HOP_AT) / HOP_T);
  const back = clamp01((b - HOP_IN) / (TURN - HOP_IN));
  let x: number;
  let foot: number;
  let height: number;
  let m: Motion;
  if (b < HOP_AT + HOP_T) {
    const u = smooth(out);
    x = seatX + (CHAR_X - seatX) * u;
    foot = seatY + (FOOT_Y - seatY) * u;
    height = RIDE_H + (CHAR_H - RIDE_H) * u;
    m = { ...REST, h: b < HOP_AT ? 0 : 140 * Math.sin(Math.PI * out) };
  } else if (b < HOP_IN) {
    x = CHAR_X;
    foot = FOOT_Y;
    height = CHAR_H;
    const w = wobble(b - HOP_AT - HOP_T, 0.12);
    m = { ...idle(b, 10), sx: 1 + w, sy: 1 - w };
  } else {
    const u = smooth(back);
    x = CHAR_X + (seatX - CHAR_X) * u;
    foot = FOOT_Y + (seatY - FOOT_Y) * u;
    height = CHAR_H + (RIDE_H - CHAR_H) * u;
    m = { ...REST, h: 140 * Math.sin(Math.PI * back) };
  }
  const settled = b >= HOP_AT + HOP_T && b < HOP_IN;
  const riding = b < HOP_AT + HOP_T * 0.5 || b > HOP_IN + (TURN - HOP_IN) * 0.5;
  const mv = sceneMove(settled ? shot.move : undefined, b, len, EXIT, shot.cues);
  const rot = settled ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 1.6) / 0.4) : 0;
  const actor = <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={foot} height={height} m={mv.on ? withMove(m, mv.out) : m} rot={rot + mv.out.rot} spin={mv.out.spin} />;

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      <Puff x={PAD_X - 170} y={FOOT_Y} t={b - STOP + 0.1} spread={90} />
      {riding ? (
        <>
          <Car x={carX} y={FOOT_Y - bump} color={L.color} face={face} spin={spin} tilt={tilt} front={false} />
          {actor}
          <Car x={carX} y={FOOT_Y - bump} color={L.color} face={face} spin={spin} tilt={tilt} front />
        </>
      ) : (
        <>
          <Car x={carX} y={FOOT_Y} color={L.color} face={face} spin={spin} tilt={tilt} front={false} />
          {actor}
        </>
      )}
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
