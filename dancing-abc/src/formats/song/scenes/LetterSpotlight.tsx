// Letter line, "spotlight" style: the stage goes a little dim and a soft spotlight comes on; the letter walks in from the
// right edge with the light following it, stops beside its word card, does its moves in the light, and walks off again as
// the light fades and the stage brightens. The "Aa" and the word card stay in full light.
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

const LEAD = 0.5; // beats before the bar that the walk begins
const OFF = 320; // px past the frame edge
const DIM = 0.3; // how dark the stage goes

export const LetterSpotlight: React.FC<SceneProps> = ({ shot, t: b }) => {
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
  else if (b + LEAD < RUN_T) ({ dx, m, lean } = runIn(b + LEAD, W - CHAR_X + OFF));
  else m = idle(b, 10);
  const sway = b > 0.7 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 0.7) / 0.4) : 0;
  const mv = sceneMove(shot.move, b, len, EXIT, shot.cues);
  const on = smooth((b + 0.7) / 0.5) * (1 - smooth((b - EXIT - 0.3) / 0.6));
  const sx = CHAR_X + dx + mv.out.dx;
  const beam = 150 + CHAR_H * 0.45; // half the width of the pool of light on the floor
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: `rgba(10,10,40,${DIM * on})` }} />
      {on > 0.01 ? (
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: on }}>
          <defs>
            <linearGradient id="spot-cone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.1" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <polygon points={`${sx - 70},-20 ${sx + 70},-20 ${sx + beam},${FOOT_Y + 20} ${sx - beam},${FOOT_Y + 20}`} fill="url(#spot-cone)" />
          <ellipse cx={sx} cy={FOOT_Y + 10} rx={beam} ry={34} fill="rgba(255,255,255,0.45)" />
        </svg>
      ) : null}
      <LetterText i={i} b={b} exit={EXIT + 0.25} word={shot.word ?? ""} hi={shot.hi} />
      <Actor upper={String.fromCharCode(65 + i)} look={poseAt(sched, b)} x={sx} footY={FOOT_Y} height={CHAR_H} m={mv.on ? withMove(m, mv.out) : m} rot={lean + sway + mv.out.rot} spin={mv.out.spin} />
      {shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={letters[i].color} /> : null}
    </>
  );
};
