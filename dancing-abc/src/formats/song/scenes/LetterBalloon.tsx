// Letter line, "balloon" style: the letter floats in from the right hanging under a balloon of its colour, touches down
// beside its word card and dances with the balloon bobbing on its string, then the balloon lifts it away to the right.
// The balloon stays below the letter strip and right of the words; it only crosses the strip's last slots on the way out.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { idle, REST, smooth, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { CHAR_H, CHAR_X, FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/Chorus";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import type { SceneProps } from "./registry";

const LAND = 0.9; // beat the letter touches down
const FLY = 1.4; // beats the flight in takes (it starts LAND - FLY, while the line before ends)
const AWAY = 1.1; // beats the flight out takes, ending just after the line
const FROM_X = 960; // px right of its spot that the flight starts and ends
const FROM_UP = 130; // px above the floor that it flies at
const BALLOON_W = 170;
const BALLOON_H = 205;
const STRING = 60; // px from the top of the head to the knot (the balloon then stays under the strip)

/** a balloon whose knot is at (x, y): a round body of `color`, a shine, a knot */
const Balloon: React.FC<{ x: number; y: number; color: string; tilt: number }> = ({ x, y, color, tilt }) => (
  <svg
    width={BALLOON_W}
    height={BALLOON_H + 16}
    viewBox={`0 0 ${BALLOON_W} ${BALLOON_H + 16}`}
    style={{ position: "absolute", left: x - BALLOON_W / 2, top: y - BALLOON_H - 10, rotate: `${tilt}deg`, transformOrigin: `${BALLOON_W / 2}px ${BALLOON_H + 10}px`, overflow: "visible" }}
  >
    <ellipse cx={BALLOON_W / 2} cy={BALLOON_H / 2} rx={BALLOON_W / 2 - 4} ry={BALLOON_H / 2 - 4} fill={color} stroke="#FFFFFF" strokeWidth={6} />
    <ellipse cx={BALLOON_W * 0.34} cy={BALLOON_H * 0.3} rx={BALLOON_W * 0.1} ry={BALLOON_H * 0.14} fill={lighten(color, 0.6)} opacity={0.9} transform={`rotate(-20 ${BALLOON_W * 0.34} ${BALLOON_H * 0.3})`} />
    <path d={`M${BALLOON_W / 2 - 12} ${BALLOON_H + 8} L${BALLOON_W / 2} ${BALLOON_H - 6} L${BALLOON_W / 2 + 12} ${BALLOON_H + 8} Z`} fill={color} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
  </svg>
);

export const LetterBalloon: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { set, letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 0.75; // beat the balloon starts to lift it away
  const sched: Sched = [
    [-9, "jump"],
    [LAND - 0.05, "stand"],
    [LAND + 0.6, "wave"],
    [2, "action"],
  ];
  if (len > 4) for (let k = 3, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"]);

  // where the feet are: flying in on a gentle curve, on the floor, flying out
  let dx = 0;
  let up = 0;
  let m: Motion;
  let tilt = 0;
  if (b < LAND) {
    const u = 1 - smooth((b - (LAND - FLY)) / FLY);
    dx = FROM_X * u;
    up = FROM_UP * u * u + 14 * Math.sin(b * Math.PI) * u;
    m = REST;
    tilt = -8 * u;
  } else if (b < EXIT) {
    const w = wobble(b - LAND, 0.12);
    m = { ...idle(b, 8), sx: 1 + w, sy: 1 - w };
  } else {
    const u = smooth((b - EXIT) / AWAY);
    dx = FROM_X * u * 1.2;
    up = FROM_UP * 2 * u * u;
    m = REST;
    tilt = 10 * u;
  }
  // a move (if any) while it stands on the floor; the balloon follows the head
  const mv = sceneMove(shot.move, b, len, EXIT, shot.cues);
  if (mv.on) m = withMove(m, mv.out);
  const rot = (b > LAND + 0.3 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - LAND - 0.3) / 0.4) : tilt * 0.6) + mv.out.rot;
  const x = CHAR_X + dx + mv.out.dx;
  // in the air the shadow stays on the floor: the flight is a lift
  const lift = { ...m, h: m.h + up };
  const head = FOOT_Y - lift.h - CHAR_H * m.sy;
  // the balloon floats over the head and sways a beat behind the letter
  const knotX = x + Math.sin((b - 0.5) * Math.PI * 0.5) * 18 - tilt * 2;
  const knotY = head - STRING + Math.sin(b * Math.PI) * 6;
  const hand = { x: x + rot * 2, y: head + CHAR_H * 0.04 };

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      <Puff x={CHAR_X} y={FOOT_Y} t={b - LAND} spread={CHAR_H * 0.5} />
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <path
          d={`M${hand.x} ${hand.y} Q ${(hand.x + knotX) / 2 + 14} ${(hand.y + knotY) / 2} ${knotX} ${knotY}`}
          fill="none"
          stroke={rgba(set.palette.ink, 0.55)}
          strokeWidth={4}
          strokeLinecap="round"
        />
      </svg>
      <Balloon x={knotX} y={knotY} color={L.color} tilt={tilt + Math.sin(b * Math.PI * 0.5) * 4} />
      <Actor upper={L.upper} look={poseAt(sched, b)} x={x} footY={FOOT_Y} height={CHAR_H} m={lift} rot={rot} spin={mv.out.spin} />
      {shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
