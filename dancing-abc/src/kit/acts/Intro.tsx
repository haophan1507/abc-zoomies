// Intro: the title drops in letter by letter, three friends land, wave, dance and spring away.
import React from "react";
import { Actor } from "../characters/Character";
import { Puff } from "../fx/Puff";
import { Sparkle } from "../fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../motion";
import { poseAt } from "../poses";
import { useSet } from "../SetContext";
import { FOOT_Y, outlineText, W } from "../stage";

const CAST_X = [560, 960, 1360];

/** t = beats since the intro started, len = intro length (8 by default). */
export const Intro: React.FC<{ t: number; len: number }> = ({ t: beat, len }) => {
  const { set, letters } = useSet();
  const font = set.font.family;
  const ink = set.palette.ink;
  // early marks are laid out for 8 beats; shorter intros squeeze them
  const s = Math.min(1, len / 8);
  const up = smooth((beat - (len - 1.1)) / 0.9);
  return (
    <>
      <div style={{ position: "absolute", left: 0, width: W, top: 150, textAlign: "center", translate: `0 ${-up * 320}px`, opacity: 1 - up }}>
        {set.title.split("").map((ch, k) => {
          const t = beat + 0.4 - k * 0.12;
          if (ch === " ") return <span key={k} style={{ display: "inline-block", width: 60 }} />;
          const m = t < 0 ? { ...REST, h: 2000 } : t < DROP_TOTAL ? drop(t, 420) : idle(beat + k * 0.15, 10);
          return (
            <span
              key={k}
              style={{
                display: "inline-block",
                fontSize: 210,
                ...outlineText(font, ink, letters[(k * 5) % 26].color, 20),
                translate: `0 ${-m.h}px`,
                transformOrigin: "50% 100%",
                scale: `${m.sx} ${m.sy}`,
                opacity: t < 0 ? 0 : 1,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const start = (1.2 + k * 0.3) * s;
        const t = beat - start;
        if (t < 0) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (t < DROP_TOTAL) m = drop(t, 950);
        else m = idle(beat, 10);
        const look = poseAt(
          [
            [-9, "jump"],
            [start + FALL - 0.05, "stand"],
            [(3.4 + k * 0.2) * s, "wave"],
            [(5 + k * 0.2) * s, "action"],
            [exit + 0.1, "jump"],
          ],
          beat,
        );
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT_Y} t={t - FALL} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={330} m={m} rot={te < 0 && t > DROP_TOTAL ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
    </>
  );
};
