// Intro, "gift box" style: a big gift box stands in the middle and wobbles harder and harder; its lid flies off, the set's
// title drops in and the three friends jump out of the box one after another to their places. The empty box shrinks away,
// and as the intro ends the friends spring off. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const BW = 520; // box
const BH = 360;
const LID_H = 110;

export const IntroGiftBox: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const OPEN = 2.6 * s; // beat the lid goes off
  const color = mix("#E8505B", set.palette.goodbye, 0.2);
  const ribbon = "#F6C445";
  const shake = beat < OPEN ? Math.sin(beat * Math.PI * 4) * 2.5 * smooth((beat - 0.3 * s) / (1.8 * s)) * (1 + beat / OPEN) : 0;
  const pop = beat < 0 ? 0 : popIn(beat + 0.4, 0.5);
  const away = smooth((beat - (OPEN + 1.9 * s)) / (0.7 * s)); // the empty box shrinks
  const size = pop * (1 - away);
  const lid = Math.max(0, beat - OPEN);
  const lidUp = 520 * (1 - Math.pow(1 - Math.min(1, lid / 0.6), 2));
  const lidSpin = 38 * Math.min(1, lid / 0.6);
  const lidOff = smooth((lid - 0.5) / 0.4);
  const boxX = W / 2;
  const boxTop = FOOT_Y - BH;
  // the friends, inside the box until they are well out of it (front = the ones already out, drawn over the box)
  const cast = (front: boolean) =>
    set.texts.introCast.map((u, k) => {

        const x1 = CAST_X[k];
        const JT = 0.8; // beats a jump out takes
        const start = OPEN + (0.25 + k * 0.45) * s;
        const t = beat - start;
        const j = Math.min(1, t / JT);
        if (t < 0 || (j >= 0.4) !== front) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const x = boxX + (x1 - boxX) * smooth(j);
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (j < 1) m = { ...REST, h: 560 * Math.sin(Math.PI * j) * (k === 1 ? 0.8 : 1) - 10, scale: 0.55 + 0.45 * smooth(j * 1.5) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "jump"], [start + JT, "stand"], [(5 + k * 0.2) * s, "wave"], [(6.2 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x1} y={FOOT_Y} t={t - JT} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && j >= 1 ? Math.sin(beat * Math.PI + k) * 3 : (1 - j) * (k - 1) * 18} />
            <Sparkle x={boxX} y={boxTop - 40} t={t} color={L.color} size={260} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      });
  return (
    <>
      {/* the friends, inside the box until they are well out of it */}
      {cast(false)}
      {size > 0.01 ? (
        <div style={{ position: "absolute", left: boxX - BW / 2, top: boxTop, width: BW, height: BH, scale: size, transformOrigin: "50% 100%", rotate: `${shake}deg` }}>
          <div style={{ position: "absolute", left: 14, top: LID_H - 6, width: BW - 28, height: BH - LID_H + 6, borderRadius: "6px 6px 18px 18px", background: `linear-gradient(180deg, ${lighten(color, 0.15)}, ${color})`, border: "8px solid #FFFFFF", boxShadow: `0 12px 0 ${rgba(set.palette.ink, 0.14)}` }}>
            <div style={{ position: "absolute", left: "50%", marginLeft: -36, top: 0, width: 72, height: "100%", background: ribbon, borderLeft: "6px solid #FFFFFF", borderRight: "6px solid #FFFFFF" }} />
          </div>
          {/* the lid, until it flies off */}
          {lidOff < 1 ? (
            <div style={{ position: "absolute", left: 0, top: 0, width: BW, height: LID_H, translate: `${lid > 0 ? 60 * Math.min(1, lid / 0.6) : 0}px ${-lidUp}px`, rotate: `${lidSpin}deg`, opacity: 1 - lidOff, transformOrigin: "50% 100%" }}>
              <div style={{ position: "absolute", inset: 0, borderRadius: 18, background: `linear-gradient(180deg, ${lighten(color, 0.3)}, ${lighten(color, 0.05)})`, border: "8px solid #FFFFFF" }}>
                <div style={{ position: "absolute", left: "50%", marginLeft: -36, top: 0, width: 72, height: "100%", background: ribbon, borderLeft: "6px solid #FFFFFF", borderRight: "6px solid #FFFFFF" }} />
              </div>
              <div style={{ position: "absolute", left: BW / 2 - 70, top: -52, width: 140, height: 70, borderRadius: "70px 70px 10px 10px", border: `22px solid ${ribbon}`, borderBottom: "none", boxSizing: "border-box" }} />
            </div>
          ) : null}
        </div>
      ) : null}
      {cast(true)}
      <DropTitle b={beat} len={len} from={OPEN + 0.4 * s} step={0.1 * s} />
    </>
  );
};
