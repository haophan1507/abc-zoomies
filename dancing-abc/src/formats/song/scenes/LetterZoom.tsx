// Letter line, "far" style: the letter starts as a tiny dot far away, runs towards us in little hops, growing all the
// way, and stops big beside its word card on the beat. It dances, then turns back and runs off into the distance,
// getting smaller until it is gone.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { idle, REST, smooth, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import type { SceneProps } from "./registry";

const VX = 1560; // the far point the letter comes from and goes back to
const VY = 600;
const FAR = 14; // how many times smaller it is there
const START = -0.5;
const LAND = 0.9;
const AWAY = 1.05; // beats the run back takes, ending just after the line

/** where the feet are and how big the letter is, z = how far (1 = on its spot) */
const at = (z: number) => ({ x: VX + (CHAR_X - VX) / z, y: VY + (FOOT_Y - VY) / z, s: 1 / z });

export const LetterZoom: React.FC<SceneProps> = ({ shot, t: b }) => {
  const i = shot.letter ?? 0;
  const len = shot.beats;
  const EXIT = len - 0.75;
  const sched: Sched = [
    [-9, "lean"],
    [LAND - 0.05, "stand"],
    [LAND + 0.5, "wave"],
    [2, "action"],
  ];
  if (len > 4) for (let k = 3, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"]);

  let z = 1;
  let m: Motion;
  if (b < LAND) {
    // coming closer: the distance shrinks evenly, so it seems to speed up as it nears
    const u = smooth((b - START) / (LAND - START));
    z = FAR - (FAR - 1) * u;
    // the dot fades up from nothing rather than popping in
    m = { ...REST, h: 70 * Math.abs(Math.sin(Math.PI * 2 * b)) * (1 - smooth((b - LAND + 0.3) / 0.3)), scale: smooth((b - START) / 0.3) };
  } else if (b < EXIT) {
    const w = wobble(b - LAND, 0.12);
    m = { ...idle(b, 10), sx: 1 + w, sy: 1 - w };
  } else {
    const u = (b - EXIT) / AWAY;
    z = 1 + (FAR - 1) * Math.min(1, u * u);
    m = { ...REST, h: 70 * Math.abs(Math.sin(Math.PI * 2 * b)) * smooth(u / 0.25), scale: 1 - smooth((u - 0.7) / 0.3) };
  }
  if (m.scale <= 0.01) return <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />;
  const p = at(z);
  const rot = b > LAND + 0.3 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - LAND - 0.3) / 0.4) : 0;
  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      <Puff x={CHAR_X} y={FOOT_Y} t={b - LAND} spread={CHAR_H * 0.5} />
      <Actor upper={String.fromCharCode(65 + i)} look={poseAt(sched, b)} x={p.x} footY={p.y} height={CHAR_H * p.s} m={{ ...m, h: m.h * p.s }} rot={rot} />
    </>
  );
};
