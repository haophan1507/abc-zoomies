// Last line of the song, "photo" style: a little camera pops in at the top and all 26 letters drop into the usual three
// rows and stand ready; three small lights on the camera count down (red, yellow, green), one soft white flash, and the
// whole group becomes a picture: a white photo frame appears round them, the picture shrinks (with a little overshoot)
// and tilts to the bottom of the screen, and the colours "develop" from white while the letters wave. The camera slides
// away and the goodbye pops above the photo. The flash is one soft fade, never a strobe.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { backOut, clamp01, drop, DROP_TOTAL, FALL, idle, popIn, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const STEP = 0.04; // beats between letters landing
const CARD = { x: 40, y: 345, w: 1840, h: 723 }; // the photo's white frame
const INNER = { x: 80, y: 385, w: 1760, h: 628 };
const PIVOT_Y = 1068;
const SHRUNK = 0.74;

export const FinalePhoto: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const flashAt = Math.max(2.7, bye - 1.5);
  const shrinkAt = flashAt + 0.5;
  const shrink = clamp01((c - shrinkAt) / 1.1);
  const scale = 1 - (1 - SHRUNK) * backOut(shrink);
  const tilt = -2.4 * smooth(shrink);
  const flash = smooth((c - flashAt) / 0.12) * 0.85 * (1 - smooth((c - flashAt - 0.12) / 0.8));
  const cardIn = smooth((c - flashAt - 0.05) / 0.3);
  const develop = 1 - smooth((c - shrinkAt - 0.3) / 1.4);
  const sched: Sched = [[-9, "stand"], [flashAt - 0.1, "jump"], [flashAt + 0.5, "wave"]];
  // camera
  const camIn = popIn(c - 0.2, 0.6) * (1 - smooth((c - flashAt - 0.5) / 0.6));
  const lamp = (k: number) => (c > flashAt - 1.5 + k * 0.5 && c < flashAt + 0.3 ? ["#FF6B6B", "#FFD45E", "#6EDC8E"][k] : "#7A7A8C");
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, transformOrigin: `${W / 2}px ${PIVOT_Y}px`, scale, rotate: `${tilt}deg` }}>
        {/* the frame: a white card with a soft shadow, and a pastel picture inside that develops from white */}
        <div style={{ position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: 26, background: "#FFFFFF", boxShadow: `0 20px 0 ${rgba(ink, 0.16)}`, opacity: cardIn }} />
        <div style={{ position: "absolute", left: INNER.x, top: INNER.y, width: INNER.w, height: INNER.h, borderRadius: 14, background: "linear-gradient(180deg, #CFEBFF 0%, #FFF1D6 100%)", opacity: cardIn }} />
        {IDS.map((i) => {
          const L = letters[i];
          const home = finHomes[i];
          const t = c - 0.1 - i * STEP;
          if (t < 0) return null;
          let m: Motion;
          let look: Look;
          if (t < DROP_TOTAL) {
            m = drop(t, 700);
            look = still(t < FALL ? "jump" : "stand");
          } else {
            m = idle(c + i * 0.1, 5);
            look = poseAt(sched, c);
            const u = (c - flashAt - 0.1 - (i % 9) * 0.03) / 0.5;
            if (u > 0 && u < 1) m = { ...m, h: m.h + 45 * Math.sin(Math.PI * u) };
          }
          return (
            <React.Fragment key={L.upper}>
              <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
              <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} />
            </React.Fragment>
          );
        })}
        {/* the white veil of a picture still developing */}
        <div style={{ position: "absolute", left: INNER.x, top: INNER.y, width: INNER.w, height: INNER.h, borderRadius: 14, background: "#FFFFFF", opacity: cardIn * develop * 0.8 }} />
      </div>
      {/* the camera */}
      {camIn > 0.01 ? (
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transformOrigin: `${W / 2}px 90px`, scale: camIn, translate: `0 ${-smooth((c - flashAt - 0.5) / 0.6) * 140}px` }}>
          <rect x={W / 2 - 130} y={34} width={260} height={150} rx={32} fill="#8E7CF0" stroke="#FFFFFF" strokeWidth={8} />
          <rect x={W / 2 - 130} y={34} width={260} height={46} rx={30} fill="#7566DB" />
          <rect x={W / 2 - 60} y={12} width={70} height={30} rx={10} fill="#FFD45E" stroke="#FFFFFF" strokeWidth={6} />
          <circle cx={W / 2 + 62} cy={22} r={13} fill={c > flashAt - 0.1 && c < flashAt + 0.3 ? "#FFFFFF" : "#FFF3B0"} stroke="#FFFFFF" strokeWidth={4} />
          <circle cx={W / 2 - 20} cy={118} r={50} fill="#3E3E5C" stroke="#FFFFFF" strokeWidth={8} />
          <circle cx={W / 2 - 20} cy={118} r={30} fill="#5C7CFA" />
          <circle cx={W / 2 - 30} cy={106} r={9} fill="#FFFFFF" opacity={0.85} />
          {[0, 1, 2].map((k) => (
            <circle key={k} cx={W / 2 + 68 + k * 0} cy={78 + k * 28 + 4} r={10} fill={lamp(k)} stroke="#FFFFFF" strokeWidth={4} />
          ))}
        </svg>
      ) : null}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, background: "#FFFFFF", opacity: flash, pointerEvents: "none" }} />
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
