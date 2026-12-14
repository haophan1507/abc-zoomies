// Intro, "countdown" style, for a spoken "Ready, set… three, two, one, go!": the title, three friends on a start line,
// big numbers on the count, and on "go!" the three run off.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { clamp01, drop, DROP_TOTAL, FALL, idle, popIn, runOut, smooth, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { ACT_FOOT, outlineText, W } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { TitleBanner } from "../../../kit/acts/TitleBanner";
import { COUNT_CAST, countMarks } from "./zoomMarks";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const RUN_BEATS = 0.8; // beats the run off takes

export const Countdown: React.FC<SceneProps> = ({ shot, t }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const M = countMarks(len);
  const s = Math.min(1, len / 8); // early marks are laid out for 8 beats; a short intro squeezes them
  const big = (text: string, at: number, color: string, hold: number) => {
    const u = t - at;
    if (u < 0 || u > hold + 0.25) return null;
    const pop = popIn(u, 0.3);
    return (
      <div
        key={text}
        style={{ position: "absolute", left: 0, width: W, top: 130, textAlign: "center", fontSize: 300, ...outlineText(set.font.family, set.palette.ink, color, 30), scale: pop * (1 + 0.15 * smooth((u - hold) / 0.25)), opacity: clamp01(pop * 2) * (1 - smooth((u - hold) / 0.25)) }}
      >
        {text}
      </div>
    );
  };
  return (
    <>
      {M.title ? <TitleBanner b={t + 0.5} hold={M.counts[0] - 0.2} /> : null}

      {/* start line */}
      <div style={{ position: "absolute", left: 340, width: 1240, top: ACT_FOOT + 4, height: 16, borderRadius: 8, background: "repeating-linear-gradient(90deg, #FFFFFF 0 46px, rgba(255,255,255,0.25) 46px 92px)", opacity: smooth(t / 0.6) * (1 - smooth((t - M.go - 0.4) / 0.4)) }} />

      {COUNT_CAST.map((u, k) => {
        const x = CAST_X[k];
        const start = (0.6 + k * 0.3) * s;
        const tIn = t - start;
        if (tIn < 0) return null;
        const tGo = t - M.go - k * 0.05;
        let m: Motion;
        let dx = 0;
        let rot = 0;
        if (tGo >= 0) {
          const r = runOut(tGo / RUN_BEATS, W - CAST_X[0] + 320); // all three travel the same distance, so they stay apart
          ({ dx, m } = r);
          rot = r.lean;
        } else if (tIn < DROP_TOTAL) m = drop(tIn, 900);
        else m = idle(t, 10);
        const look = poseAt(
          [
            [-9, "jump"],
            [start + FALL - 0.05, "stand"],
            [start + DROP_TOTAL + 0.4, "wave"],
            [M.ready, "lean"],
          ],
          t,
        );
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={ACT_FOOT} t={tIn - FALL} spread={180} />
            <Actor upper={u} look={look} x={x + dx} footY={ACT_FOOT} height={CAST_H} m={m} rot={rot || (tIn > DROP_TOTAL && t < M.ready ? Math.sin(t * Math.PI + k) * 3 : 0)} />
          </React.Fragment>
        );
      })}

      {["3", "2", "1"].map((n, k) => big(n, M.counts[k], letters[COUNT_CAST[k].charCodeAt(0) - 65].color, 0.6))}
      {big("GO!", M.go, set.palette.goodbye, 0.6)}
    </>
  );
};
