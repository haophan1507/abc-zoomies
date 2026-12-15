// Recite, "clouds" style: a row of sleepy little clouds, drifting a touch from side to side, eyes shut. As a name is
// sung its cloud wakes up (eyes open, rosy cheeks, a smile), squishes down like a trampoline and the letter pops onto
// its top with a spring; the cloud rebounds and keeps a gentle bounce. Once all are awake they dance on their clouds,
// then spring away and the clouds float off upward. More than 9 letters: two or three rows of smaller clouds.
import React from "react";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, popIn, smooth, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const CLOUD_FLOORS = { 1: [960], 2: [650, 960], 3: [500, 740, 975] };

export const ReciteClouds: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { floors: CLOUD_FLOORS, caps: [300, 175, 115], pitch: [320, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const away = smooth((c - (len - 1.0)) / 0.9);
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cell = cs[k];
        const cw = Math.min(cell.pitch * 1.0, 330);
        const chh = cw * 0.5; // the body of the cloud (without puffs)
        const grow = Math.min(1, popIn(c + 0.5 - k * 0.04, 0.5));
        if (grow < 0.01) return null;
        const t = c - at;
        const drift = Math.sin(c * 0.8 + k * 1.7) * 14;
        const bob = Math.sin(c * 1.6 + k) * 6 - away * 260;
        // squish: dips when the letter lands (starts just before), then springs back
        const sq = t > -0.15 ? (t < 0 ? -t / 0.15 * -0.18 : 0.22 * Math.exp(-t * 4.5) * Math.cos(t * 11) * (t < 1.4 ? 1 : 0)) : 0;
        const awake = t >= -0.05;
        const x = cell.x + drift;
        const cy = cell.floor - chh * 0.5 + bob;
        const top = cell.floor - chh + bob;
        const m: Motion | undefined = t < 0.55 ? { h: 0, sx: 1, sy: 1, scale: t < 0.05 ? 0 : popIn(t - 0.05, 0.5) } : undefined;
        const eyeY = chh * 0.1;
        // the letter stands on the top of the middle puff (the cloud is drawn first, so it hides nothing of the letter)
        const stand = cy - chh * 0.22 - cw * 0.24 + 16;
        return (
          <React.Fragment key={L.upper}>
            <div style={{ position: "absolute", left: x - cw * 0.45, top: cell.floor + 14, width: cw * 0.9, height: 16, borderRadius: "50%", background: rgba(ink, 0.1), opacity: out * (1 - away), scale: `${1 - bob / 400} 1` }} />
            <svg width={cw * 1.3} height={cw * 0.9} viewBox={`${-cw * 0.65} ${-cw * 0.5} ${cw * 1.3} ${cw * 0.9}`} style={{ position: "absolute", left: x - cw * 0.65, top: cy - cw * 0.5, opacity: out * grow, overflow: "visible", scale: `${(1 + sq * 0.6) * grow} ${(1 - sq) * grow}`, transformOrigin: "50% 78%" }}>
              <defs>
                <linearGradient id={`cl${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#FFFFFF" />
                  <stop offset="1" stopColor="#DCE7FF" />
                </linearGradient>
              </defs>
              <g fill={`url(#cl${k})`} stroke="#FFFFFF" strokeWidth={7}>
                <ellipse cx={0} cy={chh * 0.12} rx={cw * 0.46} ry={chh * 0.46} />
                <circle cx={-cw * 0.26} cy={-chh * 0.08} r={cw * 0.2} />
                <circle cx={cw * 0.24} cy={-chh * 0.05} r={cw * 0.22} />
                <circle cx={0} cy={-chh * 0.22} r={cw * 0.24} />
              </g>
              <ellipse cx={0} cy={chh * 0.12} rx={cw * 0.46 - 4} ry={chh * 0.46 - 4} fill={`url(#cl${k})`} />
              <ellipse cx={-cw * 0.12} cy={-chh * 0.4} rx={cw * 0.1} ry={chh * 0.07} fill="#FFFFFF" opacity={0.9} />
              {/* the sleepy / happy face */}
              {awake ? (
                <>
                  <circle cx={-cw * 0.14} cy={eyeY + chh * 0.12} r={cw * 0.032} fill="#2B2350" />
                  <circle cx={cw * 0.14} cy={eyeY + chh * 0.12} r={cw * 0.032} fill="#2B2350" />
                  <circle cx={-cw * 0.133} cy={eyeY + chh * 0.1} r={cw * 0.011} fill="#FFFFFF" />
                  <circle cx={cw * 0.147} cy={eyeY + chh * 0.1} r={cw * 0.011} fill="#FFFFFF" />
                  <path d={`M${-cw * 0.06} ${eyeY + chh * 0.22} Q0 ${eyeY + chh * 0.32} ${cw * 0.06} ${eyeY + chh * 0.22}`} fill="none" stroke="#2B2350" strokeWidth={4} strokeLinecap="round" />
                </>
              ) : (
                <>
                  <path d={`M${-cw * 0.19} ${eyeY + chh * 0.12} Q${-cw * 0.14} ${eyeY + chh * 0.17} ${-cw * 0.09} ${eyeY + chh * 0.12}`} fill="none" stroke="#6B6A9A" strokeWidth={4} strokeLinecap="round" />
                  <path d={`M${cw * 0.09} ${eyeY + chh * 0.12} Q${cw * 0.14} ${eyeY + chh * 0.17} ${cw * 0.19} ${eyeY + chh * 0.12}`} fill="none" stroke="#6B6A9A" strokeWidth={4} strokeLinecap="round" />
                  <ellipse cx={0} cy={eyeY + chh * 0.26} rx={cw * 0.02} ry={cw * 0.015} fill="#6B6A9A" />
                </>
              )}
              <ellipse cx={-cw * 0.25} cy={eyeY + chh * 0.22} rx={cw * 0.05} ry={cw * 0.032} fill="#FF9FB8" opacity={awake ? 0.9 : 0.4} />
              <ellipse cx={cw * 0.25} cy={eyeY + chh * 0.22} rx={cw * 0.05} ry={cw * 0.032} fill="#FF9FB8" opacity={awake ? 0.9 : 0.4} />
              {/* z z z while asleep */}
              {!awake ? <text x={cw * 0.3} y={-chh * 0.3 - clamp01(Math.sin(c * 1.2 + k)) * 8} fontSize={cw * 0.1} fontWeight={700} fill="#9AA7E8" fontFamily={set.font.family}>z</text> : null}
            </svg>
            {t >= 0.05 && out > 0.01 ? <Performer i={i} k={k} at={at + 0.05} c={c} exitAt={exitAt} dance={dance} x={x} y={stand + sq * chh * 0.5} h={cell.h} m={m} bob={4} shadow={false} /> : null}
            <Sparkle x={x} y={top - cell.h * 0.3} t={t - 0.05} color="#FFFFFF" size={cell.h * 0.8} />
          </React.Fragment>
        );
      })}
    </>
  );
};
