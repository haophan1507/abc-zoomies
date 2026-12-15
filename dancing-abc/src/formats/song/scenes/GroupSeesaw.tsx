// Group line, "seesaw" style: seesaws pop up and the letters drop onto them, side by side in order; then every seesaw
// rocks, one end down on each beat, the neighbouring seesaws the other way round, and the letters rock with their plank.
// As the line ends they spring away. Up to 4 letters per seesaw on one row of seesaws (up to 12 letters), otherwise 5 and
// two rows.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { rowSizes } from "./rowSplit";

const DROP_STEP = 0.1;
const TILT = 11; // degrees at the extreme
const PIVOT_H = 85; // from the plank's middle to the ground
const PLANK_H = 26;

type Saw = { ids: number[]; first: number; px: number; py: number; wp: number; sp: number; h: number; s: number };

export const GroupSeesaw: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const { ids, beats: len } = shot;
  const n = ids.length;
  // the seesaws in reading order: one row up to 12 letters (4 to a seesaw), else two rows (up to 5 to a seesaw)
  const rows = n <= 12 ? 1 : 2;
  const perSaw = rows === 1 ? 4 : 5;
  const letterSizes = rowSizes(n, perSaw);
  const sawRows = rowSizes(letterSizes.length, Math.ceil(letterSizes.length / rows));
  const saws: Saw[] = [];
  let first = 0;
  let s = 0;
  sawRows.forEach((inRow, r) => {
    const wp = Math.min(760, 1760 / inRow - 60);
    for (let q = 0; q < inRow; q++, s++) {
      const m = letterSizes[s];
      const sp = Math.min(200, (wp - 60) / m);
      saws.push({ ids: ids.slice(first, first + m), first, px: W / 2 + (q - (inRow - 1) / 2) * (1760 / inRow), py: rows === 1 ? 880 : r === 0 ? 570 : 880, wp, sp, h: Math.min(rows === 1 ? 250 : 190, sp * 1.5), s });
      first += m;
    }
  });
  const exitAt = len - 1.5;
  const landed = 0.2 + Math.max(0, n - 1) * DROP_STEP + DROP_TOTAL;
  const rock = smooth((c - landed - 0.2) / 0.8) * (1 - smooth((c - exitAt + 0.3) / 0.5));
  return (
    <>
      {saws.map((saw) => {
        const pop = popIn(c + 0.4, 0.5) * (1 - smooth((c - exitAt - 0.3) / 0.5));
        const th = TILT * rock * Math.cos(Math.PI * c + saw.s * Math.PI);
        const color = letters[saw.ids[0]].color;
        return (
          <div key={`s${saw.s}`} style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: pop, transformOrigin: `${saw.px}px ${saw.py + PIVOT_H}px` }}>
            <div style={{ position: "absolute", left: saw.px - 70, top: saw.py, width: 140, height: PIVOT_H, clipPath: "polygon(50% 0, 100% 100%, 0 100%)", background: lighten(color, 0.1) }} />
            <div style={{ position: "absolute", left: saw.px - 50, top: saw.py + PIVOT_H - 6, width: 100, height: 12, borderRadius: 6, background: rgba(ink, 0.18) }} />
            <div style={{ position: "absolute", left: saw.px - saw.wp / 2, top: saw.py - PLANK_H / 2, width: saw.wp, height: PLANK_H, borderRadius: PLANK_H / 2, rotate: `${th}deg`, background: `linear-gradient(180deg, #FFFFFF, ${lighten(color, 0.55)})`, border: `5px solid ${color}`, boxSizing: "border-box", boxShadow: `0 6px 0 ${rgba(ink, 0.15)}` }} />
            <div style={{ position: "absolute", left: saw.px - 16, top: saw.py - 16, width: 32, height: 32, borderRadius: "50%", background: "#F6C445", border: "5px solid #FFFFFF" }} />
          </div>
        );
      })}
      {saws.map((saw) =>
        saw.ids.map((i, j) => {
          const k = saw.first + j;
          const L = letters[i];
          const t = c - 0.2 - k * DROP_STEP;
          if (t < 0) return null;
          const th = TILT * rock * Math.cos(Math.PI * c + saw.s * Math.PI);
          const rad = (th * Math.PI) / 180;
          const d = (j - (saw.ids.length - 1) / 2) * saw.sp;
          const x = saw.px + d * Math.cos(rad);
          const foot = saw.py - PLANK_H / 2 + d * Math.sin(rad) + 4;
          const te = c - exitAt - k * 0.05;
          let m: Motion;
          let look: Look;
          if (te >= 0) {
            m = leave(te, 170);
            look = still("jump");
          } else if (t < DROP_TOTAL) {
            m = drop(t, 700);
            look = still(t < FALL ? "jump" : "stand");
          } else {
            // the end that has just come down gives a small hop to the one that goes up
            m = idle(c + k * 0.2, 4);
            look = poseAt([[-9, "stand"], [landed, Math.floor(c / 2) % 2 === 0 ? "wave" : "stand"]], c);
          }
          return (
            <React.Fragment key={L.upper}>
              <Puff x={saw.px + d} y={saw.py - PLANK_H / 2} t={t - FALL} spread={saw.h * 0.5} />
              <Actor upper={L.upper} look={look} x={x} footY={foot} height={saw.h} m={m} rot={th} />
              <Sparkle x={x} y={foot - 120 - saw.h * 0.5} t={te - SPARKLE_AT} color={L.color} size={saw.h * 0.6} />
            </React.Fragment>
          );
        }),
      )}
    </>
  );
};
