// Intro, "run by" style: a line of letters (A, B, C … as many as the intro has time for) runs across the floor from left
// to right, nose to tail, while the set's title drops in letter by letter above them; on a long intro the three friends
// then drop in, wave and spring away. The title flies up as the intro ends.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const RUN_H = 240;
const GAP = 180; // px nose to tail
const OFF = 200; // px past the frame edge that a runner is gone
const CAST_X = [560, 960, 1360];
const CAST_H = 330;
/** an intro at least this long has the friends' turn after the run */
const WITH_CAST = 8;

export const IntroRunBy: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { letters, set } = useSet();
  const len = shot.beats;
  const cast = len >= WITH_CAST;
  const runEnd = cast ? len * 0.55 : len - 0.6;
  const runLen = runEnd - 0.2;
  // about two runners a beat: a short intro sends a short line, so nobody has to rush
  const n = Math.max(5, Math.min(26, Math.floor(runLen * 2.2)));
  const span = W + 2 * OFF + (n - 1) * GAP;
  const v = span / runLen;
  return (
    <>
      {Array.from({ length: n }, (_, k) => {
        // the row reads A, B, C left to right: the last one leads
        const along = v * (beat - 0.2) - (n - 1 - k) * GAP - OFF;
        if (along < -OFF || along > W + OFF) return null;
        const step = beat * 2 + k * 0.37;
        const m: Motion = { ...REST, h: 34 * Math.abs(Math.sin(Math.PI * step)) };
        return <Actor key={k} upper={letters[k].upper} look={still("lean")} x={along} footY={FOOT_Y} height={RUN_H} m={m} rot={8 + 2 * Math.sin(Math.PI * step)} />;
      })}

      {cast
        ? set.texts.introCast.map((u, k) => {
            const x = CAST_X[k];
            const start = runEnd + 0.1 + k * 0.3;
            const t = beat - start;
            if (t < 0) return null;
            const exit = len - 1.6 + k * 0.15;
            const te = beat - exit;
            let m: Motion;
            if (te >= 0) m = leave(te, 220);
            else if (t < DROP_TOTAL) m = drop(t, 950);
            else m = idle(beat, 10);
            const look = poseAt(
              [
                [-9, "jump"],
                [start + FALL - 0.05, "stand"],
                [start + DROP_TOTAL + 0.3, "wave"],
                [exit + 0.1, "jump"],
              ],
              beat,
            );
            return (
              <React.Fragment key={u}>
                <Puff x={x} y={FOOT_Y} t={t - FALL} spread={180} />
                <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && t > DROP_TOTAL ? Math.sin(beat * Math.PI + k) * 3 * smooth(t - DROP_TOTAL) : 0} />
                <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={letters[u.charCodeAt(0) - 65].color} size={180} />
              </React.Fragment>
            );
          })
        : null}

      {/* the title fills in while the line runs by */}
      <DropTitle b={beat} len={len} from={0.3} step={Math.min(0.25, (runEnd * 0.6) / Math.max(1, set.title.length))} />
    </>
  );
};
