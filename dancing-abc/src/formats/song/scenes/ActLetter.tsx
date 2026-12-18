// Letter line, "act" styles: the character stands centre stage, big, and acts out what its line sings
// ("A, A, apple, reach up high"). Three entrances share one scene. On a repeat of the letter, two friends copy the move.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { grow, SPARKLE_AT } from "../../../kit/motion";
import { moveAt, REST_MOVE, type MoveDef } from "../../../kit/moves";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { ACT_FOOT, ACT_H, ACT_X } from "../../../kit/stage";
import { actState, actTiming, followers, POP_AT, type Entrance } from "../../../kit/acts/actPlan";
import { ActProp } from "../../../kit/acts/ActProps";
import { ActText } from "../../../kit/acts/ActText";
import type { SceneProps } from "./registry";

const FRIEND_DX = 450;
const FRIEND_H = ACT_H * 0.55;
const FRIEND_FOOT = ACT_FOOT - 26; // a step behind the lead
const FRIEND_OPACITY = 0.85;

/** A friend copies the lead's move, except that it never runs away: a runner's friends bounce instead. */
const friendMove = (m: MoveDef): MoveDef => (m.kind === "run" ? { kind: "bounce" } : { ...m, prop: undefined });

const Act: React.FC<SceneProps & { entrance: Entrance }> = ({ shot, t: b, entrance }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const T = actTiming(len, shot.cues);
  // the line's own move (or one the options add) before the set's
  const move = shot.move ?? L.move;
  const s = actState(move, entrance, b, len, shot.cues);
  const runner = move?.kind === "run";
  const mid = ACT_FOOT - ACT_H * 0.5;
  // the whole stage shudders on a heavy landing
  const shakeY = s.shake ? s.shake * Math.sin(s.u * 40) : 0;

  return (
    <>
      <ActText i={i} b={b} exit={T.exitAt} word={shot.word ?? ""} hi={shot.hi} text={shot.text} actAt={T.actAt} />
      <div style={{ position: "absolute", inset: 0, translate: `0 ${shakeY.toFixed(1)}px` }}>
        {(shot.round ?? 0) > 0
          ? followers(i).map((f, k) => {
              const side = k === 0 ? -1 : 1;
              const out = move && s.u >= 0 && b < T.exitAt ? moveAt(friendMove(move), s.u, T.actLen) : REST_MOVE;
              const size = b < T.exitAt ? grow(b - 0.1 * k, 0.5) : grow(T.exitAt + 0.4 - b, 0.4);
              const look = poseAt(
                [
                  [-9, "stand"],
                  [T.actAt, "jump"],
                ],
                b,
              );
              return (
                <Actor
                  key={f}
                  upper={letters[f].upper}
                  look={look}
                  x={ACT_X + side * FRIEND_DX + out.dx * 0.5}
                  footY={FRIEND_FOOT}
                  height={FRIEND_H}
                  m={{ ...out.m, h: out.m.h * 0.55, scale: size.scale }}
                  rot={out.rot}
                  spin={out.spin}
                  opacity={FRIEND_OPACITY}
                />
              );
            })
          : null}
        {entrance === "drop" ? <Puff x={ACT_X} y={ACT_FOOT} t={b} spread={ACT_H * 0.55} /> : null}
        <Actor upper={L.upper} look={s.pose} x={s.x} footY={ACT_FOOT} height={ACT_H} m={s.m} rot={s.rot} spin={s.spin} />
        {move?.prop ? <ActProp kind={move.prop} x={ACT_X} footY={ACT_FOOT} height={ACT_H} u={s.u} len={T.actLen} out={s.out} color={L.color} /> : null}
      </div>
      {entrance === "pop" ? <Sparkle x={ACT_X} y={mid} t={b - POP_AT} color={L.color} size={300} /> : null}
      {runner ? null : <Sparkle x={ACT_X} y={mid - 260} t={b - T.exitAt - SPARKLE_AT} color={L.color} size={240} />}
    </>
  );
};

export const ActDrop: React.FC<SceneProps> = (p) => <Act {...p} entrance="drop" />;
export const ActRun: React.FC<SceneProps> = (p) => <Act {...p} entrance="run" />;
export const ActPop: React.FC<SceneProps> = (p) => <Act {...p} entrance="pop" />;
