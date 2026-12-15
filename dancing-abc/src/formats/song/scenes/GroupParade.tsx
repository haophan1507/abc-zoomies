// Group line, "parade" style: the letters march across the frame nose to tail, a step on every beat, arms swinging,
// in reading order (the last letter leads, so the row reads A, B, C). More than 13 march in two rows: the front row to
// the right, a smaller row behind it to the left. A short line sends fewer letters, so nobody has to rush.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { REST, wobble } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import type { SceneProps } from "./registry";

const ROW_MAX = 13; // so a whole alphabet marches in two rows
const MAX_SPEED = 440; // px per beat
const GAP = 0.95; // of a letter's height, nose to tail
const TIGHT = 0.85; // how close a row may close up so nobody has to stay home
const OFF = 240; // px past the frame edge that a letter is gone
const FRONT = { foot: FOOT_Y, h: 290 };
const BACK = { foot: 650, h: 210 };

const March: React.FC<{ ids: number[]; c: number; len: number; foot: number; h: number; dir: 1 | -1 }> = ({ ids, c, len, foot, h, dir }) => {
  const { letters } = useSet();
  // the row closes up a little before anyone is left out, then as many as can cross at a calm pace in the time there is
  const room = MAX_SPEED * len - W - OFF;
  const gap = h * Math.min(GAP, Math.max(TIGHT, room / Math.max(1, ids.length - 1) / h));
  const n = Math.max(Math.min(2, ids.length), Math.min(ids.length, ROW_MAX, Math.floor(room / gap) + 1));
  const who = ids.slice(0, n);
  const span = W + OFF + gap / 2 + (n - 1) * gap; // the leader steps in at once; the last one is gone as the line ends
  const v = span / len;
  const sched: Sched = [[-9, "stand"]];
  for (let b = 0; b < len + 1; b++) sched.push([b, b % 2 ? "stand" : "wave"]);
  const look = poseAt(sched, c);
  return (
    <>
      {who.map((i, k) => {
        // place in the row from the leader: right-moving rows are led by the last letter, left-moving ones by the first
        const back = dir > 0 ? n - 1 - k : k;
        const along = -gap / 2 + v * c - back * gap; // px from the frame edge it entered by
        if (along < -h || along > W + OFF) return null;
        const x = dir > 0 ? along : W - along;
        const step = c - back * 0.12; // a ripple down the row
        // up in the second half of each beat, down on the beat
        const u = ((step % 1) + 1) % 1;
        const land = wobble(u, 0.12);
        const m = { ...REST, h: u >= 0.5 ? 26 * Math.sin(Math.PI * (u - 0.5) * 2) : 0, sx: 1 + land, sy: 1 - land };
        return <Actor key={letters[i].upper} upper={letters[i].upper} look={look} x={x} footY={foot} height={h} m={m} rot={dir * (4 + 3 * Math.sin(Math.PI * step))} />;
      })}
    </>
  );
};

export const GroupParade: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  if (ids.length <= ROW_MAX) return <March ids={ids} c={t} len={len} {...FRONT} dir={1} />;
  const half = Math.ceil(ids.length / 2);
  return (
    <>
      {/* the back row first, so the front row walks before it */}
      <March ids={ids.slice(half)} c={t} len={len} {...BACK} dir={-1} />
      <March ids={ids.slice(0, half)} c={t} len={len} {...FRONT} dir={1} />
    </>
  );
};
