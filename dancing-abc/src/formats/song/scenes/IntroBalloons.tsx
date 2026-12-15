// Intro, "balloons" style: three bunches of balloons in the set's colours float down from above, each carrying one of the
// three friends by its strings; they land softly, the balloons let go and drift up out of the frame, and the set's title
// drops in letter by letter. The friends wave and dance, and as the intro ends they spring away. Laid out for 8 beats;
// a shorter intro squeezes its early marks.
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
const START_H = 900; // px above the floor the friends hang at the start
const BUNCH: [number, number][] = [
  [-95, -250],
  [0, -330],
  [95, -255],
];

const Balloon: React.FC<{ x: number; y: number; color: string; tilt: number; ax: number; ay: number }> = ({ x, y, color, tilt, ax, ay }) => (
  <g>
    <path d={`M ${ax} ${ay} Q ${(ax + x) / 2 + 14} ${(ay + y) / 2} ${x} ${y + 100}`} fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <path d="M 0 98 L -13 118 L 13 118 Z" fill={mix(color, "#000000", 0.15)} />
      <ellipse cx={0} cy={0} rx={78} ry={100} fill={color} stroke="#FFFFFF" strokeWidth={8} />
      <ellipse cx={-28} cy={-38} rx={17} ry={30} fill="#FFFFFF" opacity={0.55} transform="rotate(20 -28 -38)" />
      <ellipse cx={0} cy={36} rx={52} ry={52} fill={lighten(color, 0.1)} opacity={0} />
    </g>
  </g>
);

export const IntroBalloons: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const LAND = 2.6 * s; // beat the friends touch down
  const bunches = set.texts.introCast.map((u, k) => {
    const dur = LAND - 0.1 * k * s;
    const u01 = Math.min(1, Math.max(0, (beat + 0.2) / dur));
    const h = START_H * Math.pow(1 - smooth(u01 * 0.5 + u01 * u01 * 0.5), 1.4) * (k === 1 ? 1 : 1);
    return { u, k, h, landed: beat >= dur - 0.2, dur };
  });
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {bunches.map(({ k, h, dur }) => {
          const x = CAST_X[k];
          const free = Math.max(0, (beat - dur) / (1.8 * s));
          const lift = 1500 * free * free;
          const sway = Math.sin(beat * 2.2 + k * 1.7) * 6 * (1 - Math.min(1, free));
          const ax = x + Math.sin(beat * 2.2 + k) * 8;
          const ay = FOOT_Y - h - CAST_H * 0.78 - lift;
          if (ay + BUNCH[1][1] - 120 > 1100 || ay < -700) return null;
          return (
            <g key={k} transform={`rotate(${sway} ${ax} ${ay})`}>
              {BUNCH.map(([dx, dy], j) => (
                <Balloon key={j} x={ax + dx} y={ay + dy + Math.sin(beat * 2.5 + j + k) * 6} ax={ax} ay={ay} tilt={dx * 0.12} color={letters[(k * 7 + j * 9 + 2) % 26].color} />
              ))}
            </g>
          );
        })}
      </svg>
      {bunches.map(({ u, k, h, landed, dur }) => {
        const x = CAST_X[k];
        const t = beat - dur;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (!landed) m = { ...REST, h };
        else if (t < 0.5) m = { ...REST, h: 0, sx: 1 + 0.1 * Math.sin(Math.PI * Math.max(0, t + 0.2) / 0.7), sy: 1 - 0.1 * Math.sin(Math.PI * Math.max(0, t + 0.2) / 0.7) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt(
          [
            [-9, "jump"],
            [dur - 0.1, "stand"],
            [(4.4 + k * 0.2) * s, "wave"],
            [(5.8 + k * 0.2) * s, "action"],
            [exit + 0.1, "jump"],
          ],
          beat,
        );
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT_Y} t={t + 0.2} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && landed ? Math.sin(beat * Math.PI + k) * 3 : Math.sin(beat * 2.2 + k) * 4} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={LAND + 0.6 * s} step={0.12 * s} />
    </>
  );
};
