// Intro, "sunrise" style: a sun climbs up behind a green hill and its rays start to turn; the three friends pop up on the
// hill one by one, wave and dance, and the set's title drops in letter by letter. As the intro ends they spring away and the
// sun sinks. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const SUN_R = 170;
const SUN_Y = 560; // centre of the sun once risen
const HILL_TOP = 900;

export const IntroSunrise: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set: setInfo, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const rise = smooth((beat + 0.3) / (2.4 * s));
  const sink = smooth((beat - (len - 1.2)) / 1);
  const sunY = SUN_Y + (1 - rise) * 520 + sink * 520;
  const spin = beat * 9;
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: 0.95 }}>
        <g transform={`translate(${W / 2} ${sunY}) rotate(${spin})`}>
          {Array.from({ length: 14 }, (_, k) => (
            <rect key={k} x={-14} y={-SUN_R - 95} width={28} height={70} rx={14} fill="#FFD93D" transform={`rotate(${(k * 360) / 14})`} opacity={0.9} />
          ))}
        </g>
        <circle cx={W / 2} cy={sunY} r={SUN_R + 24} fill="rgba(255,236,150,0.45)" />
        <circle cx={W / 2} cy={sunY} r={SUN_R} fill="#FFC93C" stroke="#FFFFFF" strokeWidth={10} />
        <circle cx={W / 2 - 55} cy={sunY - 15} r={14} fill="#7A4A12" />
        <circle cx={W / 2 + 55} cy={sunY - 15} r={14} fill="#7A4A12" />
        <path d={`M ${W / 2 - 60} ${sunY + 40} Q ${W / 2} ${sunY + 95} ${W / 2 + 60} ${sunY + 40}`} fill="none" stroke="#7A4A12" strokeWidth={12} strokeLinecap="round" />
        <ellipse cx={W / 2} cy={HILL_TOP + 400} rx={1250} ry={500} fill="#79C96B" stroke="#FFFFFF" strokeWidth={10} />
        <ellipse cx={W / 2 - 520} cy={HILL_TOP + 300} rx={600} ry={330} fill="#8AD67A" />
      </svg>
      {setInfo.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const start = (1.9 + k * 0.7) * s;
        const t = beat - start;
        if (t < 0) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (t < 0.6) m = { ...REST, h: 90 * Math.sin(Math.PI * Math.min(1, t / 0.6)), scale: Math.min(1, popIn(t, 0.4)) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt(
          [
            [-9, "jump"],
            [start + 0.6, "stand"],
            [(4.2 + k * 0.2) * s, "wave"],
            [(5.6 + k * 0.2) * s, "action"],
            [exit + 0.1, "jump"],
          ],
          beat,
        );
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT_Y} t={t - 0.5} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && t > 0.6 ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={FOOT_Y - CAST_H * 0.55} t={t - 0.1} color={L.color} size={190} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={3.4 * s} step={0.12 * s} />
    </>
  );
};
