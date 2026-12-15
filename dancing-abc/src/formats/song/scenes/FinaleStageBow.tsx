// Last line of the song, "stage bow" style: a stage with its curtains drawn back at the sides; all 26 letters drop in
// row by row, wave, dance, and then bow together, twice; the curtain closes in front of them and the goodbye pops up on it.
// Nine letters in each of the first two rows, eight in the third (the rows of the other finales).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { drop, DROP_TOTAL, FALL, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const ROWS = [9, 9, 8];
const FEET = [600, 790, 980];
const GAP = 168;
const STEP = 0.07; // beats between neighbours landing
const BOW_T = 1.3; // beats a bow takes
const GATHER = 0.84; // how much of its width a curtain gives up when open
const HALF = W / 2 + 30;

const Drape: React.FC<{ side: -1 | 1; open: number; color: string; ink: string }> = ({ side, open, color, ink }) => {
  const dark = mix(color, "#000000", 0.28);
  const sx = 1 - GATHER * open;
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        height: 1080,
        width: HALF,
        left: side < 0 ? 0 : W - HALF,
        transformOrigin: side < 0 ? "0 0" : "100% 0",
        scale: `${sx} 1`,
        background: `repeating-linear-gradient(90deg, ${color} 0px, ${dark} 70px, ${color} 140px)`,
        boxShadow: `${-side * 14}px 0 24px ${rgba(ink, 0.25)}`,
      }}
    />
  );
};

export const FinaleStageBow: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const cueBye = shot.goodbyeAt ?? len * 0.4;
  const rowGap = Math.max(0.5, Math.min(0.9, (cueBye - 3) / 6));
  const rowAt = (r: number) => r * rowGap;
  const allDown = rowAt(2) + 8 * STEP + DROP_TOTAL;
  // two bows before the curtain, as late as the goodbye cue allows but never before everyone has landed
  const closeWanted = cueBye - 1.2;
  const bow1 = Math.max(Math.ceil(allDown) + 0.5, closeWanted - 2 * BOW_T - 0.6);
  const bow2 = bow1 + BOW_T + 0.2;
  const closeAt = Math.max(closeWanted, bow2 + BOW_T + 0.1);
  const bye = closeAt + 1.2;
  const closeU = smooth((c - closeAt) / 1.1);
  const open = 1 - closeU;
  const color = mix("#D64550", set.palette.goodbye, 0.25);
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(allDown / 2) * 2, j = 0; b < bow1 - 0.5; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const bowOf = (at: number) => {
    const u = (c - at) / BOW_T;
    return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
  };
  const bow = Math.max(bowOf(bow1), bowOf(bow2));
  return (
    <>
      {/* the stage floor under the rows */}
      <div style={{ position: "absolute", left: 0, top: FEET[0] - 60, width: W, height: 1080 - FEET[0] + 60, background: "repeating-linear-gradient(180deg, rgba(244,214,160,0.9) 0px, rgba(244,214,160,0.9) 70px, rgba(222,184,120,0.9) 70px, rgba(222,184,120,0.9) 76px)", borderTop: "8px solid #FFFFFF", opacity: smooth((c + 0.3) / 0.5) }} />
      {IDS.map((i) => {
        const r = i < 9 ? 0 : i < 18 ? 1 : 2;
        const k = i - ROWS.slice(0, r).reduce((a, b) => a + b, 0);
        const L = letters[i];
        const x = W / 2 + (k - (ROWS[r] - 1) / 2) * GAP;
        const foot = FEET[r];
        const h = 172 + r * 10;
        const t = c - rowAt(r) - k * STEP;
        if (t < 0) return null;
        let m: Motion;
        let look: Look;
        let rot = 0;
        if (t < DROP_TOTAL) {
          m = drop(t, 700);
          look = still(t < FALL ? "jump" : "stand");
        } else {
          m = idle(c + k * 0.15, 6);
          look = bow > 0 ? still("stand") : poseAt(sched, c);
          rot = Math.sin(c * Math.PI * 0.5 + i * 0.6) * 3 * smooth((c - allDown) / 0.5) * (1 - bow) + bow * 26;
          m = { ...m, sy: m.sy - 0.06 * bow };
        }
        return (
          <React.Fragment key={L.upper}>
            <Puff x={x} y={foot} t={t - FALL} spread={h * 0.5} />
            <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} rot={rot} />
          </React.Fragment>
        );
      })}
      <Drape side={-1} open={open} color={color} ink={set.palette.ink} />
      <Drape side={1} open={open} color={color} ink={set.palette.ink} />
      <Goodbye t={c - bye} c={c} top={400} size={170} oneLine />
    </>
  );
};
