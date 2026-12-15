// Intro, "train" style: a little steam train (an engine and three coloured wagons, one friend riding in each) chugs in from
// the left puffing smoke and rolls to a stop; the three friends hop down from their wagons to the ground in front, the set's
// title drops in letter by letter and they wave and dance. As the intro ends they spring away and the train rolls off to
// the right. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const ENGINE_X = 1760;
const AWAY = 2300; // px the train starts left of its stop
const RAIL_Y = 862;
const FLOOR_ON_WAGON = 770; // where a friend stands while riding

const Wheel: React.FC<{ x: number; r: number; turn: number }> = ({ x, r, turn }) => (
  <g transform={`translate(${x} ${RAIL_Y - r}) rotate(${turn})`}>
    <circle r={r} fill="#4A4A55" stroke="#FFFFFF" strokeWidth={6} />
    <circle r={r * 0.35} fill="#C9CCD6" />
    {[0, 1, 2].map((a) => (
      <rect key={a} x={-3} y={-r * 0.85} width={6} height={r * 1.7} fill="#C9CCD6" transform={`rotate(${a * 60})`} />
    ))}
  </g>
);

export const IntroTrain: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const ARRIVE = 2.4 * s;
  const u = Math.min(1, Math.max(0, (beat + 0.2) / ARRIVE));
  const depart = Math.min(1, Math.max(0, (beat - (len - 1.4)) / 1.2));
  const off = -AWAY * (1 - u) * (1 - u) + 2400 * depart * depart;
  const turn = off * 0.9;
  const bodyColor = mix("#E8505B", set.palette.goodbye, 0.2);
  const wagon = (k: number) => {
    const c = letters[(k * 8 + 4) % 26].color;
    const x = CAST_X[k] + off;
    return (
      <g key={k} transform={`translate(${x} 0)`}>
        <rect x={-188} y={655} width={376} height={190} rx={22} fill={c} stroke="#FFFFFF" strokeWidth={8} />
        <rect x={-188} y={805} width={376} height={26} fill={mix(c, "#000000", 0.2)} />
        <rect x={188} y={800} width={40} height={10} fill="#4A4A55" />
        <Wheel x={-110} r={36} turn={turn} />
        <Wheel x={110} r={36} turn={turn} />
      </g>
    );
  };
  const ex = ENGINE_X + off;
  const smoke = Array.from({ length: 5 }, (_, j) => {
    const p = ((beat * 0.8 + j / 5) % 1 + 1) % 1;
    return <circle key={j} cx={ex + 90 - p * 140 * (1 - depart)} cy={560 - p * 230} r={30 + p * 40} fill="#FFFFFF" opacity={(1 - p) * 0.85} />;
  });
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <rect x={-50} y={RAIL_Y} width={W + 100} height={16} rx={8} fill="#7A5A3A" opacity={0.85} />
        {[0, 1, 2].map(wagon)}
        {/* coupling bars between the cars */}
        {[0, 1, 2].map((k) => (
          <rect key={k} x={CAST_X[k] + off + 186} y={810} width={k < 2 ? 30 : 14} height={14} fill="#4A4A55" />
        ))}
        <g transform={`translate(${ex} 0)`}>
          <rect x={-200} y={690} width={300} height={155} rx={20} fill={bodyColor} stroke="#FFFFFF" strokeWidth={8} />
          <rect x={100} y={720} width={110} height={125} rx={16} fill={lighten(bodyColor, 0.2)} stroke="#FFFFFF" strokeWidth={8} />
          <rect x={-200} y={590} width={190} height={130} rx={18} fill={lighten(bodyColor, 0.1)} stroke="#FFFFFF" strokeWidth={8} />
          <rect x={-170} y={615} width={80} height={70} rx={14} fill="#CFEFFF" />
          <rect x={-215} y={570} width={220} height={30} rx={14} fill="#4A4A55" />
          <rect x={60} y={595} width={60} height={100} rx={10} fill="#4A4A55" stroke="#FFFFFF" strokeWidth={6} />
          <rect x={50} y={575} width={80} height={28} rx={12} fill="#4A4A55" />
          <circle cx={30} cy={760} r={9} fill="#35506B" />
          <circle cx={78} cy={760} r={9} fill="#35506B" />
          <path d="M 28 785 Q 54 808 82 785" fill="none" stroke="#35506B" strokeWidth={7} strokeLinecap="round" />
          <circle cx={175} cy={778} r={20} fill="#F6C445" stroke="#FFFFFF" strokeWidth={5} />
          <Wheel x={-130} r={42} turn={turn} />
          <Wheel x={-20} r={42} turn={turn} />
          <Wheel x={110} r={32} turn={turn} />
        </g>
        {smoke}
      </svg>
      {set.texts.introCast.map((uu, k) => {
        const x1 = CAST_X[k];
        const hop0 = (2.7 + k * 0.4) * s;
        const j = Math.min(1, Math.max(0, (beat - hop0) / Math.max(0.5, 0.8 * s)));
        const ride = j <= 0;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const e = smooth(j);
        const x = ride ? x1 + off : x1;
        const footY = FLOOR_ON_WAGON + (FOOT_Y - FLOOR_ON_WAGON) * e;
        const hgt = CAST_H * (0.55 + 0.45 * e);
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (j < 1) m = { ...REST, h: ride ? 6 * Math.abs(Math.sin(beat * 6 + k)) : 120 * Math.sin(Math.PI * j) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "wave"], [hop0 - 0.1, "jump"], [hop0 + 0.8, "stand"], [(5.2 + k * 0.2) * s, "wave"], [(6.4 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[uu.charCodeAt(0) - 65];
        return (
          <React.Fragment key={uu}>
            <Puff x={x1} y={FOOT_Y} t={(beat - hop0) / s - 0.8} spread={170} />
            <Actor upper={uu} look={look} x={x} footY={footY} height={hgt} m={m} rot={te < 0 && j >= 1 ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={3.4 * s} step={0.12 * s} />
    </>
  );
};
