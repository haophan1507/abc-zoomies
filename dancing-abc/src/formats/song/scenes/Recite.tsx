// Recital ("A, B, C … Z"): each letter lands on the stage as its name is sung, then all 26 dance.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, drop, DROP_TOTAL, FALL, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { outlineText, slotX, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/Chorus";
import { finHomes } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";
import { rowPlaces } from "./rowSplit";

export const Recite: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const exitAt = len - 1.5;
  const out = 1 - smooth((c - (len - 1.7)) / 0.5);
  const lastCall = Math.max(0, ...shot.calls.map((x) => x.at));
  // with the title on top, the row of names sits below it
  const top = shot.titleBanner ? 230 : 70;
  // A line that recites only some letters ("Q, R, S, T") has them centre stage, bigger, in the order sung; only a whole
  // alphabet takes each letter's own place among the 26 (as the finale does).
  const n = shot.calls.length;
  const whole = n >= 26;
  const places = rowPlaces(n, 9);
  const FOOT = [[900], [650, 940], [600, 790, 985]];
  const spot = (k: number) => {
    const { row, col, per, rows } = places[k];
    const gap = Math.min(300, 1640 / per);
    const h = rows === 1 ? Math.max(175, Math.min(330, gap * 1.1)) : rows === 2 ? Math.min(230, gap * 1.1) : 180;
    return { x: W / 2 + (col - (per - 1) / 2) * gap, y: FOOT[Math.min(rows, 3) - 1][Math.min(row, 2)], h };
  };
  const nameX = (k: number, i: number) => (whole ? slotX(i) : W / 2 + (k - (n - 1) / 2) * Math.min(110, 1700 / n));
  return (
    <>
      {shot.calls.map(({ i, at }, k) => {
        const L = letters[i];
        const p = popIn(c - at, 0.5);
        const call = Math.sin(Math.PI * clamp01((c - at) / 0.9));
        return (
          <div
            key={`n${i}`}
            style={{
              position: "absolute",
              left: nameX(k, i) - 60,
              width: 120,
              top,
              textAlign: "center",
              fontSize: 60,
              ...outlineText(set.font.family, set.palette.ink, L.color, 8.4),
              scale: p * (1 + 0.6 * call) * out,
              translate: `0 ${-call * 12}px`,
              opacity: clamp01(p * 2) * out,
            }}
          >
            {L.upper}
          </div>
        );
      })}
      {shot.calls.map(({ i, at }, k) => {
        const L = letters[i];
        const home = whole ? finHomes[i] : spot(k);
        const t = c - (at - FALL); // lands exactly on its name
        if (t < 0) return null;
        const sched: Sched = [
          [-9, "jump"],
          [at - 0.05, "wave"],
          [at + 1.5, "stand"],
        ];
        // once everyone is down, the whole alphabet dances together
        for (let b = Math.ceil((lastCall + 2) / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
        let look = poseAt(sched, c);
        let m: Motion;
        let rot = 0;
        const te = c - exitAt - k * 0.03;
        if (te >= 0) {
          m = leave(te, 180);
          // the held pose keeps the start it had when the exit began, so a solid character caught mid-turn finishes its turn
          look = poseAt([[-(poseAt(sched, c - te).since ?? 9), look.pose], [0.1, "jump"]], te);
        } else if (t < DROP_TOTAL) m = drop(t, 750);
        else {
          m = idle(c, 8);
          if (look.pose === "jump") m = { ...m, h: 40 * Math.abs(Math.sin(Math.PI * c)) };
          rot = Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4 * smooth((c - at - 1) / 0.5);
        }
        return (
          <React.Fragment key={L.upper}>
            <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
            <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
            <Sparkle x={home.x} y={home.y - 180 - home.h * 0.5} t={te - SPARKLE_AT} color={L.color} size={home.h * 0.6} />
          </React.Fragment>
        );
      })}
    </>
  );
};
