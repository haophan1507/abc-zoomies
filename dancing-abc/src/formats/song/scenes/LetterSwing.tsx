// Letter line, "swing" style: a swing with flower-wrapped ropes hangs from a small smiling cloud just under the letter strip, at the right; the letter swings in
// standing on its seat, one big swing from the right edge to the left; at the far left it lets go and leaps down with its
// arms up, landing with a squash beside its word card at full size. The empty swing keeps rocking, slower and slower, until
// the line ends, then the cloud drifts away to the right with the swing while the letter springs away in a sparkle.
// The cloud sits at x 1600 (y 125-245) and the swing lies behind the letter; the ropes carry their own colours, so they read on any backdrop.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, smooth, SPARKLE_AT, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const PX = 1600; // where the swing hangs from
const PY = 210; // the hook: under a small cloud, clear below the letter strip (nothing is drawn above y 120)
const ROPE = 450;
const AMP = 24; // degrees
const HALF = 1.5; // beats from one end of the swing to the other
const JUMP = 0.95; // beat the letter lets go (at the far left)
const LAND = 1.6; // beat it lands
const SIT_H = 290; // the letter's height on the seat
const GAP = 78; // half the distance between the two ropes at the seat

const Flower: React.FC<{ x: number; y: number; c: string }> = ({ x, y, c }) => (
  <g transform={`translate(${x} ${y})`}>
    {[0, 72, 144, 216, 288].map((a) => (
      <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 9} cy={Math.sin((a * Math.PI) / 180) * 9} r={7} fill={c} stroke="#FFFFFF" strokeWidth={2} />
    ))}
    <circle r={5} fill="#FFE066" />
  </g>
);

export const LetterSwing: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 0.75;
  const sched: Sched = [
    [-9, "wave"],
    [JUMP - 0.15, "jump"],
    [LAND - 0.05, "stand"],
    [LAND + 0.4, "wave"],
    [2.8, "action"],
  ];
  if (len > 5) for (let k = 3.6, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"]);

  // the swing: one big swing in, then it rocks down to rest (the angle is positive to the right)
  const t0 = b - JUMP;
  const ang = -AMP * Math.cos((Math.PI * t0) / HALF) * (t0 > 0 ? Math.exp(-t0 * 0.9) : 1);
  const rope = ROPE;
  const px = PX + 800 * Math.pow(smooth((b - EXIT - 0.1) / 1.1), 2); // the cloud drifts away at the end
  const rad = (ang * Math.PI) / 180;
  const sx = px + rope * Math.sin(rad);
  const sy = PY + rope * Math.cos(rad);

  const riding = b < JUMP;
  let x = sx;
  let foot = sy - 4;
  let height = SIT_H;
  let m: Motion = { h: 0, sx: 1, sy: 1, scale: 1 };
  let rot = ang;
  if (!riding && b < LAND) {
    const u = clamp01((b - JUMP) / (LAND - JUMP));
    const s0x = PX + ROPE * Math.sin((-AMP * Math.PI) / 180);
    const s0y = PY + ROPE * Math.cos((-AMP * Math.PI) / 180) - 4;
    x = s0x + (CHAR_X - s0x) * smooth(u);
    foot = s0y + (FOOT_Y - s0y) * (u * u * (1.6 - 0.6 * u));
    height = SIT_H + (CHAR_H - SIT_H) * smooth(u);
    m = { ...m, h: 110 * Math.sin(Math.PI * Math.min(1, u * 1.3)) };
    rot = -AMP * (1 - u) * 0.6;
  } else if (!riding && b < EXIT) {
    x = CHAR_X;
    foot = FOOT_Y;
    height = CHAR_H;
    const w = wobble(b - LAND, 0.2);
    m = { ...idle(b, 10), sx: 1 + w, sy: 1 - w };
    rot = Math.sin(b * Math.PI) * 2.5 * smooth((b - 2.0) / 0.4);
  } else if (!riding) {
    x = CHAR_X;
    foot = FOOT_Y;
    height = CHAR_H;
    m = leave(b - EXIT, 170);
    rot = 0;
  }
  const settled = b >= LAND && b < EXIT;
  const mv = sceneMove(settled ? shot.move : undefined, b, len, EXIT, shot.cues);

  // ropes and seat as one group turning about the hook
  const ropes = (
    <svg width={1} height={1} style={{ position: "absolute", left: px, top: PY, overflow: "visible", rotate: `${ang}deg`, transformOrigin: "0 0" }}>
      {[-GAP, GAP].map((rx) => (
        <g key={rx}>
          <line x1={rx * 0.3} y1={0} x2={rx} y2={rope} stroke="#FFFFFF" strokeWidth={13} strokeLinecap="round" />
          <line x1={rx * 0.3} y1={0} x2={rx} y2={rope} stroke="#C99A5B" strokeWidth={6} strokeLinecap="round" />
          {[0.18, 0.38, 0.58, 0.78].map((f, k) => (
            <Flower key={k} x={rx * (0.3 + 0.7 * f)} y={rope * f} c={k % 2 ? "#FF8FB1" : lighten(L.color, 0.3)} />
          ))}
        </g>
      ))}
      {rope > 30 ? (
        <g transform={`translate(0 ${rope})`}>
          <rect x={-GAP - 40} y={-4} width={GAP * 2 + 80} height={24} rx={12} fill={L.color} stroke="#FFFFFF" strokeWidth={6} />
          <rect x={-GAP - 26} y={0} width={GAP * 2 + 52} height={7} rx={3.5} fill={lighten(L.color, 0.6)} />
        </g>
      ) : null}
    </svg>
  );

  const cloud = (
    <svg width={1} height={1} style={{ position: "absolute", left: px, top: PY, overflow: "visible" }}>
      <ellipse cx={0} cy={-8} rx={140} ry={36} fill="#FFFFFF" stroke="#C8D6F6" strokeWidth={6} />
      {[[-72, -30, 38], [0, -42, 46], [72, -28, 40]].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill="#FFFFFF" stroke="#C8D6F6" strokeWidth={6} />
      ))}
      <ellipse cx={0} cy={-8} rx={132} ry={28} fill="#FFFFFF" />
      <circle cx={0} cy={-42} r={40} fill="#FFFFFF" />
      <path d="M -40 -20 q 12 -14 24 0 M 16 -20 q 12 -14 24 0" fill="none" stroke="#2B2350" strokeWidth={5} strokeLinecap="round" />
      <path d="M -14 -4 q 14 16 28 0 z" fill="#E0577A" stroke="#2B2350" strokeWidth={3.5} strokeLinejoin="round" />
      <circle cx={-62} cy={-6} r={11} fill="#FFB3C7" opacity={0.85} />
      <circle cx={62} cy={-6} r={11} fill="#FFB3C7" opacity={0.85} />
    </svg>
  );

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {ropes}
      {cloud}
      <Puff x={CHAR_X} y={FOOT_Y} t={b - LAND} spread={CHAR_H * 0.5} />
      <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={foot} height={height} m={mv.on ? withMove(m, mv.out) : m} rot={rot + mv.out.rot} spin={mv.out.spin} />
      <Sparkle x={CHAR_X} y={FOOT_Y - 260 - CHAR_H * 0.5} t={b - EXIT - SPARKLE_AT} color={L.color} size={240} />
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
