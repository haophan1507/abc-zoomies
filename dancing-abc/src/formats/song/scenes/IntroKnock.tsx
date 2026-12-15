// Intro, "knock" style: a chunky front door with a doormat stands in the middle. Three knocks (a ripple and a little yellow
// burst each time) make it jolt on its feet; then the door swings open on its left hinge onto a warm glow and the three
// friends burst out one after another, hopping to their places. The set's title drops in and they wave and dance. As the
// intro ends the friends spring away and the door shrinks out of sight. Laid out for 8 beats; a shorter intro squeezes its
// early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const DX = 960;
const DW = 340;
const DH = 560;
const TOP = FOOT_Y - DH;
const FRAME = 26;

const burst = (cx: number, cy: number, p: number, color: string) => {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const r0 = 26 + p * 30;
    const r1 = 50 + p * 70;
    return <line key={i} x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0} x2={cx + Math.cos(a) * r1} y2={cy + Math.sin(a) * r1} stroke={color} strokeWidth={9} strokeLinecap="round" opacity={1 - p} />;
  });
  return <g>{rays}<circle cx={cx} cy={cy} r={30 + p * 90} fill="none" stroke="#FFFFFF" strokeWidth={8} opacity={(1 - p) * 0.9} /></g>;
};

export const IntroKnock: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const wood = mix("#8A5A3A", set.palette.goodbye, 0.1);
  const leaf = mix("#3E9AD9", set.palette.goodbye, 0.25);
  const KNOCKS = [1.0, 1.6, 2.2].map((k) => k * s);
  const OPEN = 3.0 * s;
  const open = smooth((beat - OPEN) / (0.7 * s + 0.15));
  const away = smooth((beat - (len - 1.3)) / 0.9);
  const appear = Math.min(1.03, popIn(beat + 0.3, 0.5));
  let shake = 0;
  let ripple = -1;
  let hit = -1;
  KNOCKS.forEach((tk, i) => {
    const dt = beat - tk;
    if (dt >= 0 && dt < 0.6) {
      shake += 8 * Math.exp(-dt * 9) * Math.cos(dt * 34);
      ripple = dt / 0.6;
      hit = i;
    }
  });
  const sc = appear * (1 - away);
  const hx = DX - 70;
  const hy = FOOT_Y - 330;
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {open > 0 && away < 1 ? <circle cx={DX} cy={FOOT_Y - 280} r={420 * (0.6 + 0.4 * open)} fill="#FFF1B8" opacity={0.45 * open * (1 - away)} /> : null}
        <rect x={DX - 170} y={FOOT_Y - 24} width={340} height={30} rx={14} fill={letters[12].color} stroke="#FFFFFF" strokeWidth={6} transform={`translate(${DX} ${FOOT_Y}) scale(${sc}) translate(${-DX} ${-FOOT_Y})`} />
        <g transform={`translate(${DX + shake} ${FOOT_Y}) scale(${sc}) rotate(${shake * 0.15}) translate(${-DX} ${-FOOT_Y})`}>
          <rect x={DX - DW / 2 - FRAME} y={TOP - FRAME} width={DW + FRAME * 2} height={DH + FRAME} rx={34} fill={wood} stroke="#FFFFFF" strokeWidth={8} />
          <rect x={DX - DW / 2} y={TOP} width={DW} height={DH} rx={14} fill="url(#glow)" />
          <defs>
            <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFF6C9" />
              <stop offset="1" stopColor="#FFC66B" />
            </linearGradient>
          </defs>
          {/* the door leaf, hinged on its left edge */}
          <g transform={`translate(${DX - DW / 2} 0) scale(${1 - 0.88 * open} 1)`}>
            <rect x={0} y={TOP} width={DW} height={DH} rx={14} fill={leaf} stroke="#FFFFFF" strokeWidth={6} />
            <rect x={34} y={TOP + 40} width={DW - 68} height={170} rx={20} fill={lighten(leaf, 0.2)} />
            <circle cx={DW / 2} cy={TOP + 125} r={50} fill="#CFEFFF" stroke="#FFFFFF" strokeWidth={8} />
            <rect x={34} y={TOP + 250} width={DW - 68} height={250} rx={20} fill={mix(leaf, "#000000", 0.08)} />
            <circle cx={DW - 40} cy={TOP + 300} r={16} fill="#F6C445" stroke="#FFFFFF" strokeWidth={5} />
            <circle cx={DW / 2 - 70 + 70} cy={TOP + 230} r={0} fill="none" />
          </g>
          {ripple >= 0 ? burst(hx, hy, ripple, hit === 1 ? "#FFB703" : "#FFD93D") : null}
        </g>
      </svg>
      {set.texts.introCast.map((u, k) => {
        const x1 = CAST_X[k];
        const JT = 0.9;
        const start = OPEN + (0.25 + k * 0.4) * s;
        const t = beat - start;
        if (t < 0) return null;
        const j = Math.min(1, t / JT);
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const x = DX + (x1 - DX) * smooth(j);
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (j < 1) m = { ...REST, h: 90 * Math.abs(Math.sin(Math.PI * 2 * j)) * (1 - 0.3 * j), scale: 0.6 + 0.4 * smooth(j * 2) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "jump"], [start + JT, "stand"], [(5 + k * 0.2) * s, "wave"], [(6.2 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x1} y={FOOT_Y} t={t - JT} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && j >= 1 ? Math.sin(beat * Math.PI + k) * 3 : (1 - j) * (k - 1) * 12} />
            <Sparkle x={DX} y={FOOT_Y - 300} t={t} color={L.color} size={240} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
        <ellipse cx={DX} cy={FOOT_Y + 6} rx={0} ry={0} fill={rgba(set.palette.ink, 0.1)} />
      </svg>
      <DropTitle b={beat} len={len} from={OPEN + 1.3 * s} step={0.12 * s} />
    </>
  );
};
