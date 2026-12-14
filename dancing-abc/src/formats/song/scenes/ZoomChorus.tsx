// Group line, "zoom chorus" style, for "Zoom, zoom, A-B-C / Say it, move it, follow me / Zoom, zoom, A to Z / … you and me":
// the letters coming up dash across twice, the first three pop up big, the whole row runs in nose to tail,
// stands while the strip above waves A to Z, then waves at the viewer and springs away.
// Marks are written for a 16-beat chorus and stretch with the length of the line.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { grow, idle, leave, REST, RUN_T, runIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { ACT_FOOT, W } from "../../../kit/stage";
import { rowHomes } from "../../../kit/acts/Chorus";
import { GroupRow } from "./GroupRow";
import type { SceneProps } from "./registry";
import { CHORUS_MARKS } from "./zoomMarks";

const { dash: DASH_AT, dashLen: DASH_T, pop: POP_AT, lead: LEAD } = CHORUS_MARKS;
const DASH_H = 300;
const POP_X = [560, 960, 1360];
const POP_H = 420;
const POP_OUT = 3.75;
const ROW_IN = 4; // "say it, move it, follow me": the row runs in
const ROW_STEP = 0.35;
const WAVE_AT = 12; // "… you and me": the row waves
const ROW_OUT = 14.5;

/** three white streaks trailing a dasher */
const Streaks: React.FC<{ x: number; y: number; h: number; opacity: number }> = ({ x, y, h, opacity }) => (
  <>
    {[0.25, 0.5, 0.75].map((f, k) => (
      <div key={k} style={{ position: "absolute", left: x - h * (0.95 + 0.25 * (k % 2)), top: y - h * f, width: h * 0.5, height: h * 0.035, borderRadius: h, background: "#FFFFFF", opacity: opacity * 0.85 }} />
    ))}
  </>
);

export const ZoomChorus: React.FC<SceneProps> = ({ shot, t }) => {
  const { letters } = useSet();
  const { ids } = shot;
  const n = ids.length;
  if (n > 9 || n < 1) return <GroupRow shot={shot} t={t} />; // a full alphabet does not fit one row
  const c = (t * 16) / shot.beats; // beats on the 16-beat ruler
  const homes = rowHomes(n).map((h) => ({ ...h, y: ACT_FOOT }));

  return (
    <>
      {/* two dashes across the frame */}
      {DASH_AT.map((at, d) => {
        const who = d === 0 ? ids.slice(0, 3) : ids.slice(3, 6).length ? ids.slice(3, 6) : ids.slice(0, 3);
        return who.map((i, k) => {
          const p = (c - at - (who.length - 1 - k) * 0.06) / DASH_T; // the last of the three leads, so they read left to right
          if (p <= 0 || p >= 1) return null;
          const x = -DASH_H + p * (W + DASH_H * 2);
          const hop = 18 * Math.abs(Math.sin(p * Math.PI * 4));
          return (
            <React.Fragment key={`${d}-${i}`}>
              {/* only behind the last runner: streaks behind the others would cross their friends' faces */}
              {k === 0 ? <Streaks x={x} y={ACT_FOOT} h={DASH_H} opacity={Math.sin(Math.PI * p)} /> : null}
              <Actor upper={letters[i].upper} look={still("lean")} x={x} footY={ACT_FOOT} height={DASH_H} m={{ ...REST, h: hop }} rot={9} />
            </React.Fragment>
          );
        });
      })}

      {/* the first three pop up big, one on each name */}
      {LEAD.map((i, k) => {
        const tIn = c - POP_AT[k];
        const tOut = c - POP_OUT - k * 0.08;
        if (tIn < 0 || tOut > 0.6) return null;
        const m: Motion = tOut >= 0 ? leave(tOut, 200) : tIn < 0.4 ? grow(tIn, 0.4) : idle(c + k * 0.3, 10);
        return (
          <React.Fragment key={`pop-${i}`}>
            <Actor upper={letters[i].upper} look={still(tOut >= 0 ? "jump" : "wave")} x={POP_X[k]} footY={ACT_FOOT} height={POP_H} m={m} />
            <Sparkle x={POP_X[k]} y={ACT_FOOT - POP_H * 0.5} t={tIn} color={letters[i].color} size={220} />
          </React.Fragment>
        );
      })}

      {/* the row: runs in nose to tail, stands, waves, springs away */}
      {ids.map((i, k) => {
        const home = homes[k];
        const tIn = c - ROW_IN - (n - 1 - k) * ROW_STEP; // whoever stands furthest right runs in first
        const tOut = c - ROW_OUT - k * 0.07;
        if (tIn < 0 || tOut > 0.6) return null;
        let dx = 0;
        let rot = 0;
        let m: Motion;
        let pose: "lean" | "stand" | "wave" | "jump" = "stand";
        if (tOut >= 0) {
          m = leave(tOut, 180);
          pose = "jump";
        } else if (tIn < RUN_T) {
          const r = runIn(tIn, -(home.x + 300));
          ({ dx, m } = r);
          rot = r.lean;
          pose = "lean";
        } else {
          m = idle(c + k * 0.2, 8);
          rot = Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4;
          if (c >= WAVE_AT) {
            pose = "wave";
            m = { ...m, h: m.h + 46 * Math.abs(Math.sin(Math.PI * c)) * smooth((c - WAVE_AT) / 0.3) };
          }
        }
        return (
          <React.Fragment key={`row-${i}`}>
            <Actor upper={letters[i].upper} look={still(pose)} x={home.x + dx} footY={home.y} height={home.h} m={m} rot={rot} />
            <Sparkle x={home.x} y={home.y - 180 - home.h * 0.5} t={tOut - SPARKLE_AT} color={letters[i].color} size={home.h * 0.6} />
          </React.Fragment>
        );
      })}
    </>
  );
};
