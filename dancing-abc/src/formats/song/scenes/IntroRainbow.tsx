// Intro, "rainbow" style: a big rainbow paints itself across the whole sky from left to right, between two smiling clouds
// that sit on the floor at its feet. The three friends pop out at the top of the arch one after another (the first letter
// first), whoosh down its right side with their arms up, hop off its end and skid along the floor to their places, where
// they bounce to a stop. The set's title drops in and they wave and dance. As the intro ends they spring away and the rainbow
// wipes itself out from the left. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, popIn, REST, smooth, SPARKLE_AT, wobble, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const CX = 960;
const BASE = 1040; // the arch ends on this line (a little below the floor line, so the feet are hidden by the clouds)
const RX = 860;
const RY = 570;
const BAND = ["#FF6B6B", "#FFA94D", "#FFD93D", "#6BCB77", "#4D96FF", "#9B72CF"];
const HALF = 75; // half the thickness of the rainbow
const PHI_OFF = (25 * Math.PI) / 180; // the friends leave the arch here (angle from the horizontal at the right foot)
const LAND_X = 1830;
const PATH = `M ${CX - RX} ${BASE} A ${RX} ${RY} 0 0 1 ${CX + RX} ${BASE}`;

/** a spot on the top of the arch at angle phi (pi/2 = the crown), with the way a slider heads (degrees below horizontal) */
const onArch = (phi: number) => {
  const c = Math.cos(phi);
  const sn = Math.sin(phi);
  const nx = c / RX;
  const ny = sn / RY;
  const n = Math.hypot(nx, ny);
  return { x: CX + RX * c + (HALF * nx) / n, y: BASE - RY * sn - (HALF * ny) / n, deg: (Math.atan2(RY * c, RX * sn) * 180) / Math.PI };
};

const Cloud: React.FC<{ x: number; y: number; k: number; beat: number; ink: string; scale: number; face: boolean }> = ({ x, y, k, beat, ink, scale, face }) => (
  <g transform={`translate(${x} ${y + Math.sin(beat * 2.2 + k * 2) * 5}) scale(${scale})`}>
    <ellipse cx={0} cy={72} rx={190} ry={18} fill={rgba(ink, 0.1)} />
    <g fill="#FFFFFF" stroke="#E6F1FA" strokeWidth={6}>
      <circle cx={-95} cy={20} r={60} />
      <circle cx={-25} cy={-22} r={82} />
      <circle cx={62} cy={2} r={70} />
      <circle cx={120} cy={32} r={46} />
      <rect x={-150} y={14} width={310} height={60} rx={30} />
    </g>
    <g fill="#FFFFFF">
      <circle cx={-95} cy={20} r={57} />
      <circle cx={-25} cy={-22} r={79} />
      <circle cx={62} cy={2} r={67} />
      <rect x={-147} y={17} width={304} height={54} rx={27} />
    </g>
    {face ? (
      <>
        <circle cx={-12} cy={20} r={8} fill="#4A5A78" />
        <circle cx={48} cy={20} r={8} fill="#4A5A78" />
        <path d="M 2 38 Q 18 56 34 38" fill="none" stroke="#4A5A78" strokeWidth={6} strokeLinecap="round" />
        <circle cx={-28} cy={42} r={10} fill="#FFB4C0" opacity={0.8} />
        <circle cx={64} cy={42} r={10} fill="#FFB4C0" opacity={0.8} />
      </>
    ) : null}
  </g>
);

export const IntroRainbow: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const paint = smooth((beat + 0.2) / (1.6 * s));
  const wipe = smooth((beat - (len - 1.5)) / 1.0);
  const cloudS = Math.min(1.04, popIn(beat + 0.3, 0.5)) * (1 - wipe);
  const dash = Math.max(0.0001, paint - wipe);
  const ink = set.palette.ink;
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={PATH} pathLength={1} fill="none" stroke="#FFFFFF" strokeWidth={HALF * 2 + 16} strokeLinecap="round" strokeDasharray={`${dash} 2`} strokeDashoffset={-wipe} opacity={wipe < 1 ? 1 : 0} />
        {BAND.map((c, j) => (
          <path key={c} d={PATH} pathLength={1} fill="none" stroke={c} strokeWidth={HALF * 2 - j * 25} strokeLinecap="round" strokeDasharray={`${dash} 2`} strokeDashoffset={-wipe} opacity={wipe < 1 ? 1 : 0} />
        ))}
        {cloudS > 0.01 ? (
          <>
            <Cloud x={CX - RX + 10} y={BASE - 55} k={0} beat={beat} ink={ink} scale={cloudS * 0.95} face />
            <Cloud x={CX + RX - 10} y={BASE - 55} k={1} beat={beat} ink={ink} scale={cloudS * 0.95} face={false} />
          </>
        ) : null}
      </svg>
      {set.texts.introCast.map((u, k) => {
        const x1 = CAST_X[k];
        const start = (2.2 + k * 0.6) * s;
        const T1 = 0.9 * s + 0.3; // down the arch
        const T2 = 0.45; // the hop off its end
        const T3 = 0.35 + (LAND_X - x1) / 1800; // the skid
        const t = beat - start;
        if (t < 0 || paint < 0.5) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let x: number;
        let footY: number;
        let rot: number;
        let m: Motion = REST;
        const off = onArch(PHI_OFF);
        if (t < T1) {
          const q = Math.pow(t / T1, 1.5);
          const a = onArch(Math.PI / 2 - (Math.PI / 2 - PHI_OFF) * q);
          x = a.x;
          footY = a.y;
          rot = a.deg * 0.8;
          m = { ...REST, scale: Math.min(1, 0.4 + t * 3) };
        } else if (t < T1 + T2) {
          const q = (t - T1) / T2;
          x = off.x + (LAND_X - off.x) * q;
          footY = off.y + (FOOT_Y - off.y) * q * q + 0;
          rot = off.deg * 0.8 * (1 - q);
        } else if (t < T1 + T2 + T3) {
          const q = (t - T1 - T2) / T3;
          x = LAND_X + (x1 - LAND_X) * (1 - (1 - q) * (1 - q));
          footY = FOOT_Y;
          rot = -9 * (1 - q);
        } else {
          x = x1;
          footY = FOOT_Y;
          rot = te < 0 ? Math.sin(beat * Math.PI + k) * 3 : 0;
          const w = wobble(t - T1 - T2 - T3, 0.12);
          m = { ...idle(beat + k * 0.2, 10), sx: 1 + w, sy: 1 - w };
        }
        if (te >= 0) m = leave(te, 220);
        const look = poseAt([[-9, "jump"], [start + T1 + T2, "lean"], [start + T1 + T2 + T3, "stand"], [(5 + k * 0.2) * s, "wave"], [(6.2 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={LAND_X - 70} y={FOOT_Y} t={t - T1 - T2} spread={150} />
            <Puff x={x1} y={FOOT_Y} t={t - T1 - T2 - T3} spread={170} />
            <Actor upper={u} look={look} x={x} footY={footY} height={CAST_H} m={m} rot={rot} />
            <Sparkle x={x} y={footY - CAST_H * 0.5} t={t - 0.05} color={L.color} size={200} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={3.9 * s} step={0.12 * s} />
    </>
  );
};
