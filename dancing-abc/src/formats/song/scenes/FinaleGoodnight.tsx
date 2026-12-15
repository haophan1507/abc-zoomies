// Last line of the song, "goodnight" style: the sky turns to night (a soft blue wash, twinkling stars) and a round moon
// with a sleepy face rises in the top right; the letters dance for a while in the usual three rows, then the moon yawns and
// the letters yawn one after another (stretching up), settle and nod off, tilting to one side and breathing slowly while
// little "z"s drift up from each of them. The moon's eyes close and the goodbye pops under it. Size and timing follow the
// goodbye cue: on a short shot the yawn starts as soon as everyone has landed.
import React from "react";
import { random } from "remotion";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { drop, DROP_TOTAL, FALL, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const STEP = 0.025; // beats between letters landing
const MOON = { x: 1690, y: 140, r: 86 };

export const FinaleGoodnight: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const yawnAt = Math.max(1.9, bye - 2.5);
  const night = smooth(c / 2);
  const rise = smooth((c + 0.2) / 2.2);
  const moonY = MOON.y + (1 - rise) * 520;
  const yawningMoon = c > yawnAt && c < yawnAt + 1.2 ? Math.sin(Math.PI * ((c - yawnAt) / 1.2)) : 0;
  const asleepMoon = smooth((c - yawnAt - 1.2) / 0.5);
  const sched: Sched = [[-9, "jump"], [0.6, "stand"]];
  for (let b = 2, j = 0; b < yawnAt - 0.3; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  return (
    <>
      {/* night */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, background: "linear-gradient(180deg, rgba(24,28,92,0.55) 0%, rgba(60,56,130,0.35) 100%)", opacity: night }} />
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: night }}>
        {Array.from({ length: 16 }, (_, k) => {
          const x = 90 + random(`gnx${k}`) * 1500;
          const y = 50 + random(`gny${k}`) * 360;
          const tw = 0.65 + 0.35 * Math.sin(c * 2.2 + k * 1.7);
          const r = (9 + random(`gnr${k}`) * 9) * tw;
          return <path key={k} transform={`translate(${x} ${y}) scale(${r / 10})`} d="M0 -12 L3.4 -3.4 L12 0 L3.4 3.4 L0 12 L-3.4 3.4 L-12 0 L-3.4 -3.4 Z" fill="#FFF6C4" stroke="#FFFFFF" strokeWidth={2} />;
        })}
        {/* the moon */}
        <g transform={`translate(${MOON.x} ${moonY}) rotate(${Math.sin(c * 0.8) * 3})`}>
          <circle r={MOON.r + 26} fill="#FFF3B0" opacity={0.25} />
          <circle r={MOON.r} fill="#FFF1B8" stroke="#FFFFFF" strokeWidth={7} />
          <circle cx={-44} cy={34} r={15} fill="#F2DC8A" opacity={0.7} />
          <circle cx={46} cy={-40} r={11} fill="#F2DC8A" opacity={0.7} />
          <ellipse cx={-38} cy={-22} rx={18} ry={9} fill="#FFFFFF" opacity={0.55} />
          {/* eyes: open, then closed when the moon sleeps */}
          {[-30, 30].map((ex) => (
            <path key={ex} d={asleepMoon > 0.5 || yawningMoon > 0.5 ? `M ${ex - 13} -6 Q ${ex} ${4} ${ex + 13} -6` : `M ${ex - 11} -4 Q ${ex} -18 ${ex + 11} -4`} fill="none" stroke="#7A6A9E" strokeWidth={6} strokeLinecap="round" />
          ))}
          {yawningMoon > 0.05 ? <ellipse cx={0} cy={36} rx={14 + 8 * yawningMoon} ry={6 + 22 * yawningMoon} fill="#B7507A" stroke="#7A6A9E" strokeWidth={5} /> : <path d="M -16 34 Q 0 46 16 34" fill="none" stroke="#7A6A9E" strokeWidth={6} strokeLinecap="round" />}
          <circle cx={-56} cy={26} r={11} fill="#FF9AA8" opacity={0.7} />
          <circle cx={56} cy={26} r={11} fill="#FF9AA8" opacity={0.7} />
        </g>
      </svg>
      {IDS.map((i) => {
        const L = letters[i];
        const home = finHomes[i];
        const t = c - 0.1 - i * STEP;
        if (t < 0) return null;
        const y0 = yawnAt + (i % 9) * 0.05 + Math.floor(i / 9) * 0.12; // when this letter yawns
        const side = i % 2 ? 1 : -1;
        let m: Motion;
        let look: Look;
        let rot = 0;
        let zz: React.ReactNode = null;
        if (t < DROP_TOTAL) {
          m = drop(t, 700);
          look = still(t < FALL ? "jump" : "stand");
        } else if (c < y0) {
          m = idle(c + i * 0.13, 6);
          look = poseAt(sched, c);
          rot = Math.sin(c * Math.PI * 0.5 + i * 0.6) * 3;
        } else {
          const u = (c - y0) / 1.1; // the yawn: up on tiptoe with the arms stretched
          const yaw = u < 1 ? Math.sin(Math.PI * u) : 0;
          const doze = smooth((c - y0 - 1) / 0.8); // then it slumps to one side
          const breath = Math.sin(c * Math.PI * 0.5 + i) * 0.02;
          m = { h: 22 * yaw, sx: 1 - 0.05 * yaw + 0.02 * doze, sy: 1 + 0.1 * yaw - 0.05 * doze + breath, scale: 1 };
          look = still(u < 1 ? "wave" : "lean");
          rot = side * 14 * doze;
          if (doze > 0.6) {
            const zt = ((c * 0.5 + i * 0.37) % 1.5) / 1.5; // one little z at a time, drifting up
            zz = (
              <svg width={60} height={60} viewBox="-30 -30 60 60" style={{ position: "absolute", left: home.x + 40 + zt * 28 - 30, top: home.y - home.h - 20 - zt * 70 - 30, opacity: Math.sin(Math.PI * zt) * 0.95 }}>
                <path d={`M -14 -14 H 14 L -14 14 H 14`} fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" transform={`scale(${0.6 + zt * 0.5})`} />
              </svg>
            );
          }
        }
        return (
          <React.Fragment key={L.upper}>
            <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
            <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
            {zz}
          </React.Fragment>
        );
      })}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
