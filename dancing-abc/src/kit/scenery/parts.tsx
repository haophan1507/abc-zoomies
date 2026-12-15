// The small parts the shared places are drawn with (a sky with its sun or moon, clouds, stars, hills, a peak, a flag…),
// for More.tsx and the files of the later places. Pure functions of the beat.
import React from "react";
import { random } from "remotion";
import type { TimeOfDay } from "../places";
import { ACT_FOOT, H, W } from "../stage";
import { mix } from "../theme";
import type { Look } from "./colors";

export const GROUND = ACT_FOOT + 22;
export const PASTELS = ["#F6C9D6", "#F6E4B4", "#BFE6D0", "#C4DCF4", "#D9CCF2", "#F8D2B8"];
export type P = { c: Look; t: number; time: TimeOfDay };

export const drift = (x0: number, t: number, speed: number, span: number) => ((((x0 - t * speed) % span) + span) % span) - (span - W) / 2;
export const loop = (v: number, span: number) => ((v % span) + span) % span;
export const twinkle = (t: number, k: number, pace = 0.7) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * pace + k * 1.9), 2);
export const hills = (y: number, amp: number, wave: number, phase: number) => {
  let d = `M0 ${H} L0 ${y}`;
  for (let x = 0; x <= W; x += 40) d += ` L${x} ${(y - amp * (0.5 + 0.5 * Math.sin(x / wave + phase)) - amp * 0.25 * Math.sin(x / (wave * 0.37) + phase * 2.1)).toFixed(1)}`;
  return `${d} L${W} ${H} Z`;
};
export const Cloud: React.FC<{ x: number; y: number; s: number; fill: string; opacity?: number }> = ({ x, y, s, fill, opacity = 1 }) => (
  <g transform={`translate(${x.toFixed(1)} ${y}) scale(${s})`} fill={fill} opacity={opacity}>
    <ellipse cx={0} cy={0} rx={90} ry={34} />
    <ellipse cx={-46} cy={-22} rx={46} ry={34} />
    <ellipse cx={22} cy={-34} rx={58} ry={44} />
    <ellipse cx={78} cy={-10} rx={40} ry={26} />
  </g>
);
export const Stars: React.FC<{ n: number; t: number; color: string; bottom: number; seed: string }> = ({ n, t, color, bottom, seed }) => (
  <>
    {Array.from({ length: n }, (_, k) => (
      <circle key={k} cx={random(`${seed}x${k}`) * W} cy={random(`${seed}y${k}`) * bottom} r={2 + random(`${seed}r${k}`) * 3.5} fill={color} opacity={twinkle(t, k)} />
    ))}
  </>
);
export const Glow: React.FC<{ t: number; color: string; n: number; top: number; bottom: number }> = ({ t, color, n, top, bottom }) => (
  <>
    {Array.from({ length: n }, (_, k) => {
      const x = random(`glx${k}`) * W + Math.sin(t * 0.3 + k * 1.7) * 40;
      const y = top + random(`gly${k}`) * (bottom - top) + Math.cos(t * 0.23 + k) * 26;
      return (
        <g key={k} opacity={twinkle(t, k, 0.9)}>
          <circle cx={x} cy={y} r={16} fill={color} opacity={0.25} />
          <circle cx={x} cy={y} r={5} fill={color} />
        </g>
      );
    })}
  </>
);
export const SkyM: React.FC<P & { clouds?: number; tint?: string }> = ({ c, t, time, clouds = 4, tint }) => {
  const cloud = tint ?? (time === "night" ? mix(c.skyBot, "#FFFFFF", 0.25) : time === "sunset" ? mix("#FFFFFF", "#F6B4B0", 0.35) : "#FFFFFF");
  return (
    <>
      {time === "night" ? (
        <>
          <Stars n={46} t={t} color={c.light} bottom={560} seed="sk" />
          <circle cx={1640} cy={170} r={110} fill={c.light} opacity={0.14} />
          <circle cx={1640} cy={170} r={64} fill="#FFF6DA" />
          <circle cx={1620} cy={152} r={12} fill={mix("#FFF6DA", c.skyTop, 0.12)} />
          <circle cx={1662} cy={190} r={9} fill={mix("#FFF6DA", c.skyTop, 0.12)} />
        </>
      ) : time === "sunset" ? (
        <>
          <circle cx={1480} cy={610} r={210} fill="#FFD3A0" opacity={0.35} />
          <circle cx={1480} cy={610} r={120} fill="#FFC48E" />
        </>
      ) : (
        <>
          <circle cx={1650} cy={170} r={140} fill={c.light} opacity={0.35} />
          <circle cx={1650} cy={170} r={72} fill="#FFF1A6" />
        </>
      )}
      {Array.from({ length: clouds }, (_, k) => (
        <Cloud key={k} x={drift(k * 520 + 80, t, 1.6, 2600)} y={150 + (k % 3) * 75} s={0.85 + (k % 2) * 0.45} fill={cloud} opacity={time === "night" ? 0.45 : 0.95} />
      ))}
    </>
  );
};

/** a pointed peak with a snow cap, base centred on x */
export const Peak: React.FC<{ x: number; y: number; w: number; h: number; fill: string; snow?: string }> = ({ x, y, w, h, fill, snow }) => (
  <g strokeLinejoin="round">
    <path d={`M${x - w / 2} ${y} L${x} ${y - h} L${x + w / 2} ${y} Z`} fill={fill} stroke={fill} strokeWidth={24} />
    {snow ? <path d={`M${x - w * 0.14} ${y - h * 0.72} L${x} ${y - h} L${x + w * 0.14} ${y - h * 0.72} L${x + w * 0.05} ${y - h * 0.78} L${x} ${y - h * 0.7} L${x - w * 0.06} ${y - h * 0.79} Z`} fill={snow} stroke={snow} strokeWidth={10} /> : null}
  </g>
);

export const Flag: React.FC<{ x: number; y: number; t: number; fill: string; w?: number; k?: number }> = ({ x, y, t, fill, w = 80, k = 0 }) => {
  const a = Math.sin(t * 1.1 + k) * 7;
  const h = w * 0.38;
  return <path transform={`translate(${x} ${y})`} d={`M0 0 Q${w / 4} ${a} ${w / 2} 0 Q${(w * 3) / 4} ${-a} ${w} 0 L${w} ${h} Q${(w * 3) / 4} ${h - a} ${w / 2} ${h} Q${w / 4} ${h + a} 0 ${h} Z`} fill={fill} />;
};
