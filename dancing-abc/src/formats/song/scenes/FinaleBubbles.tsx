// Last line of the song, "bubbles" style: soap bubbles drift up all over the screen (big and small, pastel with a shine),
// and above every one of the 26 letters, as they drop into their three rows, a bubble swells with a wobble. Then, A to Z
// (or as fast as the shot allows), each letter bends and jumps up and touches its bubble: pop, a ring and a spray of
// droplets, a little "boing" squash as it lands. Everyone has popped by the goodbye, and a few bubbles go on floating
// round it. The pops run right up to the goodbye cue, so in a long shot the bubbles wait and wobble while the letters dance.
import React from "react";
import { random } from "remotion";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { backOut, clamp01, drop, DROP_TOTAL, FALL, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const STEP = 0.035;
const JUMP_T = 0.7; // beats a jump takes
const JUMP_H = 125;

/** a soap bubble: a clear pastel ball with a rim, a shine and a little sparkle */
const Bubble: React.FC<{ x: number; y: number; r: number; col: string; id: string; o?: number }> = ({ x, y, r, col, id, o = 1 }) => (
  <g opacity={o}>
    <defs>
      <radialGradient id={id} cx="0.4" cy="0.35" r="0.75">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.15} />
        <stop offset="0.75" stopColor={col} stopOpacity={0.22} />
        <stop offset="1" stopColor={col} stopOpacity={0.5} />
      </radialGradient>
    </defs>
    <circle cx={x} cy={y} r={r} fill={`url(#${id})`} stroke="#FFFFFF" strokeWidth={Math.max(3, r * 0.07)} strokeOpacity={0.9} />
    <path d={`M ${x - r * 0.62} ${y - r * 0.1} A ${r * 0.66} ${r * 0.66} 0 0 1 ${x - r * 0.12} ${y - r * 0.64}`} fill="none" stroke="#FFFFFF" strokeWidth={Math.max(4, r * 0.1)} strokeLinecap="round" opacity={0.9} />
    <circle cx={x + r * 0.45} cy={y + r * 0.42} r={r * 0.07} fill="#FFFFFF" opacity={0.8} />
  </g>
);

export const FinaleBubbles: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { confetti } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const stg = Math.max(0.09, Math.min(0.32, (bye - 2.0) / 25));
  const start = Math.max(1.9, bye - 0.8 - 25 * stg); // when A jumps
  const sched: Sched = [[-9, "stand"]];
  for (let b = 2, j = 0; b < start - 0.4; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const free: React.ReactNode[] = [];
  for (let k = 0; k < 16; k++) {
    const speed = 0.28 + random(`bs${k}`) * 0.3; // screens per 8 beats
    const phase = random(`bp${k}`);
    const u = (((c * speed) / 8 + phase) % 1 + 1) % 1;
    const r = 24 + random(`br${k}`) * 40;
    const x = random(`bx${k}`) * W + Math.sin(c * 0.9 + k * 2) * 40;
    free.push(<Bubble key={k} id={`fb${k}`} x={x} y={1150 - u * 1300} r={r} col={confetti[k % confetti.length]} o={smooth(c / 1.2)} />);
  }
  const mine: React.ReactNode[] = [];
  const front: React.ReactNode[] = [];
  const people = IDS.map((i) => {
    const L = letters[i];
    const home = finHomes[i];
    const t = c - 0.1 - i * STEP;
    if (t < 0) return null;
    const jt = start + i * stg; // when this letter jumps
    const u = (c - jt) / JUMP_T;
    const popAt = jt + 0.3;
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
        // crouch, spring up, come down with a squash
        const crouch = u < 0.18 ? Math.sin((u / 0.18) * Math.PI * 0.5) * 0.1 : 0;
        const air = u < 0.18 ? 0 : Math.sin(((u - 0.18) / 0.82) * Math.PI);
        m = { h: JUMP_H * air, sx: 1 + crouch - 0.05 * air, sy: 1 - crouch + 0.07 * air, scale: 1 };
        look = still("jump");
      } else if (u >= 1 && u < 1.4) {
        const s = Math.sin(((u - 1) / 0.4) * Math.PI) * 0.1;
        m = { h: 0, sx: 1 + s, sy: 1 - s, scale: 1 };
      }
    }
    // its own bubble, hanging above the head
    const hr = 46 + (i % 3) * 5;
    const bx = home.x + Math.sin(c * 1.1 + i) * 8;
    const by = home.y - home.h - hr - 14 + Math.sin(c * 1.6 + i * 0.8) * 6;
    const grown = backOut(clamp01((t - DROP_TOTAL + 0.3) / 0.6));
    const col = lighten(L.color, 0.2);
    if (c < popAt && grown > 0) {
      const wob = 1 + Math.sin(c * 10 + i) * 0.03 * (u > -0.8 ? 1 : 0.4);
      mine.push(<Bubble key={`m${i}`} id={`mb${i}`} x={bx} y={by} r={hr * grown * wob} col={col} />);
    } else if (c >= popAt && c < popAt + 0.6) {
      const p = (c - popAt) / 0.6;
      front.push(
        <g key={`p${i}`} opacity={1 - p}>
          <circle cx={bx} cy={by} r={hr * (1 + 0.5 * p)} fill="none" stroke="#FFFFFF" strokeWidth={7 * (1 - p) + 1} />
          {Array.from({ length: 8 }, (_, d) => {
            const a = (d / 8) * Math.PI * 2 + i;
            return <circle key={d} cx={bx + Math.cos(a) * hr * (0.9 + 1.4 * p)} cy={by + Math.sin(a) * hr * (0.9 + 1.4 * p) + 30 * p * p} r={8 * (1 - p) + 2} fill={d % 2 ? "#FFFFFF" : col} />;
          })}
        </g>,
      );
    }
    return (
      <React.Fragment key={L.upper}>
        <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
        <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
      </React.Fragment>
    );
  });
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{free}</svg>
      {people}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{mine}{front}</svg>
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
