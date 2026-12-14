// Last line of the song, "zoom party" style: all 26 on stage under confetti, dancing, then a wave rolling along the rows;
// the goodbye pops when its cue is sung, and on the last "Zoom!" everybody dashes out of the frame.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Confetti } from "../../../kit/fx/Confetti";
import { Puff } from "../../../kit/fx/Puff";
import { drop, DROP_TOTAL, FALL, idle, RUN_T, runOut, type Motion } from "../../../kit/motion";
import { still, type PoseName } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";
import { partyMarks } from "./zoomMarks";

const ROW_OF = (k: number) => (k < 9 ? 0 : k < 18 ? 1 : 2);
const COL_OF = (k: number) => (k < 9 ? k : k < 18 ? k - 9 : k - 18);
const WAVE_FROM = 16; // beats of dancing on the spot before the wave takes over
const WAVE_EVERY = 4;
const DASH = 0.8; // beats the dash off takes

export const ZoomParty: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const M = partyMarks(shot);
  return (
    <>
      <Confetti t={c} seed="fin" colors={set.palette.confetti} count={70} />
      {IDS.map((i, k) => {
        const home = finHomes[k];
        const tIn = c - 0.2 - k * 0.04;
        if (tIn < 0) return null;
        const row = ROW_OF(k);
        const col = COL_OF(k);
        const tOut = c - M.zoom - col * 0.015;
        let m: Motion;
        let pose: PoseName = "stand";
        let dx = 0;
        let rot = 0;
        if (tOut >= 0) {
          // rows dash off in turn: top and bottom to the right, the middle one to the left
          const dir = row === 1 ? -1 : 1;
          const r = runOut((tOut / DASH) * RUN_T, dir * (W + 300));
          ({ dx, m } = r);
          rot = r.lean;
          pose = "lean";
          if (Math.abs(dx) > W) return null;
        } else if (tIn < DROP_TOTAL) {
          m = drop(tIn, 750);
          pose = tIn < FALL ? "jump" : "stand";
        } else {
          m = idle(c, 8);
          rot = Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4;
          if (c < WAVE_FROM) {
            pose = DANCE[Math.floor(c / 2) % DANCE.length];
            if (pose === "jump") m = { ...m, h: 40 * Math.abs(Math.sin(Math.PI * c)) };
          } else {
            // a wave rolls left to right along every row
            const u = ((((c - WAVE_FROM - col * 0.3) % WAVE_EVERY) + WAVE_EVERY) % WAVE_EVERY) / 0.9;
            const hop = u < 1 ? Math.sin(Math.PI * u) : 0;
            m = { ...m, h: m.h + 110 * hop, sy: m.sy + 0.05 * hop, sx: m.sx - 0.03 * hop };
            pose = hop > 0.05 ? "wave" : "stand";
          }
        }
        return (
          <React.Fragment key={letters[i].upper}>
            <Puff x={home.x} y={home.y} t={tIn - FALL} spread={home.h * 0.5} />
            <Actor upper={letters[i].upper} look={still(pose)} x={home.x + dx} footY={home.y} height={home.h} m={m} rot={rot} />
          </React.Fragment>
        );
      })}
      <Goodbye t={c - M.goodbye} c={c} top={150} size={170} oneLine />
    </>
  );
};
