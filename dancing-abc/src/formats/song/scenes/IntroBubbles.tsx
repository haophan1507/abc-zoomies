// Intro, "bubbles" style: three big shimmering soap bubbles float up from below the frame, each with one of the three friends
// sitting inside waving; they sway side to side, then pop one after another (a ring and a spray of droplets) and each friend
// drops out onto the floor with a bounce. The set's title drops in and they wave and dance. As the intro ends they spring
// away. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import { theme } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const R = 180; // radius of a bubble
const HOVER_Y = 580; // bubble centre while floating
const INSIDE_H = 235;

const Bubble: React.FC<{ x: number; y: number; wob: number; id: string; tint: string }> = ({ x, y, wob, id, tint }) => (
  <g transform={`translate(${x} ${y}) scale(${1 + wob} ${1 - wob})`}>
    <defs>
      <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0.04} />
        <stop offset="0.9" stopColor={tint} stopOpacity={0.35} />
        <stop offset="1" stopColor="#FFFFFF" stopOpacity={0.6} />
      </radialGradient>
    </defs>
    <circle r={R} fill={`url(#${id})`} stroke="#FFFFFF" strokeWidth={7} opacity={0.95} />
    <path d={`M ${-R * 0.62} ${-R * 0.35} A ${R * 0.72} ${R * 0.72} 0 0 1 ${-R * 0.12} ${-R * 0.7}`} fill="none" stroke="#FFFFFF" strokeWidth={16} strokeLinecap="round" opacity={0.85} />
    <circle cx={R * 0.52} cy={-R * 0.5} r={12} fill="#FFFFFF" opacity={0.8} />
    <path d={`M ${R * 0.5} ${R * 0.55} A ${R * 0.7} ${R * 0.7} 0 0 0 ${R * 0.1} ${R * 0.78}`} fill="none" stroke={tint} strokeWidth={10} strokeLinecap="round" opacity={0.5} />
  </g>
);

export const IntroBubbles: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const tints = ["#FF8FB1", "#7CC6FE", "#B79CFF"];
  return (
    <>
      {set.texts.introCast.map((u, k) => {
        const x1 = CAST_X[k];
        const POP = (3.1 + k * 0.55) * s;
        const rise = smooth((beat + 0.2 - k * 0.25 * s) / (2.1 * s));
        const sway = Math.sin(beat * 1.9 + k * 2.1) * 22 * rise;
        const bx = x1 + sway;
        const by = HOVER_Y + (1 - rise) * 800 + Math.sin(beat * 2.4 + k) * 12;
        const tp = beat - POP;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const L = letters[u.charCodeAt(0) - 65];
        const inside = tp < 0;
        const wob = inside ? 0.035 * Math.sin(beat * 7 + k) * rise + (tp > -0.25 ? 0.06 * Math.sin(beat * 40) * (1 + tp / 0.25) : 0) : 0;
        // inside: seated in the bubble; after the pop: a fall to the floor
        const fallH = by + INSIDE_H * 0.5 - 0 - (FOOT_Y - 700);
        let m: Motion;
        let x = bx;
        let height = INSIDE_H;
        let footY = by + 140;
        if (te >= 0) {
          m = leave(te, 220);
          x = x1;
          height = CAST_H;
          footY = FOOT_Y;
        } else if (inside) {
          m = { ...REST, h: 0 };
        } else {
          x = bx + (x1 - bx) * smooth(tp / 0.6);
          height = INSIDE_H + (CAST_H - INSIDE_H) * smooth(tp / 0.4);
          footY = FOOT_Y;
          m = tp < DROP_TOTAL ? drop(tp, Math.max(80, FOOT_Y - (by + 140))) : idle(beat + k * 0.2, 10);
          if (tp >= DROP_TOTAL) x = x1;
        }
        void fallH;
        const look = poseAt([[-9, "wave"], [POP - 0.1, "jump"], [POP + FALL, "stand"], [(5.2 + k * 0.2) * s, "wave"], [(6.3 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const p = Math.max(0, Math.min(1, tp / 0.5));
        return (
          <React.Fragment key={u}>
            <Actor upper={u} look={look} x={x} footY={footY} height={height} m={m} rot={te < 0 && tp > DROP_TOTAL ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              {inside && rise > 0.001 ? <Bubble x={bx} y={by} wob={wob} id={`bb${k}`} tint={tints[k]} /> : null}
              {tp >= 0 && tp < 0.5 ? (
                <g opacity={1 - p}>
                  <circle cx={bx} cy={by} r={R * (1 + 0.25 * theme.ease.out(p))} fill="none" stroke="#FFFFFF" strokeWidth={10 * (1 - p)} />
                  {Array.from({ length: 12 }, (_, i) => {
                    const a = (i / 12) * Math.PI * 2 + 0.2;
                    const d = R * (0.95 + 0.7 * theme.ease.out(p));
                    return <circle key={i} cx={bx + Math.cos(a) * d} cy={by + Math.sin(a) * d} r={(i % 2 ? 13 : 20) * (1 - p * 0.6)} fill={i % 3 ? tints[k] : "#FFFFFF"} opacity={0.85} />;
                  })}
                </g>
              ) : null}
            </svg>
            <Puff x={x1} y={FOOT_Y} t={tp - FALL} spread={180} />
            <Sparkle x={bx} y={by} t={tp} color={L.color} size={280} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={(3.1 + 1.6) * s} step={0.12 * s} />
    </>
  );
};
