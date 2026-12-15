// Group line, "conga" style: the letters come in from the right edge in one long line, A at the head, snaking up and down
// as they go, each hopping and kicking in turn along the line; once the whole line is on screen it keeps snaking and
// dancing in place, and as the line ends it winds off to the left. Up to 13 letters a snake: more are two snakes, one
// above the other, both in A to Z order from the left.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_SNAKE = 13;
const IN_T = 2.4; // beats the line takes to come in
const OUT_T = 2.2; // and to go out

export const GroupConga: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const { ids, beats: len } = shot;
  const sizes = rowSizes(ids.length, PER_SNAKE);
  const places = rowPlaces(ids.length, PER_SNAKE);
  const most = Math.max(...sizes);
  const gap = Math.min(250, 1600 / most);
  const two = sizes.length > 1;
  const h = two ? Math.min(165, gap * 1.3) : Math.min(260, gap * 1.3);
  const feet = two ? [560, 930] : [850];
  const amp = two ? 40 : 90;
  const exitAt = len - OUT_T - 0.3;
  const inU = smooth((c + 0.3) / IN_T);
  const outU = smooth((c - exitAt) / OUT_T);
  // the whole line is shifted: from the right edge in, and off the left edge out
  const span = (most - 1) * gap;
  const shift = (W + span * 0.5 + 200) * (1 - inU) - (W + span * 0.5 + 200) * outU;
  const settled = IN_T - 0.3;
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(settled / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  return (
    <>
      {ids.map((i, k) => {
        const p = places[k];
        const L = letters[i];
        const x0 = W / 2 + (p.col - (p.per - 1) / 2) * gap;
        const x = x0 + shift;
        if (x < -200 || x > W + 200) return null;
        // the snake's wave travels along the line as it moves
        const wave = Math.sin((x / 320) * Math.PI + c * 1.6 + p.row * 1.5);
        const foot = feet[p.row] + amp * wave;
        const slope = Math.cos((x / 320) * Math.PI + c * 1.6 + p.row * 1.5) * amp * (Math.PI / 320);
        // a hop for each letter in turn along the line, once a beat
        const hop = Math.abs(Math.sin(Math.PI * (c - p.col * 0.18)));
        const moving = inU < 1 || outU > 0;
        const m: Motion = { ...idle(c + k * 0.12, 6), h: 46 * hop * (moving ? 1 : 0.55) };
        const look = moving ? still(hop > 0.5 ? "jump" : "stand") : poseAt(sched, c);
        return (
          <React.Fragment key={L.upper}>
            <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} rot={Math.atan(slope) * -18 + Math.sin(c * Math.PI + k) * 3} />
          </React.Fragment>
        );
      })}
    </>
  );
};
