// Group line, "wave" style: the row runs in from the left, a wave rolls along it again and again, and it runs off to the right.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { idle, runIn, runOut, RUN_T, type Motion } from "../../../kit/motion";
import { still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { LetterRow, rowHomes } from "../../../kit/acts/Chorus";
import { GroupRow } from "./GroupRow";
import type { SceneProps } from "./registry";

const STEP_IN = 0.12; // beats between runners
const WAVE_FROM = 2; // beat the first wave starts
const WAVE_STEP = 0.5; // beats between neighbours in a wave
const OFF = 300;

export const GroupWave: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const { ids, beats: len } = shot;
  const n = ids.length;
  if (n > 9) return <GroupRow shot={shot} t={c} />; // a full alphabet does not fit one row
  const homes = rowHomes(n);
  const exitAt = len - 1.5;
  const period = Math.max(4, n * WAVE_STEP + 2);
  const cycle = WAVE_FROM + Math.max(0, Math.floor((c - WAVE_FROM) / period)) * period;
  const hopOf = (k: number) => {
    const u = (c - cycle - k * WAVE_STEP) / 0.9;
    return c < exitAt && u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
  };
  return (
    <>
      <LetterRow c={c} ids={ids} xs={homes.map((h) => h.x)} top={300} size={150} outAt={len - 1.7} dropStep={STEP_IN} callStart={0} callStep={0} callAt={ids.map((_, k) => (c < exitAt ? cycle + k * WAVE_STEP : null))} />
      {ids.map((i, k) => {
        const home = homes[k];
        const tIn = c - (n - 1 - k) * STEP_IN; // whoever stands furthest right runs in first
        const tOut = c - exitAt - (n - 1 - k) * 0.08; // the right end leaves first
        if (tIn < 0) return null;
        let dx = 0;
        let lean = 0;
        let m: Motion;
        const hop = hopOf(k);
        if (tOut >= 0) ({ dx, m, lean } = runOut(tOut, W - home.x + OFF));
        else if (tIn < RUN_T) ({ dx, m, lean } = runIn(tIn, -(home.x + OFF)));
        else {
          m = idle(c, 8);
          m = { ...m, h: m.h + 90 * hop, sy: m.sy + 0.05 * hop, sx: m.sx - 0.03 * hop };
        }
        const pose = tOut >= 0 || tIn < RUN_T ? "lean" : hop > 0.05 ? "wave" : "stand";
        return <Actor key={letters[i].upper} upper={letters[i].upper} look={still(pose)} x={home.x + dx} footY={home.y} height={home.h} m={m} rot={lean} />;
      })}
    </>
  );
};
