// Letter line, "spring" style: a box in the letter's colour pops up at the right edge with the letter crouched inside; its
// spring shoots the letter up and across in a somersault to land beside its word card at full size, while the spring
// wobbles back into the box. After the line the letter springs away in a sparkle and the box shrinks.
// The box stays right of the letter (x 1590-1810) and behind it; it carries its own colours, so it reads on any backdrop.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, REST, smooth, SPARKLE_AT, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const BOX_X = 1700;
const BOX_W = 230;
const BOX_H = 130;
const RIDE_H = 250; // the letter's height while it is in the box and in the air
const CROUCH = -0.2; // beat the spring starts to compress
const SHOOT = 0.0; // beat it lets go
const FLY = 0.2; // beat the letter leaves the spring
const LAND = 0.85; // beat it lands
const REACH = 200; // px the spring stretches to

/** the box's coil: from the box top (0,0) up `h` px, as a zigzag */
const Coil: React.FC<{ h: number }> = ({ h }) => {
  const turns = 6;
  let d = "M 0 0";
  for (let k = 0; k < turns; k++) {
    const y0 = -(h * k) / turns;
    const y1 = -(h * (k + 0.5)) / turns;
    d += ` L -42 ${y0 - h / turns / 4} L 42 ${y1 - h / turns / 4}`;
  }
  d += ` L 0 ${-h}`;
  return (
    <>
      <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={17} strokeLinejoin="round" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#9AA9D0" strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" />
    </>
  );
};

export const LetterSpring: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 0.75;
  const sched: Sched = [
    [-9, "stand"],
    [FLY - 0.05, "jump"],
    [LAND, "stand"],
    [LAND + 0.4, "wave"],
    [2.2, "action"],
  ];
  if (len > 5) for (let k = 3.2, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"]);

  const boxSize = b < EXIT + 0.3 ? popIn(b + 0.9, 0.45) : 1 - smooth((b - EXIT - 0.3) / 0.3);
  const boxTop = FOOT_Y - BOX_H;
  // the spring: compresses, shoots up with the letter, wobbles back
  let ext: number;
  if (b < CROUCH) ext = 0;
  else if (b < SHOOT) ext = -28 * smooth((b - CROUCH) / (SHOOT - CROUCH));
  else if (b < FLY) ext = -28 + (REACH + 28) * smooth((b - SHOOT) / (FLY - SHOOT));
  else ext = Math.max(0, REACH * Math.exp(-(b - FLY) * 5) * Math.cos((b - FLY) * 13));

  let x = BOX_X;
  let foot = FOOT_Y - 105 - Math.min(0, ext) * -1 + (b < SHOOT ? 0 : 0);
  let height = RIDE_H;
  let m: Motion = REST;
  let spin = 0;
  let inBox = true;
  if (b < FLY) {
    foot = b < CROUCH ? FOOT_Y - 105 : FOOT_Y - 105 - ext;
    const sq = b >= CROUCH && b < SHOOT ? 0.14 * smooth((b - CROUCH) / (SHOOT - CROUCH)) : 0;
    m = { ...REST, sx: 1 + sq, sy: 1 - sq };
    if (b > SHOOT) inBox = foot > boxTop + 20;
  } else if (b < LAND) {
    inBox = false;
    const u = clamp01((b - FLY) / (LAND - FLY));
    const s = smooth(u);
    const start = FOOT_Y - 105 - REACH;
    x = BOX_X + (CHAR_X - BOX_X) * s;
    foot = start + (FOOT_Y - start) * (u * u);
    height = RIDE_H + (CHAR_H - RIDE_H) * s;
    m = { ...REST, h: 230 * Math.sin(Math.PI * u) };
    spin = -360 * s;
  } else if (b < EXIT) {
    inBox = false;
    x = CHAR_X;
    foot = FOOT_Y;
    height = CHAR_H;
    const w = wobble(b - LAND, 0.14);
    m = { ...idle(b, 10), sx: 1 + w, sy: 1 - w };
  } else {
    inBox = false;
    x = CHAR_X;
    foot = FOOT_Y;
    height = CHAR_H;
    m = leave(b - EXIT, 170);
  }
  const settled = b >= LAND && b < EXIT;
  const mv = sceneMove(settled ? shot.move : undefined, b, len, EXIT, shot.cues);
  const rot = settled ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 1.6) / 0.4) : 0;
  const flying = b >= FLY && b < LAND;
  const cLen = b < SHOOT ? Math.max(18, 42 + ext) : Math.max(18, ext + 42);

  const box = (front: boolean) => (
    <svg width={BOX_W + 80} height={BOX_H + 300} viewBox={`${-BOX_W / 2 - 40} ${-BOX_H - 300} ${BOX_W + 80} ${BOX_H + 300}`} style={{ position: "absolute", left: BOX_X - BOX_W / 2 - 40, top: FOOT_Y - BOX_H - 300 - 0, overflow: "visible", scale: boxSize, transformOrigin: `${BOX_W / 2 + 40}px ${BOX_H + 300}px` }}>
      <g transform={`translate(0 ${-BOX_H + 6})`}>
        {front ? null : (
          <>
            {/* the open flaps, then the coil standing out of the box */}
            <path d={`M ${-BOX_W / 2} 0 L ${-BOX_W / 2 - 34} -48 L ${-BOX_W / 2 + 40} -58 Z`} fill={lighten(L.color, 0.3)} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
            <path d={`M ${BOX_W / 2} 0 L ${BOX_W / 2 + 34} -48 L ${BOX_W / 2 - 40} -58 Z`} fill={lighten(L.color, 0.3)} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
            {!flying && b < FLY ? null : <Coil h={cLen} />}
          </>
        )}
      </g>
      {front ? (
        <g transform={`translate(0 ${-BOX_H})`}>
          <rect x={-BOX_W / 2} y={0} width={BOX_W} height={BOX_H} rx={18} fill={L.color} stroke="#FFFFFF" strokeWidth={8} />
          <rect x={-BOX_W / 2 + 14} y={BOX_H * 0.55} width={BOX_W - 28} height={BOX_H * 0.3} rx={10} fill={mix(L.color, "#2B2350", 0.3)} opacity={0.3} />
          <circle cx={-34} cy={BOX_H * 0.3} r={14} fill="#FFFFFF" />
          <circle cx={34} cy={BOX_H * 0.3} r={14} fill="#FFFFFF" />
          <circle cx={-34} cy={BOX_H * 0.3 - (b > FLY ? 4 : 0)} r={7} fill="#2B2350" />
          <circle cx={34} cy={BOX_H * 0.3 - (b > FLY ? 4 : 0)} r={7} fill="#2B2350" />
          <path d={b > SHOOT - 0.1 && b < LAND ? "M -16 52 q 16 22 32 0 z" : "M -16 56 q 16 10 32 0"} fill={b > SHOOT - 0.1 && b < LAND ? "#B23A5A" : "none"} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : null}
    </svg>
  );

  const actor = <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={foot} height={height} m={mv.on ? withMove(m, mv.out) : m} rot={rot + mv.out.rot} spin={spin + mv.out.spin} />;
  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {boxSize > 0.01 ? box(false) : null}
      {inBox && b < FLY ? actor : null}
      {boxSize > 0.01 && inBox && b < FLY ? box(true) : null}
      {boxSize > 0.01 && !(inBox && b < FLY) ? box(true) : null}
      {!(inBox && b < FLY) ? actor : null}
      {Array.from({ length: 9 }, (_, k) => {
        const t = (b - FLY - 0.02) / 0.8;
        if (t <= 0 || t >= 1) return null;
        const a = -Math.PI * (0.1 + 0.8 * (k / 8)) - 0.0;
        const r = 40 + t * (170 + (k % 3) * 40);
        return <div key={k} style={{ position: "absolute", left: BOX_X + Math.cos(a) * r - 9, top: FOOT_Y - BOX_H - 120 + Math.sin(a) * r + t * t * 120, width: 18, height: 18, borderRadius: k % 2 ? "50%" : 4, background: k % 3 === 0 ? "#FFE066" : k % 3 === 1 ? lighten(L.color, 0.4) : "#FF8FB1", opacity: 1 - t, rotate: `${k * 50 + t * 200}deg` }} />;
      })}
      <Puff x={CHAR_X} y={FOOT_Y} t={b - LAND} spread={CHAR_H * 0.5} />
      <Sparkle x={CHAR_X} y={FOOT_Y - 260 - CHAR_H * 0.5} t={b - EXIT - SPARKLE_AT} color={L.color} size={240} />
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
