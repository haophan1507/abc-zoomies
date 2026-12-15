// Last line of the song, "groups" style: the alphabet comes on in three groups, A–I, J–R and S–Z, a row at a time;
// each row lands and waves hello together with a hop, then all 26 dance, the rows wave again in turn, and the goodbye
// pops. Nobody leaves: the last picture holds everyone.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { drop, DROP_TOTAL, FALL, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { DANCE } from "../../../kit/acts/danceOrder";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const ROWS = [
  [0, 9],
  [9, 18],
  [18, 26],
];
const STEP = 0.07; // beats between neighbours landing
const HELLO_T = 1; // beats a hello hop lasts

export const FinaleGroups: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  // the three rows come on evenly before the goodbye, at most two beats apart
  const gap = Math.max(0.8, Math.min(2, (bye - 1.6) / 3));
  const rowAt = (r: number) => r * gap;
  const helloAt = (r: number) => Math.ceil(rowAt(r) + 8 * STEP + DROP_TOTAL); // on the first beat after the row is down
  const allDown = helloAt(2) + HELLO_T;
  // a second round of hellos, a row every two beats, when the line has room before the goodbye
  const again = (r: number) => Math.ceil(allDown / 2) * 2 + 2 + r * 2;
  const hasAgain = again(2) + HELLO_T < bye;
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(allDown / 2) * 2, j = 0; b < 400; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  return (
    <>
      {IDS.map((i) => {
        const r = i < 9 ? 0 : i < 18 ? 1 : 2;
        const k = i - ROWS[r][0];
        const L = letters[i];
        const home = finHomes[i];
        const t = c - rowAt(r) - k * STEP;
        if (t < 0) return null;
        let m: Motion;
        let look: Look;
        const hello = [helloAt(r), ...(hasAgain ? [again(r)] : [])].map((at) => (c - at - k * 0.04) / HELLO_T).find((u) => u > 0 && u < 1);
        if (t < DROP_TOTAL) {
          m = drop(t, 650);
          look = still(t < FALL ? "jump" : "stand");
        } else {
          m = idle(c + k * 0.15, 7);
          look = poseAt(sched, c);
          if (hello !== undefined) {
            const hop = Math.sin(Math.PI * hello);
            m = { ...m, h: m.h + 90 * hop, sy: m.sy + 0.05 * hop, sx: m.sx - 0.03 * hop };
            look = still("wave");
          }
        }
        const rot = t > DROP_TOTAL ? Math.sin(c * Math.PI * 0.5 + i * 0.6) * 4 * smooth((c - allDown) / 0.5) : 0;
        return (
          <React.Fragment key={L.upper}>
            <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
            <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
          </React.Fragment>
        );
      })}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
