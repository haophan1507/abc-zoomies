// Letter line, "boat" style: a little pool of rippling water drifts in from the right with a boat in the letter's colour; the
// letter stands in it, rocking gently, and the boat glides to a stop beside the word card with a ripple ring. A little orange
// fish leaps out of the water beside the boat now and then and splashes back. After the line the boat drifts away right.
// The pool is 600 px wide (x 990-1590) and sits under the letter's knees; it carries its own colours, so it reads on any backdrop.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, idle, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const START = -1.0; // beat the drift in begins
const STOP = 0.8; // beat the boat has stopped
const FROM = 860; // px right of its spot that the boat starts and ends
const WATER = FOOT_Y + 14; // the water line
const SIT = 62; // px above the water line that the letter's feet are (inside the hull)

const wave = (w: number, phase: number, amp: number) => {
  let d = `M ${-w} 40 L ${-w} 0`;
  const n = Math.round(w / 40);
  for (let k = 0; k < n; k++) {
    const x0 = -w + (k * 2 * w) / n;
    const x1 = -w + ((k + 1) * 2 * w) / n;
    d += ` Q ${(x0 + x1) / 2} ${-amp * Math.sin(phase + k)} ${x1} 0`;
  }
  return `${d} L ${w} 40 Z`;
};

/** the little leaping fish: u 0..1 over its jump */
const Fish: React.FC<{ x: number; u: number }> = ({ x, u }) => {
  const px = x + (u - 0.5) * 190;
  const py = WATER - 8 - 240 * 4 * u * (1 - u);
  const ang = (Math.atan2(240 * 4 * (2 * u - 1), 190) * 180) / Math.PI;
  return (
    <>
      <svg width={1} height={1} style={{ position: "absolute", left: px, top: py, overflow: "visible", rotate: `${ang}deg` }}>
        <path d="M -44 0 L -70 -20 L -66 0 L -70 20 Z" fill="#FF8A3D" stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
        <ellipse cx={0} cy={0} rx={46} ry={27} fill="#FFA24D" stroke="#FFFFFF" strokeWidth={6} />
        <ellipse cx={-4} cy={9} rx={32} ry={11} fill="#FFE0B0" />
        <circle cx={24} cy={-6} r={7} fill="#FFFFFF" />
        <circle cx={26} cy={-6} r={3.5} fill="#2B2350" />
        <path d="M 38 8 q 5 2 8 -3" fill="none" stroke="#C25A12" strokeWidth={3} strokeLinecap="round" />
      </svg>
      {[x - 95, x + 95].map((sx, k) =>
        (u < 0.18 && k === 0) || (u > 0.82 && k === 1) ? <div key={k} style={{ position: "absolute", left: sx - 24, top: WATER - 26, width: 48, height: 26, borderRadius: "50% 50% 0 0", background: "#FFFFFF", opacity: 0.85 }} /> : null,
      )}
    </>
  );
};

export const LetterBoat: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 1.2;
  const sched: Sched = [
    [-9, "stand"],
    [STOP - 0.3, "wave"],
    [2.2, "action"],
  ];
  if (len > 5) for (let k = 3.2, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "wave"]);

  let dx: number;
  if (b < EXIT) dx = FROM * Math.pow(1 - clamp01((b - START) / (STOP - START)), 3);
  else dx = FROM * 1.1 * Math.pow(clamp01((b - EXIT) / (len + 0.35 - EXIT)), 2);
  const moving = b < STOP || b > EXIT;
  const bob = Math.sin(b * 2.6) * (moving ? 7 : 5);
  const rock = Math.sin(b * 2.2) * (moving ? 3 : 2) + wobble(b - STOP, 3) * Math.sign(1);
  const settled = b >= STOP && b < EXIT;
  const w0 = wobble(b - STOP, 0.1);
  const m: Motion = { ...idle(b, 0), sx: 1 + w0, sy: 1 - w0, h: 0 };
  const mv = sceneMove(settled ? shot.move : undefined, b, len, EXIT, shot.cues);
  const x = CHAR_X + dx;
  const phase = b * 2.4;
  const rippleT = b - STOP;

  // a fish leaps now and then, once the boat is still
  const jumps = [1.3, 4.4].filter((s) => s + 0.7 < EXIT);
  const fishU = jumps.map((s) => (b - s) / 0.7).find((u) => u > 0 && u < 1);

  const hull = (front: boolean) => (
    <svg width={520} height={220} viewBox="-260 -170 520 220" style={{ position: "absolute", left: x - 260, top: WATER + bob - 170, overflow: "visible", rotate: `${rock}deg`, transformOrigin: "260px 170px" }}>
      {front ? (
        <>
          <path d="M -222 -76 L 222 -76 Q 206 -6 128 8 L -128 8 Q -206 -6 -222 -76 Z" fill={L.color} stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          <path d="M -214 -54 L 214 -54" stroke={lighten(L.color, 0.65)} strokeWidth={10} strokeLinecap="round" />
          <path d="M -190 -20 Q 0 6 190 -20" fill="none" stroke={mix(L.color, "#2B2350", 0.35)} strokeWidth={6} strokeLinecap="round" opacity={0.4} />
          {[-110, 0, 110].map((cx) => (
            <circle key={cx} cx={cx} cy={-34} r={16} fill={lighten(L.color, 0.75)} stroke="#FFFFFF" strokeWidth={6} />
          ))}
          <path d="M -222 -76 L -246 -100 M 222 -76 L 246 -100" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
          <path d="M -222 -76 L -246 -100 M 222 -76 L 246 -100" stroke={L.color} strokeWidth={6} strokeLinecap="round" />
        </>
      ) : (
        <path d="M -218 -84 L 218 -84 L 210 -70 L -210 -70 Z" fill={mix(L.color, "#2B2350", 0.35)} />
      )}
    </svg>
  );

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {/* the pool: a back layer of water behind the boat, shaded blue */}
      <svg width={640} height={140} viewBox="-320 -60 640 140" style={{ position: "absolute", left: x - 320, top: WATER - 60, overflow: "visible" }}>
        <ellipse cx={0} cy={8} rx={310} ry={34} fill="#5BB6EC" stroke="#FFFFFF" strokeWidth={7} />
        <ellipse cx={-70} cy={0} rx={120} ry={9} fill="#9BDAFF" opacity={0.7} />
        {rippleT > 0 && rippleT < 1 ? <ellipse cx={0} cy={10} rx={150 + rippleT * 150} ry={14 + rippleT * 14} fill="none" stroke="#FFFFFF" strokeWidth={5} opacity={1 - rippleT} /> : null}
      </svg>
      {fishU !== undefined ? <Fish x={x + 270} u={fishU} /> : null}
      {hull(false)}
      <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={WATER - SIT + bob} height={CHAR_H} m={mv.on ? withMove(m, mv.out) : m} rot={rock * 0.8 + mv.out.rot} spin={mv.out.spin} />
      {hull(true)}
      {/* the front waves, drifting past the hull's bottom */}
      <svg width={640} height={90} viewBox="-320 -20 640 90" style={{ position: "absolute", left: x - 320, top: WATER - 8 + bob * 0.6, overflow: "visible" }}>
        <path d={wave(290, phase, 12)} fill="#3FA2E0" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
        <path d={wave(250, phase + 2, 8)} fill="#6CC1F2" opacity={0.0} />
      </svg>
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
