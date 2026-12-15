// Intro, "rocket" style: a round-bellied toy rocket with a smiling porthole lowers itself onto the floor on a plume of flame,
// settles with a squash and a puff of steam, and its hatch swings open; the three friends hop out of the hatch one after
// another to their places, the set's title drops in and they wave and dance. As the intro ends they spring away and the empty
// rocket blasts off the top of the frame. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const RX = 960;
const HATCH_Y = FOOT_Y - 150; // middle of the hatch

const Flame: React.FC<{ beat: number; size: number }> = ({ beat, size }) => {
  if (size <= 0.02) return null;
  const f = 1 + 0.12 * Math.sin(beat * 26);
  return (
    <g transform={`translate(0 0) scale(${size} ${size * f})`} style={{ transformOrigin: "0px 0px" }}>
      <path d="M -62 0 Q -80 150 0 260 Q 80 150 62 0 Z" fill="#FF9F43" opacity={0.95} />
      <path d="M -36 0 Q -48 100 0 170 Q 48 100 36 0 Z" fill="#FFD93D" />
      <path d="M -16 0 Q -20 50 0 90 Q 20 50 16 0 Z" fill="#FFF6C8" />
    </g>
  );
};

export const IntroRocket: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const LAND = 2.0 * s;
  const OPEN = 2.5 * s;
  const body = mix("#F4F7FB", set.palette.goodbye, 0.12);
  const accent = mix("#E8505B", set.palette.goodbye, 0.2);
  const accent2 = letters[10].color;
  const u = Math.min(1, Math.max(0, (beat + 0.2) / LAND));
  const lift = Math.max(0, (beat - (len - 1.5)) / 1.1);
  const h = 1150 * Math.pow(1 - smooth(u * 0.6 + u * u * 0.4), 1.6) + 2200 * lift * lift;
  const descending = u < 1 && beat < LAND;
  const flame = descending ? 1 - 0.3 * u : lift > 0 ? Math.min(1.3, lift * 4) : 0;
  const tl = beat - LAND;
  const squash = tl > 0 && tl < 0.6 ? 0.07 * Math.sin((Math.PI * tl) / 0.6) * Math.exp(-tl * 2) * 2 : 0;
  const door = smooth((beat - OPEN) / (0.5 * s + 0.2)) * (lift > 0 ? 0 : 1);
  const closeShut = lift > 0 ? 1 - smooth(lift * 5) : 1;
  const hatchOpen = door * closeShut;
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <ellipse cx={RX} cy={FOOT_Y - 4} rx={170 * (1 - Math.min(0.6, h / 1500))} ry={22} fill={rgba(set.palette.ink, 0.14)} />
        <g transform={`translate(${RX} ${FOOT_Y - h}) scale(${1 + squash} ${1 - squash})`} style={{ transformOrigin: "0px 0px" }}>
          <Flame beat={beat} size={flame} />
          {/* fins and legs */}
          <path d="M -120 -260 Q -250 -180 -230 -20 L -110 -60 Z" fill={accent} stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          <path d="M 120 -260 Q 250 -180 230 -20 L 110 -60 Z" fill={accent} stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          {/* body */}
          <path d="M 0 -640 C 110 -560 150 -400 150 -250 C 150 -140 120 -50 110 0 L -110 0 C -120 -50 -150 -140 -150 -250 C -150 -400 -110 -560 0 -640 Z" fill={body} stroke="#FFFFFF" strokeWidth={9} />
          <path d="M 0 -640 C 60 -600 100 -540 120 -470 L -120 -470 C -100 -540 -60 -600 0 -640 Z" fill={accent} />
          <path d="M -105 -420 C -100 -520 -70 -580 -40 -610" fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" opacity={0.7} />
          <rect x={-150} y={-330} width={300} height={26} fill={accent2} opacity={0.9} />
          {/* porthole with a little smiling moon face */}
          <circle cx={0} cy={-400} r={52} fill="#BFE6FF" stroke={accent2} strokeWidth={12} />
          <circle cx={-16} cy={-410} r={6} fill="#35506B" />
          <circle cx={16} cy={-410} r={6} fill="#35506B" />
          <path d="M -16 -388 Q 0 -372 16 -388" fill="none" stroke="#35506B" strokeWidth={6} strokeLinecap="round" />
          {/* hatch: a dark doorway, and a door that swings open on its left hinge */}
          <rect x={-62} y={-215} width={124} height={170} rx={30} fill="#3B4660" />
          <g transform={`translate(-62 0) scale(${1 - 0.92 * hatchOpen} 1)`}>
            <rect x={0} y={-215} width={124} height={170} rx={30} fill={lighten(accent, 0.15)} stroke="#FFFFFF" strokeWidth={7} />
            <circle cx={100} cy={-130} r={9} fill="#FFFFFF" />
          </g>
        </g>
      </svg>
      {set.texts.introCast.map((uu, k) => {
        const x1 = CAST_X[k];
        const JT = 0.85;
        const start = OPEN + (0.3 + k * 0.5) * s;
        const t = beat - start;
        const j = Math.min(1, t / JT);
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        if (t < 0) return null;
        const x = RX + (x1 - RX) * smooth(j);
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (j < 1) m = { ...REST, h: 330 * Math.sin(Math.PI * j) - 10 + 0 * k, scale: 0.55 + 0.45 * smooth(j * 1.6) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "jump"], [start + JT, "stand"], [(5 + k * 0.2) * s, "wave"], [(6.2 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[uu.charCodeAt(0) - 65];
        return (
          <React.Fragment key={uu}>
            <Puff x={x1} y={FOOT_Y} t={t - JT} spread={180} />
            <Actor upper={uu} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && j >= 1 ? Math.sin(beat * Math.PI + k) * 3 : (1 - j) * (k - 1) * 14} />
            <Sparkle x={RX} y={HATCH_Y} t={t} color={L.color} size={240} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <Puff x={RX} y={FOOT_Y} t={tl} spread={300} />
      <DropTitle b={beat} len={len} from={OPEN + 1.2 * s} step={0.12 * s} />
    </>
  );
};
