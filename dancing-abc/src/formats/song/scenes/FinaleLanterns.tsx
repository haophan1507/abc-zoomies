// Last line of the song, "sky lanterns" style: the sky dims to dusk and the 26 letters drop into their three rows; each
// one holds a small glowing paper lantern of its own colour beside it at chest height, bobbing softly. Then, one letter after another,
// each throws its arms up (a small hop and a spark) and lets its lantern go: the lantern climbs slowly, swaying, drifting
// a little to the right with the same breeze, glowing brighter as it rises, until a river of lights has floated out of the
// top of the frame and only the goodbye remains with a few stars. Releases are spread up to the goodbye cue.
import React from "react";
import { random } from "remotion";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { backOut, clamp01, drop, DROP_TOTAL, FALL, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const STEP = 0.035;
const FLY = 4.4; // beats from letting go to leaving the top of the frame

/** a paper lantern at (x, y) = the middle of its body; glow 0..1 */
const Lantern: React.FC<{ x: number; y: number; s: number; col: string; id: string; glow: number; tilt: number }> = ({ x, y, s, col, id, glow, tilt }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
    <defs>
      <radialGradient id={id} cx="0.5" cy="0.65" r="0.7">
        <stop offset="0" stopColor="#FFF6C8" />
        <stop offset="0.6" stopColor={col} />
        <stop offset="1" stopColor={mix(col, "#E58A2E", 0.45)} />
      </radialGradient>
    </defs>
    <circle cx={0} cy={6} r={84 + 24 * glow} fill="#FFD86B" opacity={0.2 + 0.2 * glow} />
    <path d="M -34 -46 L 34 -46 Q 52 0 38 46 L -38 46 Q -52 0 -34 -46 Z" fill={`url(#${id})`} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
    <path d="M -17 -46 Q -24 0 -19 46 M 17 -46 Q 24 0 19 46" fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.6} />
    <rect x={-40} y={-56} width={80} height={14} rx={7} fill="#C9743A" stroke="#FFFFFF" strokeWidth={4} />
    <rect x={-36} y={42} width={72} height={12} rx={6} fill="#C9743A" stroke="#FFFFFF" strokeWidth={4} />
    <ellipse cx={0} cy={66} rx={7} ry={11 + 3 * glow} fill="#FFC857" opacity={0.9} />
  </g>
);

export const FinaleLanterns: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const stg = Math.max(0.06, Math.min(0.3, (bye - 2.0) / 25));
  const start = Math.max(1.8, bye - 0.5 - 25 * stg);
  const dusk = smooth(c / 1.8) * 0.45;
  const sched: Sched = [[-9, "stand"]];
  for (let b = 2, j = 0; b < start - 0.4; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const lamps: React.ReactNode[] = [];
  const sparks: React.ReactNode[] = [];
  const people = IDS.map((i) => {
    const L = letters[i];
    const home = finHomes[i];
    const t = c - 0.1 - i * STEP;
    if (t < 0) return null;
    const tr = start + i * stg; // when this letter lets its lantern go
    const u = (c - tr) / 0.6;
    let m: Motion;
    let look: Look;
    let rot = 0;
    if (t < DROP_TOTAL) {
      m = drop(t, 700);
      look = still(t < FALL ? "jump" : "stand");
    } else {
      m = idle(c + i * 0.12, 6);
      look = poseAt(sched, c);
      rot = Math.sin(c * Math.PI * 0.5 + i * 0.6) * 3;
      if (u > 0 && u < 1) {
        m = { ...m, h: m.h + 40 * Math.sin(Math.PI * u) };
        look = still("wave");
      }
    }
    const col = mix(L.color, "#FFD86B", 0.45);
    const hold = { x: home.x + 92, y: home.y - home.h * 0.5 + Math.sin(c * 1.4 + i) * 5 }; // held small, beside the letter
    const grown = backOut(clamp01((t - DROP_TOTAL + 0.2) / 0.5));
    const fl = (c - tr) / FLY;
    if (fl <= 0) {
      if (grown > 0) lamps.push(<Lantern key={i} id={`ln${i}`} x={hold.x} y={hold.y} s={0.42 * grown} col={col} glow={0.3} tilt={Math.sin(c * 1.2 + i) * 4} />);
    } else if (fl < 1.1) {
      const e = Math.pow(fl, 1.35);
      const x = hold.x + Math.sin(fl * 5 + i) * 34 * Math.min(1, fl * 3) + 180 * e;
      const y = hold.y - (hold.y + 160) * e;
      lamps.push(<Lantern key={i} id={`ln${i}`} x={x} y={y} s={0.42 + 0.55 * Math.min(1, fl * 1.6) - 0.15 * fl} col={col} glow={Math.min(1, 0.3 + fl)} tilt={Math.sin(fl * 6 + i) * 8} />);
    }
    sparks.push(<Sparkle key={`s${i}`} x={hold.x} y={hold.y} t={(c - tr) / 1} color="#FFD86B" size={110} />);
    return (
      <React.Fragment key={L.upper}>
        <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
        <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
      </React.Fragment>
    );
  });
  const stars = Array.from({ length: 10 }, (_, k) => {
    const x = 120 + random(`lx${k}`) * 1680;
    const y = 50 + random(`ly${k}`) * 330;
    const tw = (0.6 + 0.4 * Math.sin(c * 2.4 + k * 1.3)) * smooth((c - start) / 2);
    return <path key={k} transform={`translate(${x} ${y}) scale(${tw * 0.6})`} d="M0 -12 L3.4 -3.4 L12 0 L3.4 3.4 L0 12 L-3.4 3.4 L-12 0 L-3.4 -3.4 Z" fill="#FFF6C4" stroke="#FFFFFF" strokeWidth={2} />;
  });
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, background: "linear-gradient(180deg, rgba(40,30,100,0.55) 0%, rgba(120,70,110,0.25) 70%, rgba(255,160,90,0.15) 100%)", opacity: dusk / 0.45 }} />
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{stars}</svg>
      {people}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{lamps}</svg>
      {sparks}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
