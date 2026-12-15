// Last line of the song, "lift off" style: all 26 drop in and dance (a roll call A to Z on a long line); near the end
// each letter gets a balloon of its colour and they float up into the sky row by row, swaying, until only the goodbye
// is left on the screen.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, popIn, smooth } from "../../../kit/motion";
import { still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { Group } from "../../../kit/acts/Chorus";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const LONG = 16; // a finale this long has a roll call
const BALLOON_T = 0.6; // beats from the balloon appearing to the letter leaving the floor
const RISE = 2.8; // beats a letter takes to float out of the top of the frame
const STEP = 0.08; // beats between letters of a row leaving
const ROW_GAP = 1.5; // beats between rows: the back row first, so nobody floats up past someone still standing
const ROWS = [
  [0, 9],
  [9, 18],
  [18, 26],
];
const rowOf = (i: number) => (i < 9 ? 0 : i < 18 ? 1 : 2);

/**
 * beats after the lift starts that letter i leaves the floor: row by row from the back, each row from its right end,
 * so the ones of a row still dancing are always its first few and their places in the dance do not change
 */
const leaveAt = (i: number) => {
  const row = rowOf(i);
  return BALLOON_T + row * ROW_GAP + (ROWS[row][1] - 1 - i) * STEP;
};

export const FinaleLiftoff: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const long = len >= LONG;
  // the lift ends a little after the goodbye on a short line, just as it pops on a long one
  const liftAt = Math.min(bye + 1, Math.max(3, len - 7.2));
  const lift = c - liftAt;
  return (
    <>
      {/* until its balloon lifts it, a letter dances as in the other finales (a row at a time, the roll call still A to Z) */}
      {ROWS.map(([from, to], r) => {
        const ids = IDS.slice(from, to).filter((i) => lift < leaveAt(i));
        return (
          <Group
            key={r}
            c={c}
            len={Math.max(len, 12)}
            ids={ids}
            homes={finHomes.slice(from, to)}
            exitAt={Infinity}
            dropStep={long ? 0.1 : 0.04}
            callStart={0}
            callStep={0}
            callAt={long ? ids.map((i) => 4 + i * 0.42) : []}
          />
        );
      })}
      {lift > 0
        ? IDS.map((i) => {
            const L = letters[i];
            const home = finHomes[i];
            const b = lift - (leaveAt(i) - BALLOON_T); // beats since its balloon appeared
            if (b < 0) return null;
            const u = Math.max(0, b - BALLOON_T) / RISE;
            const up = (home.y + 40) * u * u + 20 * Math.min(1, u * 8);
            const sway = Math.sin((c + i * 0.37) * Math.PI * 0.5) * 30 * smooth(u * 4);
            const x = home.x + sway;
            const foot = home.y - up;
            if (foot + 40 < 0) return null;
            const d = home.h * 0.62;
            const knotX = x + Math.sin(c * Math.PI * 0.5 + i) * 6;
            const knotY = foot - home.h - home.h * 0.32;
            const grow = popIn(b, 0.4);
            return (
              <React.Fragment key={L.upper}>
                {u > 0 ? <Actor upper={L.upper} look={still("wave")} x={x} footY={foot} height={home.h} m={{ h: 0, sx: 1, sy: 1, scale: 1 }} rot={sway * 0.15} /> : null}
                <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: clamp01(grow * 2) }}>
                  <path d={`M ${x} ${foot - home.h * 0.9} Q ${x + 12} ${(foot - home.h + knotY) / 2} ${knotX} ${knotY}`} fill="none" stroke={rgba(set.palette.ink, 0.5)} strokeWidth={3} />
                  <ellipse cx={knotX} cy={knotY - d * 0.55 * grow} rx={(d / 2) * grow} ry={d * 0.58 * grow} fill={L.color} stroke="#FFFFFF" strokeWidth={4} />
                  <ellipse cx={knotX - d * 0.15 * grow} cy={knotY - d * 0.75 * grow} rx={d * 0.08 * grow} ry={d * 0.14 * grow} fill={lighten(L.color, 0.6)} />
                </svg>
              </React.Fragment>
            );
          })
        : null}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
