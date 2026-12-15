// Letter line, "skate" style: the letter whooshes in from the left standing on a skateboard in its colour, brakes beside its
// word card (the nose lifts, the letter leans back, stars spray from the wheels), then pops a kick-flip: the board spins
// under it while it hops. It dances on the board; after the line it crouches and the board shoots off to the right.
// The board is only 330 px wide and 60 high, on the floor under the letter; the whoosh crosses the word card before the
// card appears (b < 0) and a star trail follows it. It carries its own colours, so it reads on any backdrop.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, idle, smooth, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const START = -0.9; // beat the whoosh begins
const STOP = 0.5; // beat the board has stopped
const FROM = CHAR_X + 420; // px the board starts left of the spot
const DECK = 46; // px the letter's feet are above the floor, on the deck
const FLIP_AT = 1.15; // beat of the kick-flip
const FLIP_T = 0.55;

const starD = (() => {
  const pts: string[] = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = k % 2 === 0 ? 1 : 0.45;
    pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
})();

const Board: React.FC<{ x: number; y: number; color: string; tilt: number; flip: number; spin: number }> = ({ x, y, color, tilt, flip, spin }) => {
  const dark = mix(color, "#2B2350", 0.4);
  return (
    <svg width={360} height={120} viewBox="-180 -100 360 120" style={{ position: "absolute", left: x - 180, top: y - 100, overflow: "visible", rotate: `${tilt}deg`, transformOrigin: "180px 100px" }}>
      <ellipse cx={0} cy={2} rx={160} ry={8} fill="#2B2350" opacity={0.12} />
      {[-90, 90].map((cx) => (
        <g key={cx} transform={`translate(${cx} -16)`}>
          <rect x={-18} y={-22} width={36} height={14} rx={6} fill="#AEB7CF" stroke="#FFFFFF" strokeWidth={4} />
          <g transform={`rotate(${spin})`}>
            <circle r={17} fill="#FFE066" stroke="#FFFFFF" strokeWidth={5} />
            <line x1={-9} y1={0} x2={9} y2={0} stroke="#E0A92E" strokeWidth={4} strokeLinecap="round" />
          </g>
        </g>
      ))}
      <g transform={`translate(0 -46) scale(1 ${flip})`}>
        <path d="M -166 -16 Q -156 0 -132 4 L 132 4 Q 156 0 166 -16 Q 172 14 140 20 L -140 20 Q -172 14 -166 -16 Z" fill={color} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
        <path d="M -126 8 L 126 8" stroke={lighten(color, 0.6)} strokeWidth={5} strokeLinecap="round" opacity={0.9} />
        <path d="M -126 16 L 126 16" stroke={dark} strokeWidth={4} strokeLinecap="round" opacity={0.35} />
        <circle cx={0} cy={11} r={5} fill="#FFFFFF" opacity={0.9} />
      </g>
    </svg>
  );
};

export const LetterSkate: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 1.1;
  const sched: Sched = [
    [-9, "lean"],
    [STOP - 0.1, "stand"],
    [STOP + 0.5, "wave"],
    [FLIP_AT - 0.1, "jump"],
    [FLIP_AT + FLIP_T, "stand"],
    [2.6, "action"],
  ];
  if (len > 5) for (let k = 3.6, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT - 0.05, "lean"]);

  // the board's travel: whoosh in with a long brake, stand, crouch and shoot off
  let dx = 0;
  let tilt = 0;
  let lean = 0;
  let m: Motion = { h: 0, sx: 1, sy: 1, scale: 1 };
  const arrive = clamp01((b - START) / (STOP - START));
  if (b < EXIT) {
    dx = -FROM * Math.pow(1 - arrive, 3);
    const brake = b > STOP - 0.45 && b < STOP + 0.35 ? Math.sin(((b - (STOP - 0.45)) / 0.8) * Math.PI) : 0;
    tilt = -13 * brake;
    lean = (arrive < 1 ? -7 * (1 - arrive) : 0) - 8 * brake;
  } else {
    const t = b - EXIT;
    const crouch = smooth(t / 0.25);
    const go = clamp01((t - 0.2) / 1.2);
    dx = (W - CHAR_X + 420) * go * go;
    lean = 9 * Math.min(1, go * 4);
    m = { ...m, sx: 1 + 0.08 * crouch * (1 - go), sy: 1 - 0.1 * crouch * (1 - go) };
  }
  // the kick-flip: a hop with the board turning over once underneath
  const fu = clamp01((b - FLIP_AT) / FLIP_T);
  const hop = b >= FLIP_AT && b < FLIP_AT + FLIP_T ? 130 * Math.sin(Math.PI * fu) : 0;
  const flip = b >= FLIP_AT && b < FLIP_AT + FLIP_T ? Math.cos(2 * Math.PI * smooth(fu)) : 1;
  const settled = b > STOP + 0.3 && b < EXIT;
  if (settled) {
    const w = wobble(b - FLIP_AT - FLIP_T, 0.14);
    const i2 = idle(b, 0);
    m = { ...m, sx: i2.sx + w, sy: i2.sy - w };
  }
  const mv = sceneMove(settled && b < FLIP_AT - 0.2 || b > FLIP_AT + FLIP_T + 0.2 ? shot.move : undefined, b, len, EXIT, shot.cues);
  const x = CHAR_X + dx;
  const rot = lean + mv.out.rot + (settled ? Math.sin(b * Math.PI) * 2 * smooth((b - 1.6) / 0.4) : 0);
  const wheelSpin = (dx + (mv.on ? mv.out.dx : 0)) * 3.2;
  // stars spray behind the board while it brakes and trails behind it as it goes
  const sprayT = b - (STOP - 0.35);
  const goT = b - EXIT - 0.2;

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      <Board x={x + mv.out.dx} y={FOOT_Y - hop} color={L.color} tilt={tilt} flip={flip} spin={wheelSpin} />
      <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={FOOT_Y - DECK} height={CHAR_H} m={mv.on ? withMove({ ...m, h: m.h + hop }, mv.out) : { ...m, h: m.h + hop }} rot={rot} spin={mv.out.spin} />
      {Array.from({ length: 5 }, (_, k) => {
        const t = sprayT - k * 0.07;
        if (t < 0 || t > 0.7) return null;
        const p = t / 0.7;
        return (
          <svg key={k} width={1} height={1} style={{ position: "absolute", left: x - 150 - p * (60 + k * 22), top: FOOT_Y - 30 - p * (50 + (k % 3) * 40) + p * p * 70, overflow: "visible", opacity: 1 - p, rotate: `${k * 40 + p * 90}deg` }}>
            <path d={starD} transform={`scale(${16 + (k % 2) * 8})`} fill={k % 2 ? "#FFE066" : lighten(L.color, 0.4)} stroke="#FFFFFF" strokeWidth={0.18} />
          </svg>
        );
      })}
      {goT > 0
        ? Array.from({ length: 4 }, (_, k) => {
            const t = goT - k * 0.08;
            if (t < 0 || t > 0.7) return null;
            const p = t / 0.7;
            return (
              <svg key={k} width={1} height={1} style={{ position: "absolute", left: x - 190 - k * 30, top: FOOT_Y - 40 - (k % 2) * 40, overflow: "visible", opacity: 1 - p }}>
                <path d={starD} transform={`scale(${14 + k * 3})`} fill={k % 2 ? "#FFE066" : lighten(L.color, 0.4)} stroke="#FFFFFF" strokeWidth={0.18} />
              </svg>
            );
          })
        : null}
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
