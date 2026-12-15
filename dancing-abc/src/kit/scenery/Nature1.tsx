// Seven shared places, each by day, at sunset and at night: island, arctic, volcano, cave, waterfall, flowerField, riceField.
// Same family as Scenery.tsx and More.tsx: a sky, two or three soft layers, a few things at the left and right sides, a calm
// middle (characters, word picture and the row of letters stand there) and the plain floor from GROUND down. Everything is a
// pure function of the beat t; the sunset and night colours come from colors.ts, so the places only use c.* and mixes of it.
//   island: a calm blue sea with a sandy islet and a swaying palm at the left, a sailboat far on the horizon, a crab on a rock
//     at the right and a dolphin that jumps out of the water on a beat; at night a moon path glitters on the water.
//   arctic: ice floes drifting on a pale sea, a penguin with a fluttering scarf and its hopping chick at the left, a round snow
//     house at the right (its door glows at night) and an aurora of soft ribbons at night.
//   volcano: a friendly cone with a face, at the right: it crouches and puffs a ring of steam every few beats; pale lava in
//     the crater, big ferns and round rocks at the left; at night the lava glows and sparks float up.
//   cave: a lilac rock wall painted over the whole sky, stalactites, a round skylight at the right that shows the time of day
//     with a light beam, crystal clusters whose glints run along them, and a little bat hanging asleep; a lamp-like glow at night.
//   waterfall: a cliff at the right with a stream pouring into a lake, mist, a small rainbow, and a frog that hops between
//     lily pads at the left.
//   flowerField: rows of colourful flowers on the hills, a wave of swaying that runs across the foreground flowers, butterflies
//     on figure-eight paths and a bee with a dotted trail.
//   riceField: misty layered mountains, green terraces with dikes, rice that ripples in waves, an egret that wades and dips for
//     a fish, and two egrets flying by.
import React from "react";
import { random } from "remotion";
import { H, W } from "../stage";
import { mix } from "../theme";
import { Cloud, drift, Glow, GROUND, hills, loop, PASTELS, SkyM, Stars, twinkle, type P } from "./parts";
import type { SharedPlace } from "./places";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** a ripple line across the whole width at height y, wobbling with the beat */
const waveLine = (y: number, amp: number, len: number, phase: number) => {
  let d = "";
  for (let x = -40; x <= W + 40; x += 40) d += `${x === -40 ? "M" : "L"}${x} ${(y + Math.sin(x / len + phase) * amp).toFixed(1)} `;
  return d;
};
/** a filled band with a wavy top edge, down to the bottom of the frame */
const band = (y: number, amp: number, len: number, phase: number) => `${waveLine(y, amp, len, phase)}L${W + 40} ${H} L-40 ${H} Z`;
/** a four-pointed glint */
const Glint: React.FC<{ x: number; y: number; r: number; fill: string; opacity: number }> = ({ x, y, r, fill, opacity }) => (
  <path transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} d={`M0 ${-r} Q${r * 0.14} ${-r * 0.14} ${r} 0 Q${r * 0.14} ${r * 0.14} 0 ${r} Q${-r * 0.14} ${r * 0.14} ${-r} 0 Q${-r * 0.14} ${-r * 0.14} 0 ${-r} Z`} fill={fill} opacity={opacity} />
);

/* ---------- island ---------- */
const Dolphin: React.FC<{ x0: number; seaY: number; t: number; body: string; belly: string; accent: string }> = ({ x0, seaY, t, body, belly, accent }) => {
  const L = loop(t, 12);
  const u = L / 3.2;
  if (u >= 1) return null;
  const Hh = 150;
  const D = 190;
  const x = x0 + u * D;
  const y = seaY - 4 * Hh * u * (1 - u);
  const ang = (Math.atan2(-4 * Hh * (1 - 2 * u), D) * 180) / Math.PI;
  // a little stretch while it leaves the water, a squash at the top
  const sx = 1 + 0.08 * Math.sin(u * Math.PI);
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(${(1.3 * sx).toFixed(3)} ${(1.3 / sx).toFixed(3)})`}>
      <path d="M-58 6 C-52 -24 -8 -40 32 -28 C52 -22 62 -14 84 -12 C84 -4 62 0 46 8 C12 30 -34 28 -58 6 Z" fill={body} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      <path d="M-40 14 C-20 26 22 28 44 10 C20 16 -18 14 -40 14 Z" fill={belly} />
      <path d="M-4 -33 Q4 -62 34 -50 Q14 -44 14 -28 Z" fill={body} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
      <path d="M-56 4 L-90 -12 Q-82 4 -92 18 Z" fill={body} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
      <path d="M10 14 Q22 34 36 30 Q28 22 22 12 Z" fill={body} />
      <circle cx={46} cy={-8} r={5} fill="#3C4A66" />
      <circle cx={47.5} cy={-9.5} r={1.8} fill="#FFFFFF" />
      <path d="M58 2 Q68 6 78 0" fill="none" stroke="#3C4A66" strokeWidth={3} strokeLinecap="round" />
      <circle cx={52} cy={4} r={5} fill={accent} opacity={0.6} />
    </g>
  );
};

const Island: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const HZ = 560;
  const sand = mix(mix("#F8E6BC", c.ground, 0.15), c.far, time === "day" ? 0 : 0.25);
  const sandShade = mix(sand, "#C9A070", 0.3);
  const trunk = mix(c.ground, "#A07C58", 0.6);
  const leaf1 = c.near;
  const leaf2 = mix(c.near, "#5FA877", 0.35);
  const sea2 = mix(c.far, c.mid, 0.5);
  const sail = time === "night" ? mix("#FFFFFF", c.skyBot, 0.3) : "#FFFFFF";
  const glintCol = time === "night" ? c.light : time === "sunset" ? "#FFE2B8" : "#FFFFFF";
  const refX = time === "night" ? 1640 : time === "sunset" ? 1480 : 1650;
  const bx = 650 + Math.sin(t * 0.045) * 110;
  const by = HZ + 30 + Math.sin(t * 0.5) * 3;
  const fond = (len: number, ang: number, k: number, flip: number, fill: string) => {
    const sw = Math.sin(t * 0.5 + k * 1.3) * 3.5;
    return (
      <g key={`${flip}-${k}`} transform={`scale(${flip} 1) rotate(${ang + sw})`}>
        <path d={`M0 0 C${len * 0.3} ${-len * 0.28} ${len * 0.7} ${-len * 0.26} ${len} ${len * 0.2} C${len * 0.7} ${-len * 0.04} ${len * 0.3} ${-len * 0.02} 0 0 Z`} fill={fill} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
        <path d={`M4 -1 C${len * 0.3} ${-len * 0.14} ${len * 0.6} ${-len * 0.13} ${len * 0.85} ${len * 0.12}`} fill="none" stroke={mix(fill, "#FFFFFF", 0.4)} strokeWidth={3} strokeLinecap="round" />
      </g>
    );
  };
  // the dolphin's splash: two rings that grow where it leaves and where it dives
  const L = loop(t, 12);
  const ring = (age: number, x: number) => {
    if (age < 0 || age > 1.6) return null;
    const a = age / 1.6;
    return <ellipse cx={x} cy={716} rx={20 + a * 70} ry={5 + a * 14} fill="none" stroke="#FFFFFF" strokeWidth={5 * (1 - a) + 1} opacity={0.8 * (1 - a)} />;
  };
  const crabClaw = Math.sin(t * 1.2) * 14;
  const crabX = 1800;
  const crabY = 752;
  return (
    <>
      <SkyM {...p} clouds={3} />
      {/* the sea: three bands, the far one is lightest */}
      <rect x={0} y={HZ} width={W} height={H - HZ} fill={c.far} />
      <rect x={0} y={HZ} width={W} height={7} fill={mix(c.far, "#FFFFFF", 0.5)} />
      <path d={band(640, 9, 150, t * 0.25)} fill={sea2} />
      {/* a tiny far island with a palm */}
      <g>
        <path d={`M940 ${HZ + 6} C960 ${HZ - 30} 1030 ${HZ - 34} 1070 ${HZ + 6} Z`} fill={mix(c.near, c.far, 0.45)} />
        <path d={`M1004 ${HZ - 22} q-4 -30 6 -48`} stroke={mix(c.ground, "#A07C58", 0.5)} strokeWidth={6} fill="none" strokeLinecap="round" />
        {[-150, -110, -70, -30].map((a) => (
          <path key={a} transform={`translate(1010 ${HZ - 70}) rotate(${a})`} d="M0 0 C10 -10 24 -8 32 8 C22 0 10 0 0 0 Z" fill={mix(c.near, c.far, 0.2)} />
        ))}
      </g>
      {/* a far sailboat, tacking slowly on the horizon (it bobs and rocks) */}
      <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${(Math.sin(t * 0.5) * 3).toFixed(2)})`}>
        <path d="M-34 0 L34 0 L24 16 L-24 16 Z" fill={c.accent} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
        <path d="M2 -6 V-80 L46 -10 Z" fill={sail} />
        <path d="M-4 -6 V-62 L-36 -10 Z" fill={mix(sail, c.accent, 0.35)} />
        <rect x={-1} y={-84} width={4} height={80} rx={2} fill={mix(c.ground, "#8A6A50", 0.5)} />
        <path d="M3 -84 l16 5 l-16 5 Z" fill={c.accent} />
        {time === "night" ? <circle cx={0} cy={-86} r={9} fill={c.light} opacity={0.8} /> : null}
      </g>
      {/* glitter of the sun or moon on the water */}
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={`rf${i}`} x={refX - (30 + i * 15) / 2 + Math.sin(t * 0.6 + i) * 6} y={HZ + 22 + i * 21} width={30 + i * 15} height={7} rx={3.5} fill={glintCol} opacity={(time === "night" ? 0.55 : 0.4) * twinkle(t, i, 0.9)} />
      ))}
      {Array.from({ length: 14 }, (_, k) => (
        <path key={`gl${k}`} d={`M${random(`isg${k}`) * W} ${600 + random(`isy${k}`) * 100} h${22 + random(`isw${k}`) * 24}`} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.45 * twinkle(t, k + 3)} />
      ))}
      {/* the dolphin jumps (behind the front wave) */}
      <Dolphin x0={1560} seaY={724} t={t} body={mix("#9FB6E0", c.far, 0.25)} belly={mix("#FFFFFF", c.far, 0.2)} accent={c.accent} />
      <path d={band(716, 8, 120, -t * 0.35 + 1)} fill={c.mid} />
      {ring(L - 0.1, 1560)}
      {ring(L - 3.0, 1750)}
      <path d={waveLine(730, 4, 90, -t * 0.4)} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.4} />
      <path d={waveLine(776, 5, 110, t * 0.35 + 2)} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.3} />
      {/* the rock at the right, with a crab that waves */}
      <g>
        <ellipse cx={1800} cy={792} rx={220 + Math.sin(t * 0.4 + 2) * 6} ry={30} fill="#FFFFFF" opacity={0.55} />
        <path d="M1590 790 C1600 740 1700 724 1800 724 C1900 724 1990 740 2010 790 Q1800 822 1590 790 Z" fill={sandShade} />
        <path d="M1600 784 C1612 744 1700 730 1800 730 C1900 730 1980 744 1998 784 Q1800 812 1600 784 Z" fill={sand} />
        <g transform={`translate(${crabX} ${crabY + Math.abs(Math.sin(t * 0.6)) * -2})`}>
          {[-1, 1].map((s) =>
            [0, 1, 2].map((j) => <path key={`lg${s}${j}`} d={`M${s * 18} ${6 + j * 4} q${s * 20} ${j * 6 - 2} ${s * 30} ${8 + j * 2}`} stroke={c.accent} strokeWidth={5} strokeLinecap="round" fill="none" />),
          )}
          <ellipse cx={0} cy={0} rx={32} ry={22} fill={c.accent} stroke="#FFFFFF" strokeWidth={4} />
          {[-1, 1].map((s) => (
            <g key={`ey${s}`}>
              <path d={`M${s * 12} -16 V-30`} stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
              <circle cx={s * 12} cy={-32} r={8} fill="#FFFFFF" />
              <circle cx={s * 12 + 1} cy={-31} r={4} fill="#3C4A66" />
              <g transform={`rotate(${s * (s > 0 ? crabClaw : -crabClaw * 0.3) * 0.8} ${s * 30} -2)`}>
                <path d={`M${s * 30} -2 q${s * 12} -6 ${s * 14} -22`} stroke={c.accent} strokeWidth={6} strokeLinecap="round" fill="none" />
                <path d={`M${s * 44} -26 q${s * -4} -14 ${s * 4} -14 q${s * 14} 2 ${s * 2} 14 Z`} fill={c.accent} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
              </g>
            </g>
          ))}
          <path d="M-8 6 Q0 14 8 6" fill="none" stroke="#B05A64" strokeWidth={3} strokeLinecap="round" />
        </g>
        <g fill="#FFFFFF" opacity={0.9}>
          <path d="M1680 772 q10 -22 20 0 Z" />
          <path d="M1700 770 q10 -14 18 0 Z" />
        </g>
      </g>
      {/* the sandy islet with the palm, at the left: it sits in the water, with a foam ring */}
      <ellipse cx={230} cy={790} rx={330 + Math.sin(t * 0.4) * 6} ry={34} fill="#FFFFFF" opacity={0.55} />
      <path d={`M-90 790 C-70 700 60 660 220 660 C380 660 470 720 520 790 Q215 830 -90 790 Z`} fill={sandShade} />
      <path d={`M-80 784 C-60 706 70 668 220 668 C370 668 450 722 500 784 Q215 816 -80 784 Z`} fill={sand} />
      <path d="M20 716 C110 690 250 684 350 716" fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" opacity={0.55} />
      <ellipse cx={420} cy={776} rx={30} ry={9} fill={sandShade} opacity={0.6} />
      <g transform={`rotate(${(Math.sin(t * 0.3) * 1.2).toFixed(2)} 230 690)`}>
        <path d="M234 692 C240 640 200 590 150 520" fill="none" stroke={trunk} strokeWidth={28} strokeLinecap="round" />
        <path d="M226 688 C230 640 190 592 140 524" fill="none" stroke={mix(trunk, "#FFFFFF", 0.25)} strokeWidth={6} strokeLinecap="round" opacity={0.8} />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${232 - i * 4} ${670 - i * 30} q16 6 30 -2`} stroke={mix(trunk, "#6A4A34", 0.3)} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} />
        ))}
        <g transform="translate(150 520)">
          {[
            [-8, 150, 0],
            [-44, 136, 1],
            [-80, 120, 2],
          ].map(([a, len, k]) => fond(len, a, k, -1, k % 2 ? leaf2 : leaf1))}
          {[
            [-8, 150, 3],
            [-44, 136, 4],
            [-80, 120, 5],
          ].map(([a, len, k]) => fond(len, a, k, 1, k % 2 ? leaf2 : leaf1))}
          <circle cx={-10} cy={14} r={14} fill="#9A7A56" stroke="#FFFFFF" strokeWidth={3} />
          <circle cx={13} cy={16} r={14} fill="#8A6A4A" stroke="#FFFFFF" strokeWidth={3} />
          <circle cx={1} cy={30} r={13} fill="#A5845C" stroke="#FFFFFF" strokeWidth={3} />
        </g>
      </g>
      {/* a baby palm */}
      <g transform={`translate(350 716) rotate(${(Math.sin(t * 0.4 + 1) * 2).toFixed(2)})`}>
        <path d="M0 0 C6 -30 -4 -50 4 -78" fill="none" stroke={trunk} strokeWidth={13} strokeLinecap="round" />
        <g transform="translate(4 -78)">
          {[-20, -60, -100, -140, -170].map((a, k) => (
            <path key={k} transform={`rotate(${a + Math.sin(t * 0.6 + k) * 3})`} d="M0 0 C22 -20 52 -14 70 18 C48 0 22 0 0 0 Z" fill={k % 2 ? leaf2 : leaf1} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
          ))}
        </g>
      </g>
    </>
  );
};

/* ---------- arctic ---------- */
const Floe: React.FC<{ x: number; y: number; w: number; h: number; top: string; side: string; t: number; k: number }> = ({ x, y, w, h, top, side, t, k }) => {
  const by = Math.sin(t * 0.45 + k * 1.7) * 4;
  return (
    <g transform={`translate(${x.toFixed(1)} ${(y + by).toFixed(1)}) rotate(${(Math.sin(t * 0.3 + k) * 0.8).toFixed(2)})`}>
      <path d={`M${-w / 2} 0 L${-w * 0.42} ${h * 0.55} Q${-w * 0.1} ${h * 0.9} ${w * 0.15} ${h * 0.7} Q${w * 0.4} ${h * 0.7} ${w * 0.45} ${h * 0.45} L${w / 2} 0 Z`} fill={side} />
      <path d={`M${-w / 2} 2 Q${-w * 0.46} ${-h * 0.8} ${-w * 0.2} ${-h * 0.85} Q${w * 0.12} ${-h * 1.0} ${w * 0.34} ${-h * 0.8} Q${w * 0.5} ${-h * 0.55} ${w / 2} 2 Q0 ${h * 0.25} ${-w / 2} 2 Z`} fill={top} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
      <ellipse cx={-w * 0.18} cy={-h * 0.55} rx={w * 0.12} ry={h * 0.12} fill="#FFFFFF" opacity={0.8} />
    </g>
  );
};

const Penguin: React.FC<{ s: number; t: number; scarf: string; body: string; blink: boolean; hop?: number }> = ({ s, t, scarf, body, blink, hop = 0 }) => {
  const flap = Math.sin(t * 1.0) * 9;
  const tail = (k: number) => Math.sin(t * 2.2 + k) * 6;
  return (
    <g transform={`scale(${s}) translate(0 ${-hop})`}>
      <ellipse cx={0} cy={2} rx={42} ry={8} fill="#8EA4C8" opacity={0.25} />
      <path d="M-16 -2 q-8 8 -22 8 q4 -10 12 -14 Z M16 -2 q8 8 22 8 q-4 -10 -12 -14 Z" fill="#FFC27A" stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
      <path d={`M-38 -60 q-18 ${24 + flap} -10 ${50 + flap} q12 -10 14 -34 Z`} fill={body} />
      <path d={`M38 -60 q18 ${24 - flap} 10 ${50 - flap} q-12 -10 -14 -34 Z`} fill={body} />
      <path d="M-40 -64 C-48 -20 -30 0 0 0 C30 0 48 -20 40 -64 C34 -110 -34 -110 -40 -64 Z" fill={body} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
      <path d="M-24 -56 C-26 -22 -12 -6 0 -6 C12 -6 26 -22 24 -56 C16 -76 -16 -76 -24 -56 Z" fill="#FFFFFF" />
      {/* the scarf and its tail, fluttering */}
      <path d={`M-38 -84 Q0 -66 38 -84 L38 -70 Q0 -52 -38 -70 Z`} fill={scarf} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
      <path d={`M30 -72 q${22 + tail(0)} ${-6 + tail(1)} ${42 + tail(2)} ${6 + tail(3)} l-4 16 q${-20 + tail(1)} ${-8 + tail(2)} ${-34} ${-2} Z`} fill={scarf} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
      {blink ? (
        <path d="M-22 -92 q6 5 12 0 M10 -92 q6 5 12 0" stroke="#3C4A66" strokeWidth={4} strokeLinecap="round" fill="none" />
      ) : (
        <>
          <circle cx={-16} cy={-92} r={7} fill="#3C4A66" />
          <circle cx={16} cy={-92} r={7} fill="#3C4A66" />
          <circle cx={-14} cy={-94} r={2.4} fill="#FFFFFF" />
          <circle cx={18} cy={-94} r={2.4} fill="#FFFFFF" />
        </>
      )}
      <path d="M-8 -84 L8 -84 L0 -74 Z" fill="#FFC27A" stroke="#FFFFFF" strokeWidth={2} strokeLinejoin="round" />
      <circle cx={-27} cy={-82} r={6} fill="#FFB0B8" opacity={0.6} />
      <circle cx={27} cy={-82} r={6} fill="#FFB0B8" opacity={0.6} />
    </g>
  );
};

const Arctic: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const HZ = 610;
  const white = time === "night" ? mix("#FFFFFF", c.skyBot, 0.2) : "#FFFFFF";
  const iceTop = mix("#FFFFFF", c.near, 0.5);
  const iceSide = mix(c.mid, "#8FC4E4", 0.35);
  const body = mix("#8C9ACB", c.far, 0.12);
  const aur = ["#8FEFD0", "#B4A6F2", "#F4A8D8"];
  const doorGlow = time === "night" ? mix(c.light, "#FFB070", 0.3) : mix(c.mid, "#6A8AB8", 0.5);
  const blink = loop(t, 7) < 0.18;
  const hop = Math.abs(Math.sin((t * Math.PI) / 2)) * 16;
  return (
    <>
      <SkyM {...p} clouds={2} />
      {/* the aurora: three soft curtains that ripple slowly, only at night */}
      {time === "night" ? (
        <g>
          <defs>
            {aur.map((col, r) => (
              <linearGradient key={r} id={`arcAur${r}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={col} stopOpacity={0} />
                <stop offset="0.7" stopColor={col} stopOpacity={0.4} />
                <stop offset="1" stopColor={col} stopOpacity={0.05} />
              </linearGradient>
            ))}
          </defs>
          {aur.map((col, r) => {
            const pts: string[] = [];
            const bot: string[] = [];
            for (let x = -20; x <= W + 20; x += 40) {
              const top = 210 + r * 52 + 40 * Math.sin(x / 260 + t * 0.1 + r * 2.1) + 18 * Math.sin(x / 90 - t * 0.17);
              const len = 190 + 60 * Math.sin(x / 190 - t * 0.13 + r);
              pts.push(`${x} ${top.toFixed(1)}`);
              bot.unshift(`${x} ${(top + len).toFixed(1)}`);
            }
            return <path key={r} d={`M${pts.join(" L")} L${bot.join(" L")} Z`} fill={`url(#arcAur${r})`} opacity={0.8 + 0.2 * Math.sin(t * 0.2 + r)} />;
          })}
        </g>
      ) : null}
      {/* far ice ridges, then the pale sea */}
      <path d={hills(HZ - 10, 70, 300, 1.2)} fill={c.far} />
      <path d={hills(HZ + 10, 36, 220, 3.1)} fill={mix(c.far, "#FFFFFF", 0.5)} />
      <rect x={0} y={HZ + 14} width={W} height={H - HZ} fill={c.mid} />
      <path d={band(700, 8, 140, t * 0.2)} fill={mix(c.mid, c.far, 0.5)} />
      {[0, 1, 2].map((r) => (
        <path key={r} d={waveLine(650 + r * 52, 4, 80 + r * 20, t * 0.3 * (r % 2 ? 1 : -1) + r)} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.35 - r * 0.06} />
      ))}
      {/* drifting floes, small ones in the middle, always calm and low */}
      {[0, 1, 2].map((k) => (
        <Floe key={`fl${k}`} x={drift(k * 880 + 500, t, 2.2, 2640)} y={668 + k * 44} w={130 + k * 20} h={20} top={iceTop} side={iceSide} t={t} k={k + 3} />
      ))}
      {/* the left floe: penguin, scarf, chick */}
      <g>
        <Floe x={220} y={770} w={480} h={56} top={iceTop} side={iceSide} t={t} k={0} />
        <g transform={`translate(160 ${764 + Math.sin(t * 0.45) * 4}) rotate(${(Math.sin(t * 1.0) * 2.5).toFixed(2)})`}>
          <Penguin s={1.6} t={t} scarf={c.accent} body={body} blink={blink} />
        </g>
        <g transform={`translate(330 ${766 + Math.sin(t * 0.45) * 4})`}>
          <Penguin s={0.8} t={t + 1.5} scarf={PASTELS[1]} body={body} blink={blink} hop={hop} />
        </g>
      </g>
      {/* the snow house on the right floe */}
      <g>
        <Floe x={1730} y={780} w={560} h={56} top={iceTop} side={iceSide} t={t} k={2} />
        <g transform={`translate(1740 ${772 + Math.sin(t * 0.45 + 3.4) * 4}) scale(1.3)`}>
          <path d="M-128 0 A128 128 0 0 1 128 0 Z" fill={white} stroke={mix(c.mid, "#FFFFFF", 0.2)} strokeWidth={5} strokeLinejoin="round" />
          {[1, 2, 3].map((j) => {
            const y = -j * 34;
            const hw = Math.sqrt(128 * 128 - y * y);
            return (
              <g key={j} fill="none" stroke={mix(c.mid, "#FFFFFF", 0.1)} strokeWidth={4} strokeLinecap="round">
                <path d={`M${-hw} ${y} H${hw}`} />
                {[-2, -1, 0, 1, 2].map((i) => {
                  const x = i * 46 + (j % 2) * 23;
                  return Math.abs(x) < hw - 10 ? <path key={i} d={`M${x} ${y} V${y - 34}`} /> : null;
                })}
              </g>
            );
          })}
          <ellipse cx={-48} cy={-70} rx={30} ry={14} fill="#FFFFFF" opacity={0.7} transform="rotate(-30 -48 -70)" />
          <path d="M-40 0 A44 44 0 0 1 48 0 Z" transform="translate(-22 0)" fill={white} stroke={mix(c.mid, "#FFFFFF", 0.2)} strokeWidth={5} strokeLinejoin="round" />
          <path d="M-52 0 A24 26 0 0 1 -6 0 Z" fill={doorGlow} />
          {time === "night" ? <ellipse cx={-29} cy={-6} rx={52} ry={26} fill={c.light} opacity={0.18 + 0.05 * Math.sin(t * 0.8)} /> : null}
        </g>
      </g>
      {Array.from({ length: 12 }, (_, k) => (
        <Glint key={`gt${k}`} x={random(`ag${k}`) * W} y={640 + random(`agy${k}`) * 160} r={8 + random(`agr${k}`) * 8} fill="#FFFFFF" opacity={(twinkle(t, k + 5, 1.1) - 0.35) * 1.4} />
      ))}
    </>
  );
};

/* ---------- volcano ---------- */
const Fern: React.FC<{ x: number; y: number; s: number; t: number; k: number; fill: string }> = ({ x, y, s, t, k, fill }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[-62, -34, -8, 20, 48].map((a, j) => (
      <g key={j} transform={`rotate(${a + Math.sin(t * 0.45 + k + j * 0.7) * 3})`}>
        <path d="M0 0 Q6 -90 0 -170" stroke={mix(fill, "#4E8E64", 0.4)} strokeWidth={5} fill="none" strokeLinecap="round" />
        {Array.from({ length: 8 }, (_, i) => {
          const yy = -26 - i * 17;
          const w = 46 - i * 4.5;
          return (
            <g key={i} fill={i % 2 ? fill : mix(fill, "#FFFFFF", 0.18)}>
              <ellipse cx={-w / 2 - 2} cy={yy} rx={w / 2} ry={7} transform={`rotate(-18 -2 ${yy})`} />
              <ellipse cx={w / 2 + 2} cy={yy} rx={w / 2} ry={7} transform={`rotate(18 2 ${yy})`} />
            </g>
          );
        })}
      </g>
    ))}
  </g>
);

const Volcano: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const P6 = 6;
  const cx = 1640;
  const craterY = 470;
  const rock = mix(c.mid, "#B9857A", 0.4);
  const lava = mix(c.accent, "#FFD08A", 0.2);
  const s = loop(t, P6);
  // crouch just before the puff, wobble just after it
  const crouch = s > P6 - 0.8 ? Math.sin(((s - (P6 - 0.8)) / 0.8) * Math.PI * 0.5) : 0;
  const wob = s < 1.6 ? Math.exp(-s * 2.6) * Math.cos(s * 9) : 0;
  const sy = 1 - 0.05 * crouch + 0.035 * wob;
  const sx = 1 + 0.035 * crouch - 0.025 * wob;
  const smoke = mix("#FFFFFF", c.far, time === "night" ? 0.4 : 0.1);
  const blink = loop(t, 6.5) < 0.18;
  const glow = 0.8 + 0.2 * Math.sin(t * 0.9);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(700, 110, 420, 0.5)} fill={mix(c.far, "#FFFFFF", 0.35)} />
      <path d={hills(765, 60, 300, 2.2)} fill={mix(c.far, c.mid, 0.4)} />
      {/* steam rings: three overlapping puffs, each rises, grows and fades */}
      {[0, 1, 2].map((k) => {
        const age = loop(t - k * P6, P6 * 3) / (P6 * 3);
        const a = age;
        const x = cx + a * 150 + Math.sin(a * 7 + k) * 16;
        const y = 420 - 20 - a * 340;
        const r = 38 + a * 62;
        const op = Math.min(1, a / 0.08) * Math.pow(1 - a, 1.1);
        return (
          <g key={k} opacity={op} fill={smoke}>
            <circle cx={x} cy={y} r={r} />
            <circle cx={x - r * 0.8} cy={y + r * 0.35} r={r * 0.7} />
            <circle cx={x + r * 0.85} cy={y + r * 0.3} r={r * 0.75} />
            <circle cx={x - r * 0.2} cy={y - r * 0.55} r={r * 0.6} />
          </g>
        );
      })}
      {/* the cone with its face */}
      <g transform={`translate(${cx} 804) scale(${(1.15 * sx).toFixed(4)} ${(1.15 * sy).toFixed(4)}) translate(${-cx} -804)`}>
        <path d={`M1230 804 C1380 790 1480 540 1556 ${craterY + 8} L1724 ${craterY + 8} C1800 540 1900 790 2050 804 Z`} fill={rock} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
        <path d={`M1556 ${craterY + 8} C1480 540 1380 790 1230 804 L1330 804 C1450 700 1500 560 1560 ${craterY + 40} Z`} fill={mix(rock, "#FFFFFF", 0.3)} opacity={0.7} />
        <ellipse cx={cx} cy={craterY + 6} rx={92} ry={20} fill={mix(rock, "#8A6A60", 0.25)} />
        <ellipse cx={cx} cy={craterY + 8} rx={80} ry={14} fill={lava} opacity={glow} />
        {/* pale lava running down in two soft streams */}
        <path d={`M${cx - 40} ${craterY + 14} C${cx - 52} 560 ${cx - 30} 610 ${cx - 56} 690`} fill="none" stroke={lava} strokeWidth={16} strokeLinecap="round" opacity={0.85 * glow} />
        <path d={`M${cx + 44} ${craterY + 14} C${cx + 60} 540 ${cx + 40} 590 ${cx + 66} 650`} fill="none" stroke={lava} strokeWidth={13} strokeLinecap="round" opacity={0.85 * glow} />
        {/* the face */}
        <g transform={`translate(${cx} 640)`}>
          {blink ? (
            <path d="M-46 0 q12 9 24 0 M22 0 q12 9 24 0" stroke="#7A5A66" strokeWidth={6} strokeLinecap="round" fill="none" />
          ) : (
            <>
              <ellipse cx={-34} cy={0} rx={10} ry={13} fill="#6A4A58" />
              <ellipse cx={34} cy={0} rx={10} ry={13} fill="#6A4A58" />
              <circle cx={-31} cy={-5} r={3.4} fill="#FFFFFF" />
              <circle cx={37} cy={-5} r={3.4} fill="#FFFFFF" />
            </>
          )}
          <path d={`M-18 22 Q0 ${40 + crouch * -6} 18 22`} fill="none" stroke="#6A4A58" strokeWidth={6} strokeLinecap="round" />
          <circle cx={-58} cy={22} r={13} fill={c.accent} opacity={0.5} />
          <circle cx={58} cy={22} r={13} fill={c.accent} opacity={0.5} />
        </g>
      </g>
      {/* sparks that float up from the crater at night */}
      {time === "night"
        ? Array.from({ length: 9 }, (_, k) => {
            const a = loop(t * 0.12 + random(`vs${k}`), 1);
            return <circle key={k} cx={cx + (random(`vx${k}`) - 0.5) * 150 + Math.sin(a * 9 + k) * 20} cy={410 - a * 260} r={4 + random(`vr${k}`) * 3} fill={lava} opacity={Math.sin(a * Math.PI) * 0.8} />;
          })
        : null}
      {/* round rocks and ferns at the left */}
      {[
        [90, 800, 70, 40],
        [210, 810, 50, 28],
        [1180, 812, 46, 24],
      ].map(([x, y, rx, ry], k) => (
        <g key={`r${k}`}>
          <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={mix(c.mid, "#9A8078", 0.3)} stroke="#FFFFFF" strokeWidth={4} />
          <ellipse cx={x - rx * 0.3} cy={y - ry * 0.35} rx={rx * 0.3} ry={ry * 0.22} fill="#FFFFFF" opacity={0.5} />
          <circle cx={x + rx * 0.3} cy={y + ry * 0.1} r={4} fill={mix(c.mid, "#7A6058", 0.4)} />
        </g>
      ))}
      <Fern x={70} y={GROUND} s={1.35} t={t} k={0} fill={c.near} />
      <Fern x={250} y={GROUND} s={0.95} t={t} k={2} fill={mix(c.near, "#7FC890", 0.3)} />
      <Fern x={1860} y={GROUND} s={0.9} t={t} k={4} fill={c.near} />
      {time === "night" ? <Stars n={14} t={t} color={c.light} bottom={300} seed="vsk" /> : null}
    </>
  );
};

/* ---------- cave ---------- */
const Crystal: React.FC<{ x: number; y: number; h: number; w: number; tilt: number; fill: string; lit: number }> = ({ x, y, h, w, tilt, fill, lit }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
    <path d={`M${-w / 2} 0 L${-w / 2} ${-h * 0.7} L0 ${-h} L${w / 2} ${-h * 0.7} L${w / 2} 0 Z`} fill={fill} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
    <path d={`M0 ${-h} L${w / 2} ${-h * 0.7} L${w / 2} 0 L${w * 0.1} 0 L${w * 0.1} ${-h * 0.72} Z`} fill={mix(fill, "#7A6AB8", 0.22)} opacity={0.55} />
    <path d={`M${-w * 0.3} ${-h * 0.15} V${-h * 0.62}`} stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" opacity={0.35 + 0.5 * lit} />
  </g>
);

const Cave: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const wallTop = mix(c.far, c.mid, 0.4);
  const col = [c.accent, mix("#A8E4F0", c.far, 0.1), mix("#C6B2F2", c.far, 0.1), mix("#B8EBD0", c.far, 0.1)];
  const night = time === "night";
  const lampOp = night ? 0.5 : 0;
  const wx = 1780;
  const wy = 520;
  const arch = (r: number) => `M${wx - r} ${GROUND + 4} V${300 + r} A${r} ${r} 0 0 1 ${wx + r} ${300 + r} V${GROUND + 4} Z`;
  const glint = (x: number, y: number, k: number, r: number) => {
    const ph = loop(t * 0.5 - x / 520 + k * 0.13, 3);
    const v = ph < 0.6 ? Math.sin((ph / 0.6) * Math.PI) : 0;
    return <Glint key={`g${k}`} x={x} y={y} r={r * (0.5 + v)} fill="#FFFFFF" opacity={0.15 + 0.85 * v} />;
  };
  const swing = Math.sin(t * 0.45) * 4;
  const blink = loop(t, 7.5) < 0.2;
  return (
    <>
      <rect x={0} y={0} width={W} height={GROUND + 4} fill={wallTop} />
      <rect x={0} y={0} width={W} height={GROUND + 4} fill={mix(c.mid, c.far, 0.5)} opacity={0.55} />
      {/* big soft rock humps on the back wall */}
      <path d={hills(640, 120, 380, 1.3)} fill={c.mid} opacity={0.7} />
      <path d={hills(740, 70, 300, 4.1)} fill={c.near} opacity={0.55} />
      {/* the round skylight: sky, sun or moon, a cloud, and the beam of light */}
      <defs>
        <clipPath id="cavWin">
          <path d={arch(120)} />
        </clipPath>
        <linearGradient id="cavSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.skyTop} />
          <stop offset="1" stopColor={c.skyBot} />
        </linearGradient>
      </defs>
      <path d={arch(138)} fill={mix(c.far, "#FFFFFF", 0.55)} />
      <g clipPath="url(#cavWin)">
        <rect x={wx - 130} y={290} width={260} height={GROUND} fill="url(#cavSky)" />
        {night ? (
          <>
            <Stars n={9} t={t} color={c.light} bottom={0} seed="cvw" />
            <circle cx={wx + 10} cy={wy - 50} r={44} fill="#FFF6DA" />
            <circle cx={wx - 6} cy={wy - 62} r={8} fill={mix("#FFF6DA", c.skyTop, 0.12)} />
            {Array.from({ length: 7 }, (_, k) => (
              <circle key={k} cx={wx - 100 + random(`cws${k}`) * 200} cy={wy - 160 + random(`cwy${k}`) * 150} r={2.5} fill={c.light} opacity={twinkle(t, k)} />
            ))}
          </>
        ) : time === "sunset" ? (
          <circle cx={wx} cy={wy + 150} r={64} fill="#FFC48E" />
        ) : (
          <>
            <circle cx={wx + 20} cy={wy - 60} r={46} fill="#FFF1A6" />
            <circle cx={wx + 20} cy={wy - 60} r={74} fill={c.light} opacity={0.3} />
          </>
        )}
        <Cloud x={drift(wx - 200, t, 4, 700) + 400} y={wy + 20} s={0.5} fill={night ? mix(c.skyBot, "#FFFFFF", 0.25) : "#FFFFFF"} opacity={night ? 0.5 : 0.95} />
        <path d={hills(wy + 250, 60, 120, 0.4)} fill={c.near} />
      </g>
      <path d={arch(120)} fill="none" stroke="#FFFFFF" strokeWidth={6} opacity={0.8} />
      {/* the light beam falls to the left, softly */}
      <path d={`M${wx - 100} ${wy + 60} L${wx + 80} ${wy + 100} L${1000} ${GROUND} L${760} ${GROUND} Z`} fill={night ? "#DCE4FF" : c.light} opacity={(night ? 0.1 : 0.2) + 0.03 * Math.sin(t * 0.4)} />
      {/* stalactites along the top and sides */}
      {[
        [40, 110, 60],
        [170, 150, 64],
        [330, 90, 56],
        [560, 70, 50],
        [840, 80, 50],
        [1100, 70, 46],
        [1330, 90, 56],
        [1540, 170, 66],
        [1700, 100, 60],
        [1860, 120, 60],
      ].map(([x, h, w], k) => (
        <path key={`st${k}`} d={`M${x - w} -10 L${x - w * 0.3} ${h * 0.7} Q${x} ${h + 10} ${x + w * 0.3} ${h * 0.7} L${x + w} -10 Z`} fill={mix(c.near, "#FFFFFF", 0.3)} stroke={mix(c.near, "#FFFFFF", 0.3)} strokeWidth={16} strokeLinejoin="round" />
      ))}
      {/* the little sleeping bat hanging from a stalactite at the right */}
      <g transform={`translate(1540 ${180 + 4}) rotate(${swing.toFixed(2)}) scale(1.3)`}>
        <path d="M0 -4 V14" stroke={c.far} strokeWidth={5} />
        <ellipse cx={0} cy={52} rx={30} ry={38} fill={mix("#B8A4E0", c.mid, 0.15)} stroke="#FFFFFF" strokeWidth={4} />
        <path d="M-26 42 Q-40 70 -8 86 Q-18 60 -4 40 Z M26 42 Q40 70 8 86 Q18 60 4 40 Z" fill={mix("#9C88CC", c.mid, 0.15)} />
        <path d="M-20 26 L-26 6 L-8 20 Z M20 26 L26 6 L8 20 Z" fill={mix("#B8A4E0", c.mid, 0.15)} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
        {blink ? (
          <path d="M-14 44 q6 5 12 0 M2 44 q6 5 12 0" stroke="#4A3A6A" strokeWidth={4} strokeLinecap="round" fill="none" />
        ) : (
          <path d="M-14 44 q6 -6 12 0 M2 44 q6 -6 12 0" stroke="#4A3A6A" strokeWidth={4} strokeLinecap="round" fill="none" />
        )}
        <circle cx={-18} cy={54} r={6} fill={c.accent} opacity={0.6} />
        <circle cx={18} cy={54} r={6} fill={c.accent} opacity={0.6} />
        <path d="M-5 58 Q0 63 5 58" stroke="#4A3A6A" strokeWidth={3} fill="none" strokeLinecap="round" />
      </g>
      {/* crystal clusters at both sides; their glints run along them */}
      {[
        [90, GROUND + 4, 300, 74, -8, 0],
        [190, GROUND + 4, 190, 58, 10, 1],
        [300, GROUND + 4, 120, 46, 18, 2],
        [30, GROUND + 4, 170, 52, -22, 3],
        [1560, GROUND + 4, 120, 46, -16, 2],
        [1660, GROUND + 4, 210, 60, -6, 3],
        [1860, GROUND + 4, 300, 78, 8, 0],
        [1770, GROUND + 4, 170, 56, 16, 1],
      ].map(([x, y, h, w, tilt, ci], k) => {
        const lit = 0.5 + 0.5 * Math.sin(t * 0.6 - x / 300);
        return (
          <g key={`cr${k}`}>
            <circle cx={x} cy={y - h * 0.5} r={h * 0.55} fill={col[ci]} opacity={(night ? 0.3 : 0.12) * (0.7 + 0.3 * lit)} />
            <Crystal x={x} y={y} h={h} w={w} tilt={tilt} fill={col[ci]} lit={lit} />
          </g>
        );
      })}
      {[
        [110, 560, 0],
        [200, 690, 1],
        [60, 740, 2],
        [310, 770, 3],
        [1860, 560, 4],
        [1670, 720, 5],
        [1780, 650, 6],
      ].map(([x, y, k]) => glint(x, y, k, 22))}
      {/* a few small stones on the floor edge */}
      {[420, 1480].map((x, k) => (
        <ellipse key={k} cx={x} cy={GROUND - 4} rx={36} ry={14} fill={mix(c.near, c.mid, 0.4)} stroke="#FFFFFF" strokeWidth={3} />
      ))}
      {night ? <ellipse cx={960} cy={GROUND - 120} rx={900} ry={420} fill={c.light} opacity={lampOp * 0.12} /> : null}
    </>
  );
};

/* ---------- waterfall ---------- */
const Waterfall: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const water = mix(c.skyBot, "#8FD0E4", 0.55);
  const fall = mix(water, "#FFFFFF", 0.5);
  const WY = 770;
  const treeTrunk = mix(c.near, "#8A6448", 0.5);
  const rb = ["#F7A8B8", "#F9C79C", "#FBEAA0", "#B8E3B4", "#A9D4F2", "#C9B4EA"];
  const frogCol = mix("#9ED89A", c.near, 0.3);
  // the frog hops between two pads every 8 beats
  const Lh = loop(t, 8);
  const n = Math.floor(t / 8);
  const A = 300;
  const B = 500;
  const u = clamp01(Lh / 1.4);
  const from = n % 2 === 0 ? A : B;
  const to = n % 2 === 0 ? B : A;
  const e = u * u * (3 - 2 * u);
  const fx = from + (to - from) * e;
  const fy = WY + 8 - 70 * 4 * u * (1 - u);
  const land = Lh > 1.4 && Lh < 2.2 ? Math.sin(((Lh - 1.4) / 0.8) * Math.PI) * Math.exp(-(Lh - 1.4) * 1.5) : 0;
  const crouch = Lh > 7.5 ? Math.sin(((Lh - 7.5) / 0.5) * Math.PI * 0.5) : 0;
  const fsy = 1 - 0.16 * land - 0.14 * crouch + 0.1 * Math.sin(u * Math.PI);
  const dir = to > from ? 1 : -1;
  const mist = (k: number) => {
    const a = loop(t * 0.1 + k * 0.25, 1);
    return <circle key={k} cx={1700 + (k - 1.5) * 34 + Math.sin(a * 6 + k) * 12} cy={WY - a * 120} r={30 + a * 30} fill="#FFFFFF" opacity={0.5 * Math.sin(a * Math.PI)} />;
  };
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(680, 120, 380, 0.9)} fill={c.far} />
      {/* the cliff at the right and its lip */}
      <path d={`M1500 ${GROUND + 6} C1500 740 1530 520 1570 420 C1600 350 1660 322 1760 322 C1860 322 1960 340 1960 340 L1960 ${GROUND + 6} Z`} fill={c.mid} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      <path d={`M1500 ${GROUND + 6} C1500 740 1530 520 1570 420 C1585 390 1600 372 1620 360 C1590 480 1570 700 1590 ${GROUND + 6} Z`} fill={mix(c.mid, "#FFFFFF", 0.35)} opacity={0.7} />
      {[
        [1600, 350, 60],
        [1700, 322, 70],
        [1830, 334, 80],
      ].map(([x, y, r], k) => (
        <ellipse key={k} cx={x} cy={y} rx={r} ry={34} fill={k % 2 ? c.near : mix(c.near, "#FFFFFF", 0.15)} stroke="#FFFFFF" strokeWidth={4} />
      ))}
      <g transform={`rotate(${(Math.sin(t * 0.3) * 1).toFixed(2)} 1840 330)`}>
        <rect x={1830} y={250} width={20} height={86} rx={9} fill={treeTrunk} />
        <circle cx={1840} cy={226} r={60} fill={c.near} stroke="#FFFFFF" strokeWidth={4} />
        <circle cx={1816} cy={206} r={26} fill="#FFFFFF" opacity={0.2} />
      </g>
      {/* the water: a sheet with moving streaks */}
      <path d={`M1648 340 H1752 L1762 ${WY} H1638 Z`} fill={fall} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
      {[0, 1, 2, 3].map((k) => (
        <path key={k} d={`M${1664 + k * 26} 350 V${WY - 6}`} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" strokeDasharray="70 60" strokeDashoffset={-loop(t * 80 + k * 37, 130)} opacity={0.75} />
      ))}
      <ellipse cx={1700} cy={WY} rx={90 + Math.sin(t * 1.2) * 6} ry={16} fill="#FFFFFF" opacity={0.85} />
      {[0, 1, 2, 3].map((k) => mist(k))}
      {/* rainbow in the mist of the falls */}
      <g opacity={(time === "night" ? 0.28 : 0.6) * (0.88 + 0.12 * Math.sin(t * 0.35))} clipPath="url(#wfClip)">
        <defs>
          <clipPath id="wfClip">
            <rect x={0} y={0} width={W} height={WY - 4} />
          </clipPath>
        </defs>
        {rb.map((f, k) => (
          <circle key={k} cx={1690} cy={WY + 10} r={200 - k * 11} fill="none" stroke={f} strokeWidth={12} />
        ))}
      </g>
      {/* the lake across the whole width */}
      <rect x={0} y={WY} width={W} height={GROUND - WY + 4} fill={water} />
      <rect x={0} y={WY} width={W} height={8} fill={mix(water, "#FFFFFF", 0.35)} />
      {[0, 1].map((r) => (
        <path key={r} d={waveLine(WY + 22 + r * 18, 3, 70 + r * 20, t * 0.5 * (r ? -1 : 1))} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.4 - r * 0.1} />
      ))}
      {[0, 1].map((k) => {
        const a = loop(t * 0.18 + k * 0.5, 1);
        return <ellipse key={k} cx={1700} cy={WY + 14} rx={40 + a * 220} ry={4 + a * 10} fill="none" stroke="#FFFFFF" strokeWidth={4 * (1 - a) + 1} opacity={0.6 * (1 - a)} />;
      })}
      {/* lily pads and the frog */}
      {[A, B].map((x, k) => {
        const bob = Math.sin(t * 0.5 + k * 2) * 2 + (Math.abs(fx - x) < 40 ? land * 4 : 0);
        return (
          <g key={k} transform={`translate(${x} ${WY + 20 + bob})`}>
            <ellipse cx={0} cy={0} rx={62} ry={16} fill={mix(c.near, "#B8E6A8", 0.2)} stroke="#FFFFFF" strokeWidth={3} />
            <path d="M0 0 L40 -8 L44 4 Z" fill={water} />
            {k ? (
              <g fill={c.accent} stroke="#FFFFFF" strokeWidth={2}>
                {[-14, 0, 14].map((o) => (
                  <ellipse key={o} cx={o - 30} cy={-14} rx={8} ry={14} transform={`rotate(${o} ${o - 30} -2)`} />
                ))}
              </g>
            ) : null}
          </g>
        );
      })}
      <g transform={`translate(${fx.toFixed(1)} ${fy.toFixed(1)}) scale(${1.5 * dir} 1.5) scale(1 ${fsy.toFixed(3)})`}>
        <ellipse cx={-16} cy={-2} rx={22} ry={11} fill={mix(frogCol, "#5FA877", 0.3)} />
        <ellipse cx={0} cy={-20} rx={30} ry={24} fill={frogCol} stroke="#FFFFFF" strokeWidth={4} />
        <ellipse cx={4} cy={-12} rx={16} ry={11} fill={mix(frogCol, "#FFFFFF", 0.5)} />
        <circle cx={-12} cy={-42} r={11} fill="#FFFFFF" stroke={frogCol} strokeWidth={3} />
        <circle cx={14} cy={-42} r={11} fill="#FFFFFF" stroke={frogCol} strokeWidth={3} />
        <circle cx={-10} cy={-41} r={5} fill="#3C4A66" />
        <circle cx={16} cy={-41} r={5} fill="#3C4A66" />
        <path d="M-6 -22 Q8 -12 22 -24" fill="none" stroke="#3C4A66" strokeWidth={3} strokeLinecap="round" />
        <circle cx={22} cy={-26} r={5} fill={c.accent} opacity={0.6} />
      </g>
      {/* a small green knoll with a tree at the left */}
      <path d={`M-60 ${WY + 6} C-40 640 100 600 200 640 C280 670 300 720 330 ${WY + 6} Z`} fill={c.near} stroke="#FFFFFF" strokeWidth={4} />
      <g transform={`rotate(${(Math.sin(t * 0.35 + 1) * 1.2).toFixed(2)} 110 650)`}>
        <rect x={100} y={520} width={22} height={130} rx={10} fill={treeTrunk} />
        <circle cx={110} cy={500} r={70} fill={mix(c.near, "#7FC890", 0.2)} stroke="#FFFFFF" strokeWidth={4} />
        <circle cx={86} cy={480} r={26} fill="#FFFFFF" opacity={0.2} />
        <circle cx={140} cy={520} r={5} fill={c.accent} />
        <circle cx={76} cy={520} r={5} fill={c.accent} />
      </g>
      {time === "night" ? <Stars n={14} t={t} color={c.light} bottom={380} seed="wfs" /> : null}
    </>
  );
};

/* ---------- flowerField ---------- */
const hillY = (x: number, y: number, amp: number, wave: number, phase: number) => y - amp * (0.5 + 0.5 * Math.sin(x / wave + phase)) - amp * 0.25 * Math.sin(x / (wave * 0.37) + phase * 2.1);

const Flower: React.FC<{ x: number; y: number; h: number; kind: number; col: string; centre: string; t: number; k: number }> = ({ x, y, h, kind, col, centre, t, k }) => {
  const ang = Math.sin(t * 0.7 - x / 170 + k * 0.1) * 5;
  const stem = mix("#8CCB8C", "#5FA877", 0.3);
  return (
    <g transform={`rotate(${ang.toFixed(2)} ${x} ${y})`}>
      <path d={`M${x} ${y} Q${x + 8} ${y - h * 0.5} ${x} ${y - h}`} fill="none" stroke={stem} strokeWidth={Math.max(5, h * 0.035)} strokeLinecap="round" />
      <ellipse cx={x + 16} cy={y - h * 0.3} rx={h * 0.1} ry={h * 0.04} fill={stem} transform={`rotate(-30 ${x + 16} ${y - h * 0.3})`} />
      <g transform={`translate(${x} ${y - h})`}>
        {kind === 0 ? (
          <>
            {Array.from({ length: 8 }, (_, i) => (
              <ellipse key={i} cx={0} cy={-h * 0.11} rx={h * 0.045} ry={h * 0.085} fill={col} stroke="#FFFFFF" strokeWidth={2} transform={`rotate(${i * 45})`} />
            ))}
            <circle r={h * 0.07} fill={centre} />
          </>
        ) : kind === 1 ? (
          <>
            <path d={`M${-h * 0.1} ${-h * 0.14} Q${-h * 0.1} ${h * 0.08} 0 ${h * 0.09} Q${h * 0.1} ${h * 0.08} ${h * 0.1} ${-h * 0.14} L${h * 0.05} ${-h * 0.07} L0 ${-h * 0.16} L${-h * 0.05} ${-h * 0.07} Z`} fill={col} stroke="#FFFFFF" strokeWidth={2.5} strokeLinejoin="round" />
            <path d={`M${-h * 0.05} ${-h * 0.05} Q${-h * 0.05} ${h * 0.04} ${-h * 0.02} ${h * 0.06}`} stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.6} strokeLinecap="round" />
          </>
        ) : kind === 2 ? (
          <>
            {[
              [-0.07, 0.02],
              [0.07, 0.02],
              [0, -0.08],
              [-0.04, 0.09],
              [0.05, 0.09],
            ].map(([ox, oy], i) => (
              <circle key={i} cx={ox * h} cy={oy * h} r={h * 0.07} fill={col} stroke="#FFFFFF" strokeWidth={2} />
            ))}
            <circle r={h * 0.05} fill={centre} />
          </>
        ) : (
          <>
            {Array.from({ length: 5 }, (_, i) => (
              <circle key={i} cx={0} cy={-h * 0.085} r={h * 0.065} fill={col} stroke="#FFFFFF" strokeWidth={2} transform={`rotate(${i * 72})`} />
            ))}
            <circle r={h * 0.045} fill={centre} />
          </>
        )}
      </g>
    </g>
  );
};

const Butterfly: React.FC<{ x: number; y: number; s: number; t: number; k: number; fill: string; fill2: string }> = ({ x, y, s, t, k, fill, fill2 }) => {
  const f = 0.3 + 0.7 * Math.abs(Math.cos(t * 3.4 + k));
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s}) rotate(${(Math.sin(t * 0.6 + k) * 12).toFixed(1)})`}>
      <g transform={`scale(${f.toFixed(3)} 1)`}>
        {[-1, 1].map((m) => (
          <g key={m} transform={`scale(${m} 1)`}>
            <path d="M4 -4 C20 -40 52 -34 44 -6 C40 4 14 4 4 -4 Z" fill={fill} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
            <path d="M4 2 C18 10 38 18 28 34 C16 36 6 20 4 2 Z" fill={fill2} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
            <circle cx={26} cy={-14} r={6} fill="#FFFFFF" opacity={0.6} />
          </g>
        ))}
      </g>
      <rect x={-3} y={-12} width={6} height={32} rx={3} fill="#7A6A8A" />
      <path d="M-1 -12 Q-8 -28 -14 -26 M1 -12 Q8 -28 14 -26" stroke="#7A6A8A" strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </g>
  );
};

const FlowerField: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const rows = [
    { y: 640, amp: 80, wave: 380, ph: 0.6, fill: c.far },
    { y: 690, amp: 60, wave: 320, ph: 2.1, fill: mix(c.far, "#F4C6DA", 0.35) },
    { y: 735, amp: 44, wave: 280, ph: 3.6, fill: mix(c.mid, "#F8EBA0", 0.35) },
    { y: 775, amp: 30, wave: 240, ph: 5.0, fill: mix(c.mid, "#CBB8EE", 0.3) },
  ];
  const dotCols = ["#FFFFFF", "#FFB6CC", "#FFE58A", "#C9B6F2", "#FFC8A0"];
  const night = time === "night";
  const flowers = [
    ...[40, 140, 240, 330, 430].map((x, k) => ({ x, h: 260 - k * 36 + (k % 2) * 30, k })),
    ...[1500, 1600, 1700, 1800, 1890].map((x, k) => ({ x, h: 150 + k * 36 - (k % 2) * 20, k: k + 5 })),
    ...Array.from({ length: 11 }, (_, i) => ({ x: 520 + i * 90 + (i % 2) * 14, h: 60 + (i % 3) * 14, k: i + 10 })),
  ];
  const cols = [c.accent, "#FFFFFF", "#FFE58A", "#C9B6F2", "#FFB08A", "#9FD4F2"];
  const bf = (cx: number, cy: number, ax: number, ay: number, sp: number, ph: number) => ({ x: cx + ax * Math.sin(t * 0.17 * sp + ph), y: cy + ay * Math.sin(t * 0.34 * sp + 2 * ph) });
  const b1 = bf(230, 560, 120, 50, 1, 0);
  const b2 = bf(1720, 520, 110, 60, 1.1, 1.5);
  const b3 = bf(1150, 330, 160, 40, 0.8, 3);
  const b4 = bf(1480, 680, 60, 30, 1.3, 4.5);
  const bee = (tt: number) => ({ x: 600 + 180 * Math.sin(tt * 0.22) + 50 * Math.sin(tt * 0.9), y: 590 + 60 * Math.sin(tt * 0.31) + 30 * Math.cos(tt * 0.9) });
  const bp = bee(t);
  return (
    <>
      <SkyM {...p} clouds={4} />
      {rows.map((r, i) => (
        <path key={i} d={hills(r.y, r.amp, r.wave, r.ph)} fill={r.fill} />
      ))}
      {rows.map((r, i) =>
        Array.from({ length: 30 }, (_, k) => {
          const x = random(`ffx${i}-${k}`) * W;
          const y = hillY(x, r.y, r.amp, r.wave, r.ph) + 12 + random(`ffy${i}-${k}`) * (i === 3 ? 30 : 50);
          return <circle key={`${i}-${k}`} cx={x + Math.sin(t * 0.5 + k) * 2} cy={y} r={4 + i * 1.2 + random(`ffr${i}-${k}`) * 2} fill={dotCols[(k + i) % dotCols.length]} opacity={0.85} />;
        }),
      )}
      {flowers.map(({ x, h, k }) => (
        <Flower key={k} x={x} y={GROUND + 4} h={h} kind={k % 4} col={cols[k % cols.length]} centre={k % 2 ? "#FFD36E" : "#FFFFFF"} t={t} k={k} />
      ))}
      {/* the bee and its dotted trail */}
      {Array.from({ length: 9 }, (_, i) => {
        const q = bee(t - (i + 1) * 0.5);
        return <circle key={i} cx={q.x} cy={q.y} r={4.5 - i * 0.35} fill={night ? c.light : "#FFFFFF"} opacity={0.7 - i * 0.07} />;
      })}
      <g transform={`translate(${bp.x.toFixed(1)} ${bp.y.toFixed(1)}) scale(1.4)`}>
        <ellipse cx={-6} cy={-16} rx={14} ry={9} fill="#FFFFFF" opacity={0.7} transform={`rotate(${-20 + Math.sin(t * 9) * 14} -6 -10)`} />
        <ellipse cx={8} cy={-16} rx={14} ry={9} fill="#FFFFFF" opacity={0.7} transform={`rotate(${20 - Math.sin(t * 9) * 14} 8 -10)`} />
        <ellipse cx={0} cy={0} rx={24} ry={17} fill="#FFE58A" stroke="#FFFFFF" strokeWidth={3} />
        <path d="M-6 -15 V15 M8 -14 V14" stroke="#9A7A5A" strokeWidth={6} strokeLinecap="round" />
        <circle cx={14} cy={-3} r={3.5} fill="#3C4A66" />
        <path d="M12 5 Q17 9 21 4" stroke="#3C4A66" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      </g>
      <Butterfly {...b1} s={1.4} t={t} k={0} fill={c.accent} fill2={PASTELS[1]} />
      <Butterfly {...b2} s={1.5} t={t} k={1} fill="#C9B6F2" fill2={PASTELS[3]} />
      <Butterfly {...b3} s={1.3} t={t} k={2} fill="#FFE58A" fill2="#FFB08A" />
      <Butterfly {...b4} s={1.1} t={t} k={3} fill="#9FD4F2" fill2={PASTELS[0]} />
      {night ? <Glow t={t} color={c.light} n={14} top={430} bottom={GROUND - 60} /> : null}
    </>
  );
};

/* ---------- riceField ---------- */
const Egret: React.FC<{ t: number; col: string; d: number; blink?: boolean }> = ({ t, col, d }) => {
  const hx = 40 + 34 * d;
  const hy = -150 + 124 * d;
  const bob = Math.sin(t * 0.8) * 1.5;
  return (
    <g transform={`translate(0 ${bob})`}>
      <path d="M-6 0 L-2 -62 M8 0 L4 -62" stroke="#9A8870" strokeWidth={5} strokeLinecap="round" fill="none" />
      <path d="M-40 -82 Q-64 -92 -78 -76 Q-56 -76 -40 -70 Z" fill={col} stroke="#E4E8F0" strokeWidth={2} />
      <ellipse cx={0} cy={-80} rx={42} ry={24} fill={col} stroke="#E4E8F0" strokeWidth={3} transform="rotate(-8)" />
      <path d={`M26 -92 Q${60 + 16 * d} ${-120 + 50 * d} ${hx} ${hy}`} fill="none" stroke={col} strokeWidth={13} strokeLinecap="round" />
      <circle cx={hx} cy={hy} r={11} fill={col} stroke="#E4E8F0" strokeWidth={2} />
      <path d={`M${hx + 9} ${hy - 2} L${hx + 40} ${hy + 6 + 14 * d} L${hx + 9} ${hy + 6} Z`} fill="#FFC27A" stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={hx + 3} cy={hy - 3} r={2.8} fill="#3C4A66" />
    </g>
  );
};

const FlyingEgret: React.FC<{ t: number; k: number; col: string }> = ({ t, k, col }) => {
  const fl = Math.sin(t * 2.6 + k) * 30;
  return (
    <g>
      <path d="M-34 6 L-84 14" stroke="#9A8870" strokeWidth={4} strokeLinecap="round" />
      <g transform={`rotate(${-fl * 0.7} -6 -6)`}>
        <path d="M-6 -6 Q-26 -70 -78 -74 Q-56 -34 -14 4 Z" fill={mix(col, "#C9D4EA", 0.25)} stroke="#E4E8F0" strokeWidth={2} strokeLinejoin="round" />
      </g>
      <ellipse cx={0} cy={0} rx={38} ry={16} fill={col} stroke="#E4E8F0" strokeWidth={3} />
      <path d="M30 -4 Q46 -18 52 -10" stroke={col} strokeWidth={10} strokeLinecap="round" fill="none" />
      <circle cx={54} cy={-11} r={8} fill={col} stroke="#E4E8F0" strokeWidth={2} />
      <path d="M60 -12 L80 -8 L60 -6 Z" fill="#FFC27A" />
      <circle cx={56} cy={-13} r={2.4} fill="#3C4A66" />
      <g transform={`rotate(${fl} -6 -6)`}>
        <path d="M-6 -6 Q-30 -62 -84 -56 Q-60 -24 -14 6 Z" fill={col} stroke="#E4E8F0" strokeWidth={2} strokeLinejoin="round" />
      </g>
    </g>
  );
};

const RiceField: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const egret = night ? mix("#FFFFFF", c.skyBot, 0.15) : "#FFFFFF";
  const bands = [
    { y: 676, amp: 12, wave: 260, ph: 0.4, fill: c.near },
    { y: 712, amp: 14, wave: 300, ph: 2.2, fill: mix(c.near, "#F2E7A0", 0.4) },
    { y: 750, amp: 14, wave: 340, ph: 4.0, fill: mix(c.near, "#7FCB94", 0.3) },
    { y: 786, amp: 10, wave: 280, ph: 5.6, fill: mix(c.near, "#F2E7A0", 0.2) },
  ];
  const dike = mix(c.ground, "#FFFFFF", 0.5);
  const water = mix(c.skyBot, "#BDE4EE", 0.5);
  // the dip of the wading egret every 8 beats: down, a small overshoot, back up
  const L = loop(t, 8);
  const dip = L < 1.6 ? Math.sin((L / 1.6) * Math.PI) * (1 + 0.1 * Math.sin((L / 1.6) * Math.PI * 3)) : 0;
  const ex = 330;
  const ey = 776;
  const ring = L > 0.7 && L < 2.4 ? (L - 0.7) / 1.7 : -1;
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(560, 190, 520, 0.3)} fill={c.far} />
      <path d={hills(630, 130, 400, 2.4)} fill={mix(c.far, c.mid, 0.6)} />
      {/* mist drifting between the mountains */}
      {[0, 1, 2].map((k) => (
        <ellipse key={k} cx={drift(k * 900 + 200, t, 2, 2700)} cy={600 + k * 20} rx={260} ry={22} fill="#FFFFFF" opacity={night ? 0.14 : 0.35} />
      ))}
      <path d={hills(676, 40, 260, 1.4)} fill={mix(c.mid, c.near, 0.5)} />
      {/* flying egrets, high in the sky */}
      {[0, 1].map((k) => (
        <g key={k} transform={`translate(${drift(k * 330, t, 7, 2800).toFixed(1)} ${(300 + k * 40 + Math.sin(t * 0.4 + k) * 10).toFixed(1)}) scale(${(1.3 - k * 0.2).toFixed(2)})`}>
          <FlyingEgret t={t} k={k * 1.3} col={egret} />
        </g>
      ))}
      {/* the terraces: green bands with pale dikes, the rice rippling in waves */}
      {bands.map((b, i) => (
        <g key={i}>
          <path d={band(b.y, b.amp, b.wave, b.ph)} fill={b.fill} />
          <path d={waveLine(b.y, b.amp, b.wave, b.ph)} fill="none" stroke={dike} strokeWidth={8} strokeLinecap="round" />
          {i === 1 || i === 3 ? <ellipse cx={i === 1 ? 1560 : 380} cy={b.y + 22} rx={150} ry={9} fill={water} opacity={0.8} /> : null}
          {Array.from({ length: 42 }, (_, k) => {
            const x = k * 47 + ((i * 17) % 40);
            const y = b.y + b.amp * Math.sin(x / b.wave + b.ph) + 20 + (k % 2) * 12;
            const sw = Math.sin(t * 0.8 - x / 140 + i) * 4;
            const tuft = mix(b.fill, "#3E9A5E", 0.3);
            return (
              <g key={k} transform={`translate(${x} ${y})`}>
                {[-8, 0, 8].map((o) => (
                  <path key={o} d={`M${o} 0 Q${o + sw * 0.5} -12 ${o * 1.4 + sw} -22`} stroke={tuft} strokeWidth={4} strokeLinecap="round" fill="none" />
                ))}
                {i === 1 || i === 3 ? <circle cx={sw + 6} cy={-24} r={3} fill={c.accent} /> : null}
              </g>
            );
          })}
        </g>
      ))}
      {/* the wading egret: it dips its head for a fish */}
      <g transform={`translate(${ex} ${ey})`}>
        <ellipse cx={0} cy={4} rx={50} ry={9} fill={water} opacity={0.8} />
        {ring > 0 ? <ellipse cx={42} cy={6} rx={10 + ring * 60} ry={3 + ring * 10} fill="none" stroke="#FFFFFF" strokeWidth={4 * (1 - ring) + 1} opacity={0.8 * (1 - ring)} /> : null}
        <g transform="scale(1.35)">
          <Egret t={t} col={egret} d={dip} />
        </g>
      </g>
      {/* a conical hat on a stake at the right dike */}
      <g transform={`translate(1790 ${GROUND - 8}) rotate(${(Math.sin(t * 0.4) * 2).toFixed(2)})`}>
        <rect x={-3} y={-150} width={6} height={150} rx={3} fill={mix(c.ground, "#9A7650", 0.5)} />
        <path d="M-52 -130 Q0 -196 52 -130 Q0 -118 -52 -130 Z" fill={mix(c.ground, "#F6E2A0", 0.6)} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
        <path d="M-30 -138 Q0 -172 30 -138" fill="none" stroke={mix(c.ground, "#C9A868", 0.5)} strokeWidth={3} />
        <path d="M-30 -122 q-4 30 -14 46 M30 -122 q4 30 14 46" stroke={c.accent} strokeWidth={5} fill="none" strokeLinecap="round" />
      </g>
      {night ? <Glow t={t} color={c.light} n={16} top={520} bottom={GROUND - 20} /> : null}
    </>
  );
};

export const NATURE1_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  island: Island,
  arctic: Arctic,
  volcano: Volcano,
  cave: Cave,
  waterfall: Waterfall,
  flowerField: FlowerField,
  riceField: RiceField,
};
