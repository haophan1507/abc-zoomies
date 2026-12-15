// Last line of the song, "marching band" style: the 26 letters march in from the left in their three rows, stepping on
// every beat (a hop and a swing), each carrying an instrument that answers the beat: a drum (every third letter) whose
// sticks tap and flash a ring, a trumpet that puffs out a little musical note, or a small flag that flutters. They march
// in place in the middle while the notes float up; then they march off to the right, the back row first, out of the frame,
// and the goodbye stays. The drums and trumpets keep their own colours on any set.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, smooth, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const IN_T = 2.4;
const OUT_T = 2.6;
const ROW_LAG = 0.3; // beats between the rows leaving (and arriving)
const rowOf = (i: number) => (i < 9 ? 0 : i < 18 ? 1 : 2);

const Note: React.FC<{ x: number; y: number; u: number; color: string }> = ({ x, y, u, color }) => (
  <g transform={`translate(${x + Math.sin(u * 7) * 16} ${y - 150 * u}) scale(${0.7 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.2))})`} opacity={1 - u * u}>
    <ellipse cx={0} cy={0} rx={13} ry={10} fill={color} stroke="#FFFFFF" strokeWidth={4} transform="rotate(-20)" />
    <path d="M 11 -3 L 11 -38 Q 26 -32 24 -18" fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" />
    <path d="M 11 -3 L 11 -38 Q 26 -32 24 -18" fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" />
  </g>
);

export const FinaleMarching: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink, confetti } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const leaveAt = Math.max(bye + 0.6, Math.min(len - OUT_T - ROW_LAG * 2 - 0.3, bye + 8), 3);
  const sched: Sched = [[-9, "stand"], [leaveAt - 0.3, "wave"]];
  const props: React.ReactNode[] = [];
  const notes: React.ReactNode[] = [];
  const people = IDS.map((i) => {
    const r = rowOf(i);
    const home = finHomes[i];
    const L = letters[i];
    const inU = smooth((c + 0.3 - r * ROW_LAG) / IN_T);
    const outU = clamp01((c - leaveAt - (2 - r) * ROW_LAG) / OUT_T);
    const dx = -(W + 200) * (1 - inU) + (W + 200) * outU * outU;
    const x = home.x + dx;
    if (x < -200 || x > W + 200) return null;
    const hop = Math.abs(Math.sin(Math.PI * c)) * 24;
    const m: Motion = { h: hop, sx: 1 + 0.02 * Math.cos(2 * Math.PI * c), sy: 1 - 0.02 * Math.cos(2 * Math.PI * c), scale: 1 };
    const rot = Math.sin(Math.PI * c) * 4 + (inU < 1 ? 3 : 0);
    const foot = home.y;
    const h = home.h;
    const kind = i % 3;
    const my = foot - hop;
    if (kind === 0) {
      // drum: in front of the belly; the stick taps on the beat
      const hit = Math.max(0, 1 - ((c % 1) / 0.25));
      props.push(
        <g key={`d${i}`} transform={`translate(${x} ${my - h * 0.34})`}>
          <ellipse cx={0} cy={26} rx={44} ry={14} fill={rgba(ink, 0.12)} />
          <rect x={-42} y={-22} width={84} height={50} rx={12} fill="#E5513D" stroke="#FFFFFF" strokeWidth={6} />
          <rect x={-42} y={-26} width={84} height={16} rx={8} fill="#FFFFFF" />
          {[-24, -8, 8, 24].map((sx) => <path key={sx} d={`M ${sx} -10 L ${sx + 8} 24 L ${sx + 16} -10`} fill="none" stroke="#F6C445" strokeWidth={4} strokeLinejoin="round" />)}
          <line x1={-52} y1={-46 - hit * 6} x2={-14} y2={-24} stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" />
          <circle cx={-54} cy={-48 - hit * 6} r={9} fill="#F6C445" stroke="#FFFFFF" strokeWidth={3} />
          <line x1={52} y1={-46 + hit * 6} x2={14} y2={-24} stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" />
          <circle cx={54} cy={-48 + hit * 6} r={9} fill="#F6C445" stroke="#FFFFFF" strokeWidth={3} />
          {hit > 0 ? <ellipse cx={0} cy={-22} rx={48 + 30 * (1 - hit)} ry={10 + 8 * (1 - hit)} fill="none" stroke="#FFFFFF" strokeWidth={5} opacity={hit} /> : null}
        </g>,
      );
    } else if (kind === 1) {
      // trumpet pointing up and to the right, with a note on every other beat
      props.push(
        <g key={`t${i}`} transform={`translate(${x + 8} ${my - h * 0.3}) scale(0.8)`}>
          <path d="M -14 8 L 40 -16" stroke="#FFFFFF" strokeWidth={20} strokeLinecap="round" />
          <path d="M -14 8 L 40 -16" stroke="#F6C445" strokeWidth={11} strokeLinecap="round" />
          <path d="M 36 -28 L 66 -42 L 62 -4 Z" fill="#F6C445" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
          <circle cx={4} cy={-1} r={5} fill="#FFFFFF" />
        </g>,
      );
      const u = (((c + i * 0.31) % 2) / 2) * 1.0;
      if (c > 1) notes.push(<Note key={`n${i}`} x={x + 60} y={my - h * 0.3 - 60} u={u} color={confetti[i % confetti.length]} />);
    } else {
      // flag on a stick, fluttering
      const fl = Math.sin(c * 6 + i) * 6;
      props.push(
        <g key={`f${i}`} transform={`translate(${x + 66} ${my - h * 0.22})`}>
          <line x1={0} y1={30} x2={0} y2={-88} stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" />
          <path d={`M 4 -84 Q 34 ${-96 + fl} 62 -80 Q 36 ${-66 - fl} 4 -56 Z`} fill={confetti[i % confetti.length]} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
        </g>,
      );
    }
    return <Actor key={L.upper} upper={L.upper} look={poseAt(sched, c)} x={x} footY={foot} height={h} m={m} rot={rot} />;
  });
  return (
    <>
      {people}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{props}{notes}</svg>
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
