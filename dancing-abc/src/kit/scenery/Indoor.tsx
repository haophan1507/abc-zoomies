// Shared places (classroom, bedroom, kitchen, bakery, toyRoom, library, rainy, lanternFest), drawn the same way as More.tsx:
// the five rooms paint a wall over the whole sky and show the time of day through a window (the sky colours of the look,
// a sun or moon with a little face) and with a lamp that glows at night; the two outdoor places (rainy, lanternFest) keep
// the open sky. Things sit at the left and right sides, the middle stays calm for the characters. Everything is pale and
// takes its colours from the look, so sunset and night re-colour it by themselves. Pure functions of the beat.
import React from "react";
import { random } from "remotion";
import { W } from "../stage";
import { mix } from "../theme";
import { Cloud, drift, Glow, GROUND, hills, loop, PASTELS, SkyM, twinkle, type P } from "./parts";
import type { Look } from "./colors";
import type { SharedPlace } from "./places";

/* ---------- small helpers ---------- */
/** 0..1 smooth step */
const sstep = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
};
/** a damped wobble that starts at 1 and settles to 0 as x goes 0..1 (a bounce with overshoot) */
const settle = (x: number) => (x >= 1 ? 0 : Math.exp(-4.5 * x) * Math.cos(x * 9));
/** a blink: 1 = open, dips to 0 for a short moment once every `every` beats */
const blink = (t: number, every: number, k = 0) => {
  const x = loop(t + k, every);
  return x > every - 0.5 ? 1 - Math.sin(((x - (every - 0.5)) / 0.5) * Math.PI) : 1;
};
const wood = (c: Look) => mix(c.ground, "#B98A5E", 0.5);
const shade = (hex: string, a = 0.12) => mix(hex, "#6A5A86", a);
const lite = (hex: string, a = 0.4) => mix(hex, "#FFFFFF", a);
const INK = "#6B5B7B";

/** a friendly face: dot eyes and a smile (awake), a wink, or closed sleepy eyes */
const Face: React.FC<{ x: number; y: number; r: number; mood?: "smile" | "sleepy" | "wink"; open?: number; blush?: string }> = ({ x, y, r, mood = "smile", open = 1, blush = "#FF9FAE" }) => {
  const ex = r * 0.34;
  const ey = y - r * 0.08;
  const eye = (sx: number, closed: boolean) =>
    closed ? (
      <path d={`M${x + sx - r * 0.13} ${ey} q${r * 0.13} ${r * 0.14} ${r * 0.26} 0`} fill="none" stroke={INK} strokeWidth={r * 0.07} strokeLinecap="round" />
    ) : (
      <ellipse cx={x + sx} cy={ey} rx={r * 0.075} ry={r * 0.075 * Math.max(0.12, open)} fill={INK} />
    );
  return (
    <g>
      <circle cx={x - r * 0.52} cy={y + r * 0.16} r={r * 0.13} fill={blush} opacity={0.5} />
      <circle cx={x + r * 0.52} cy={y + r * 0.16} r={r * 0.13} fill={blush} opacity={0.5} />
      {eye(-ex, mood === "sleepy" || mood === "wink")}
      {eye(ex, mood === "sleepy")}
      <path d={mood === "sleepy" ? `M${x - r * 0.12} ${y + r * 0.26} q${r * 0.12} ${r * 0.1} ${r * 0.24} 0` : `M${x - r * 0.2} ${y + r * 0.18} q${r * 0.2} ${r * 0.24} ${r * 0.4} 0`} fill="none" stroke={INK} strokeWidth={r * 0.07} strokeLinecap="round" />
    </g>
  );
};

/** a rounded rectangle with a soft shadow underneath and a highlight along the top: the basic prop body */
const Body: React.FC<{ x: number; y: number; w: number; h: number; r?: number; fill: string; dark?: number }> = ({ x, y, w, h, r = 14, fill, dark = 0.1 }) => (
  <g>
    <rect x={x} y={y + 5} width={w} height={h} rx={r} fill={shade(fill, 0.22)} opacity={0.55} />
    <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />
    <rect x={x + 5} y={y + 4} width={Math.max(0, w - 10)} height={Math.min(8, h / 3)} rx={4} fill="#FFFFFF" opacity={0.35} />
    <rect x={x} y={y + h * 0.78} width={w} height={h * 0.22} rx={r * 0.6} fill={shade(fill, dark + 0.08)} opacity={0.35} />
  </g>
);

/** the sun or moon of a window, with a face: smiling by day, sleepy at sunset, asleep at night */
const SkyBody: React.FC<{ cx: number; cy: number; r: number; t: number; time: P["time"]; c: Look }> = ({ cx, cy, r, t, time, c }) => {
  const bob = Math.sin(t * 0.5) * r * 0.06;
  if (time === "night")
    return (
      <g>
        <circle cx={cx} cy={cy + bob} r={r * 1.9} fill={c.light} opacity={0.14} />
        <circle cx={cx} cy={cy + bob} r={r} fill="#FFF6DA" />
        <circle cx={cx - r * 0.45} cy={cy + bob - r * 0.45} r={r * 0.17} fill={mix("#FFF6DA", c.skyTop, 0.14)} />
        <circle cx={cx + r * 0.55} cy={cy + bob + r * 0.5} r={r * 0.12} fill={mix("#FFF6DA", c.skyTop, 0.14)} />
        <Face x={cx} y={cy + bob + r * 0.05} r={r} mood="sleepy" blush="#F6C8B0" />
      </g>
    );
  return (
    <g>
      <circle cx={cx} cy={cy + bob} r={r * 1.8} fill={time === "sunset" ? "#FFD3A0" : c.light} opacity={0.35} />
      <circle cx={cx} cy={cy + bob} r={r} fill={time === "sunset" ? "#FFC48E" : "#FFF1A6"} />
      <Face x={cx} y={cy + bob + r * 0.05} r={r} mood={time === "sunset" ? "sleepy" : "smile"} blush="#FF9F8A" />
    </g>
  );
};

/** a window onto the sky of the look: clouds drift, the sun or moon bobs, stars twinkle at night. `id` must be unique per place. */
const Win: React.FC<P & { id: string; x: number; y: number; w: number; h: number; shape?: "rect" | "arch" | "round"; frame: string; bars?: boolean; beam?: boolean }> = ({ id, x, y, w, h, shape = "rect", frame, bars = true, beam = true, c, t, time }) => {
  const gid = `${id}-${time}`;
  const path =
    shape === "round"
      ? `M${x} ${y + h / 2} a${w / 2} ${h / 2} 0 1 0 ${w} 0 a${w / 2} ${h / 2} 0 1 0 ${-w} 0 Z`
      : shape === "arch"
        ? `M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z`
        : `M${x + 14} ${y} H${x + w - 14} Q${x + w} ${y} ${x + w} ${y + 14} V${y + h - 14} Q${x + w} ${y + h} ${x + w - 14} ${y + h} H${x + 14} Q${x} ${y + h} ${x} ${y + h - 14} V${y + 14} Q${x} ${y} ${x + 14} ${y} Z`;
  const cloud = time === "night" ? mix(c.skyBot, "#FFFFFF", 0.25) : time === "sunset" ? mix("#FFFFFF", "#F6B4B0", 0.35) : "#FFFFFF";
  const s = Math.min(w, h);
  const hill = mix(c.skyBot, c.near, 0.55);
  return (
    <g>
      {beam && time !== "sunset" ? <path d={`M${x + w * 0.1} ${y + h * 0.7} L${x + w * 0.9} ${y + h * 0.7} L${x - 220} ${GROUND} L${x - 640} ${GROUND} Z`} fill={c.light} opacity={time === "night" ? 0.05 : 0.09} /> : null}
      <defs>
        <clipPath id={`${gid}-c`}>
          <path d={path} />
        </clipPath>
        <linearGradient id={`${gid}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.skyTop} />
          <stop offset="1" stopColor={c.skyBot} />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${gid}-c)`}>
        <rect x={x} y={y} width={w} height={h} fill={`url(#${gid}-g)`} />
        {time === "night" ? Array.from({ length: 7 }, (_, k) => <circle key={k} cx={x + random(`wsx${id}${k}`) * w} cy={y + random(`wsy${id}${k}`) * h * 0.6} r={2 + random(`wsr${id}${k}`) * 2.5} fill={c.light} opacity={twinkle(t, k)} />) : null}
        <SkyBody cx={x + w * 0.62} cy={time === "sunset" ? y + h * 0.7 : y + h * 0.33} r={s * 0.16} t={t} time={time} c={c} />
        {[0, 1].map((k) => (
          <Cloud key={k} x={x + loop(k * w * 0.9 + t * 3.2, w * 1.8) - w * 0.35} y={y + h * (0.28 + k * 0.22)} s={s / 900 + 0.12 - k * 0.03} fill={cloud} opacity={time === "night" ? 0.4 : 0.95} />
        ))}
        <path d={`M${x - 10} ${y + h} V${y + h * 0.84} Q${x + w * 0.3} ${y + h * 0.7} ${x + w * 0.58} ${y + h * 0.82} T${x + w + 10} ${y + h * 0.78} V${y + h} Z`} fill={hill} />
      </g>
      {bars ? <path d={shape === "round" ? `M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}` : `M${x + w / 2} ${y} V${y + h} M${x} ${y + h * 0.52} H${x + w}`} stroke="#FFFFFF" strokeWidth={8} opacity={0.75} /> : null}
      <path d={path} fill="none" stroke={frame} strokeWidth={14} strokeLinejoin="round" />
      <path d={path} fill="none" stroke={lite(frame, 0.5)} strokeWidth={4} strokeLinejoin="round" transform="translate(-3 -3)" opacity={0.7} />
      {shape !== "round" ? <rect x={x - 16} y={y + h + 4} width={w + 32} height={18} rx={9} fill={frame} /> : null}
    </g>
  );
};

/** a soft warm pool of light (a lamp or a candle), a few stacked circles; it breathes a little */
const Pool: React.FC<{ x: number; y: number; r: number; color: string; a: number; t: number; k?: number }> = ({ x, y, r, color, a, t, k = 0 }) => {
  const b = 1 + Math.sin(t * 0.7 + k) * 0.04;
  return (
    <g>
      {Array.from({ length: 8 }, (_, i) => (
        <circle key={i} cx={x} cy={y} r={r * b * (1 - i / 9)} fill={color} opacity={a * 0.16} />
      ))}
    </g>
  );
};

/** plain wall: the whole frame down to the floor, with a lower panel and a rail */
const Wall: React.FC<{ c: Look; rail?: boolean; panel?: string; top?: number }> = ({ c, rail = true, panel, top = 596 }) => (
  <g>
    <rect x={0} y={0} width={W} height={GROUND + 2} fill={c.far} />
    <rect x={0} y={top} width={W} height={GROUND + 2 - top} fill={panel ?? c.mid} />
    {rail ? <rect x={0} y={top - 8} width={W} height={16} fill={lite(panel ?? c.mid, 0.45)} /> : null}
    <rect x={0} y={GROUND - 26} width={W} height={28} fill={mix(c.ground, panel ?? c.mid, 0.35)} />
  </g>
);

/* ---------- classroom ---------- */
const GLYPH: Record<string, string> = {
  A: "M-8 12 L0 -12 L8 12 M-5 4 H5",
  B: "M-6 -12 V12 M-6 -12 H1 Q8 -12 8 -6 Q8 0 1 0 H-6 M1 0 Q9 0 9 6 Q9 12 1 12 H-6",
  C: "M8 -6 Q4 -12 -1 -12 Q-8 -12 -8 0 Q-8 12 -1 12 Q4 12 8 6",
  D: "M-6 -12 V12 H0 Q8 12 8 0 Q8 -12 0 -12 Z",
  E: "M7 -12 H-6 V12 H7 M-6 0 H5",
  F: "M7 -12 H-6 V12 M-6 0 H5",
};
const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** a swag of letter pennants: the string is a curve, each flag swings in a travelling wave */
const Bunting: React.FC<{ x0: number; x1: number; y: number; sag: number; n: number; t: number; colors: string[]; string: string; glyph?: boolean; k?: number }> = ({ x0, x1, y, sag, n, t, colors, string, glyph = true, k = 0 }) => {
  const mx = (x0 + x1) / 2;
  const at = (u: number) => ({ x: x0 + (x1 - x0) * u, y: y + 2 * sag * u * (1 - u) });
  return (
    <g>
      <path d={`M${x0} ${y} Q${mx} ${y + sag * 2} ${x1} ${y}`} fill="none" stroke={string} strokeWidth={5} strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => {
        const u = (i + 0.5) / n;
        const p = at(u);
        const swing = Math.sin(t * 0.9 - u * 6 + k) * 7;
        const fill = colors[i % colors.length];
        return (
          <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${swing.toFixed(2)})`}>
            <path d="M-26 0 H26 L0 66 Z" fill={shade(fill, 0.2)} stroke={shade(fill, 0.2)} strokeWidth={10} strokeLinejoin="round" opacity={0.4} transform="translate(0 4)" />
            <path d="M-26 0 H26 L0 66 Z" fill={fill} stroke={fill} strokeWidth={10} strokeLinejoin="round" />
            {glyph ? <path d={GLYPH[LETTERS[i % LETTERS.length]]} transform="translate(0 20) scale(1.15)" fill="none" stroke="#FFFFFF" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.95} /> : null}
          </g>
        );
      })}
    </g>
  );
};

const Classroom: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const w = wood(c);
  const chalk = lite(c.far, 0.7);
  const eyeOpen = blink(t, 9);
  // the chalk star draws itself, holds, then rubs out softly
  const cyc = loop(t, 20) / 20;
  const draw = sstep(cyc / 0.4);
  const fade = 1 - sstep((cyc - 0.8) / 0.18);
  const bc = [c.accent, mix(c.accent, "#FFE08A", 0.7), mix(c.near, "#FFFFFF", 0.3), mix(c.mid, "#9ED3F0", 0.6), mix(c.accent, "#C7B2F0", 0.6)];
  return (
    <>
      <Wall c={c} panel={mix(c.mid, c.far, 0.2)} />
      {time === "night" ? <Pool x={960} y={60} r={700} color={c.light} a={0.1} t={t} /> : null}
      {/* the blackboard, with its tray */}
      <g>
        <Body x={30} y={240} w={400} h={330} r={18} fill={w} />
        <rect x={52} y={262} width={356} height={286} rx={10} fill={c.near} />
        <rect x={52} y={262} width={356} height={286} rx={10} fill="none" stroke={shade(c.near, 0.3)} strokeWidth={4} opacity={0.5} />
        <path d="M120 300 Q200 280 270 306 T380 300" fill="none" stroke={chalk} strokeWidth={4} strokeLinecap="round" opacity={0.35} />
        <circle cx={168} cy={420} r={62} fill="none" stroke={chalk} strokeWidth={6} />
        <Face x={168} y={420} r={62} mood="wink" open={eyeOpen} blush={chalk} />
        {/* a chalk star that draws itself */}
        <path d="M320 380 L336 424 L382 426 L346 454 L358 498 L320 472 L282 498 L294 454 L258 426 L304 424 Z" pathLength={1} fill="none" stroke={chalk} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${draw} 1`} opacity={0.9 * fade} />
        <rect x={40} y={566} width={380} height={18} rx={9} fill={lite(w, 0.15)} />
        <rect x={70} y={552} width={44} height={14} rx={7} fill="#FFFFFF" />
        <rect x={124} y={554} width={36} height={12} rx={6} fill={c.accent} />
        <rect x={340} y={546} width={60} height={20} rx={8} fill={mix(c.accent, "#FFE08A", 0.7)} />
      </g>
      {/* the window, with curtains tied back */}
      <Win {...p} id="cls" x={1480} y={215} w={210} h={290} frame={w} />
      {[1470, 1700].map((x, k) => {
        const sw = Math.sin(t * 0.4 + k * 2) * 4;
        return (
          <path key={k} d={`M${x} 200 q${k ? -18 : 18} 150 ${(k ? -1 : 1) * (22 + sw)} 292 L${x + (k ? -48 : 48)} 492 Q${x + (k ? -56 : 56)} 330 ${x + (k ? -40 : 40)} 200 Z`} fill={c.accent} opacity={0.9} stroke={c.accent} strokeWidth={6} strokeLinejoin="round" />
        );
      })}
      {/* the bookshelf */}
      <g>
        <Body x={1730} y={330} w={190} h={500} r={14} fill={w} />
        {[0, 1, 2].map((r) => {
          const y = 356 + r * 150;
          let x = 1752;
          const books = [] as React.ReactNode[];
          for (let i = 0; i < 6; i++) {
            const bw = 20 + random(`clb${r}${i}`) * 12;
            const bh = 70 + random(`clh${r}${i}`) * 44;
            const lean = r === 1 && i === 5;
            books.push(<rect key={i} x={x} y={y + 112 - bh} width={bw} height={bh} rx={5} fill={PASTELS[(i + r * 2) % 6]} transform={lean ? `rotate(12 ${x + bw} ${y + 112})` : undefined} />);
            x += bw + 3;
          }
          return (
            <g key={r}>
              <rect x={1744} y={y} width={166} height={118} rx={8} fill={shade(w, 0.15)} opacity={0.5} />
              {books}
              <rect x={1738} y={y + 112} width={178} height={12} rx={6} fill={lite(w, 0.25)} />
            </g>
          );
        })}
      </g>
      {/* letter garland across the top wall */}
      <Bunting x0={800} x1={1440} y={205} sag={34} n={7} t={t} colors={bc} string={lite(w, 0.2)} />
    </>
  );
};

/* ---------- bedroom ---------- */
const Star5: React.FC<{ x: number; y: number; r: number; fill: string; rot?: number }> = ({ x, y, r, fill, rot = 0 }) => {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.5 : r;
    d += `${i ? "L" : "M"}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)} `;
  }
  return <path d={`${d}Z`} fill={fill} stroke={fill} strokeWidth={r * 0.28} strokeLinejoin="round" transform={`rotate(${rot.toFixed(1)} ${x} ${y})`} />;
};

const Bedroom: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const w = wood(c);
  const quilt = c.near;
  const dot = lite(quilt, 0.55);
  const breathe = 1 + Math.sin(t * 0.8) * 0.025;
  const lampOn = night ? 1 : time === "sunset" ? 0.35 : 0;
  const glow = night ? c.light : mix(c.light, "#FFD9A0", 0.5);
  return (
    <>
      <Wall c={c} panel={mix(c.mid, c.far, 0.3)} top={650} />
      {night ? <rect x={0} y={0} width={W} height={GROUND} fill={c.skyTop} opacity={0.16} /> : null}
      {/* star wallpaper that twinkles slowly */}
      {Array.from({ length: 30 }, (_, k) => {
        const x = 90 + random(`bwx${k}`) * 1740;
        const y = 150 + random(`bwy${k}`) * 440;
        if (x > 240 && x < 1400 && y > 260) return null;
        return <Star5 key={k} x={x} y={y} r={11 + random(`bwr${k}`) * 9} fill={mix(c.far, "#FFFFFF", 0.35)} rot={random(`bwa${k}`) * 40} />;
      })}
      {/* the round window with the sleepy moon or the smiling sun */}
      <Win {...p} id="bed" x={55} y={175} w={260} h={260} shape="round" frame={mix(c.near, c.mid, 0.4)} />
      {/* a wall shelf with toys under it */}
      <g>
        <Body x={40} y={560} w={300} h={16} r={8} fill={w} />
        <rect x={70} y={576} width={14} height={24} rx={5} fill={w} opacity={0.7} />
        <rect x={296} y={576} width={14} height={24} rx={5} fill={w} opacity={0.7} />
        <Body x={62} y={500} w={58} h={60} r={10} fill={c.accent} />
        <Body x={92} y={452} w={50} h={50} r={10} fill={mix(c.mid, "#9ED3F0", 0.5)} />
        <circle cx={218} cy={528} r={32} fill={mix(c.accent, "#FFFFFF", 0.3)} />
        <path d="M190 520 Q218 540 246 520" fill="none" stroke="#FFFFFF" strokeWidth={6} opacity={0.8} />
        <circle cx={206} cy={514} r={8} fill="#FFFFFF" opacity={0.45} />
        {/* a little duck */}
        <g transform="translate(296 544)">
          <ellipse cx={0} cy={4} rx={26} ry={18} fill="#FFE08A" />
          <circle cx={14} cy={-14} r={15} fill="#FFE08A" />
          <path d="M26 -12 l12 4 l-12 5 Z" fill="#FFB27A" />
          <circle cx={18} cy={-17} r={3} fill={INK} />
        </g>
      </g>
      {/* the bed: footboard, mattress with a scalloped quilt, pillow, teddy */}
      <g>
        <Body x={1440} y={600} w={34} h={180} r={16} fill={w} />
        <Body x={1860} y={430} w={52} h={350} r={22} fill={w} />
        <Body x={1456} y={650} w={420} h={120} r={26} fill={lite(c.mid, 0.4)} />
        <Body x={1778} y={604} w={100} h={56} r={26} fill="#FFFFFF" />
        <path d="M1456 670 H1860 V730 Q1860 760 1830 760 H1486 Q1456 760 1456 730 Z" fill={quilt} />
        {Array.from({ length: 9 }, (_, k) => (
          <circle key={k} cx={1480 + k * 46} cy={758} r={20} fill={quilt} />
        ))}
        {Array.from({ length: 7 }, (_, k) => (
          <circle key={k} cx={1490 + k * 58 + (k % 2) * 8} cy={700 + (k % 2) * 28} r={8} fill={dot} />
        ))}
        <rect x={1456} y={664} width={404} height={12} rx={6} fill="#FFFFFF" opacity={0.4} />
        <rect x={1462} y={770} width={20} height={34} rx={8} fill={w} />
        <rect x={1860} y={770} width={20} height={34} rx={8} fill={w} />
        <g transform={`translate(1600 668) scale(${breathe.toFixed(3)} ${(2 - breathe).toFixed(3)})`}>
          <ellipse cx={0} cy={-26} rx={32} ry={34} fill="#E8C49A" />
          <circle cx={-26} cy={-62} r={12} fill="#E8C49A" />
          <circle cx={26} cy={-62} r={12} fill="#E8C49A" />
          <circle cx={0} cy={-58} r={30} fill="#EBCBA4" />
          <ellipse cx={0} cy={-48} rx={13} ry={10} fill="#F8E4C8" />
          <circle cx={-11} cy={-64} r={3.4} fill={INK} />
          <circle cx={11} cy={-64} r={3.4} fill={INK} />
          <circle cx={0} cy={-52} r={4} fill={INK} />
          <path d="M-7 -44 q7 7 14 0" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
        </g>
      </g>
      {/* the bedside table and the night light */}
      <g>
        <Body x={1792} y={620} w={118} h={160} r={16} fill={w} />
        <rect x={1810} y={650} width={82} height={50} rx={10} fill={shade(w, 0.18)} opacity={0.5} />
        <circle cx={1851} cy={676} r={7} fill={lite(w, 0.4)} />
        {lampOn > 0 ? <Pool x={1851} y={540} r={330} color={glow} a={0.32 * lampOn} t={t} /> : null}
        <ellipse cx={1851} cy={618} rx={34} ry={9} fill={shade(w, 0.2)} />
        <rect x={1845} y={568} width={12} height={50} rx={6} fill={lite(c.accent, 0.1)} />
        <path d="M1812 574 L1830 520 Q1851 508 1872 520 L1890 574 Q1851 584 1812 574 Z" fill={night ? mix(c.accent, c.light, 0.45) : c.accent} stroke={night ? mix(c.accent, c.light, 0.45) : c.accent} strokeWidth={8} strokeLinejoin="round" />
        <path d="M1830 530 Q1851 520 1872 530" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.5} />
        <Face x={1851} y={550} r={22} mood={night ? "sleepy" : "smile"} blush={lite(c.accent, 0.3)} />
      </g>
      {/* a mobile of stars turning slowly over the bed */}
      <g transform="translate(1390 150)">
        <path d="M0 0 V70" stroke={lite(w, 0.3)} strokeWidth={4} />
        <g transform={`rotate(${(Math.sin(t * 0.35) * 5).toFixed(2)} 0 70)`}>
          <path d="M-110 70 H110" stroke={lite(w, 0.2)} strokeWidth={5} strokeLinecap="round" />
          {[-110, 0, 110].map((x, k) => {
            const sw = Math.sin(t * 0.7 + k * 1.6) * 6;
            return (
              <g key={k} transform={`rotate(${sw.toFixed(2)} ${x} 70)`}>
                <path d={`M${x} 70 V${108 + k * 14}`} stroke={lite(w, 0.3)} strokeWidth={3} />
                <Star5 x={x} y={134 + k * 14} r={26} fill={k === 1 ? c.accent : mix(c.mid, "#FFFFFF", k ? 0.1 : 0.4)} rot={Math.sin(t * 0.5 + k) * 14} />
              </g>
            );
          })}
        </g>
      </g>
    </>
  );
};

/* ---------- kitchen ---------- */
const Puff: React.FC<{ x: number; y: number; t: number; k: number; fill: string }> = ({ x, y, t, k, fill }) => {
  // each puff rises, swells and thins out; the next one starts a beat later
  const u = loop(t * 0.28 + k / 4, 1);
  const r = 18 + u * 30;
  return <circle cx={x + Math.sin(u * 5 + k * 2) * 18 * u} cy={y - u * 170} r={r} fill={fill} stroke={fill} strokeWidth={0} opacity={0.9 * (1 - u) * Math.min(1, u * 6)} />;
};

const Kitchen: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const w = wood(c);
  const tile = lite(c.mid, 0.55);
  const counterTop = lite(w, 0.3);
  // the lid hops when a puff leaves: one hop every 4 beats
  const hop = settle(loop(t, 4) / 4 * 1.6) * (loop(t, 4) / 4 < 0.62 ? 1 : 0);
  const lidY = -Math.max(0, hop) * 14;
  const steamFill = mix("#FFFFFF", c.mid, 0.35);
  return (
    <>
      <Wall c={c} rail={false} panel={c.far} top={GROUND} />
      {night ? <rect x={0} y={0} width={W} height={GROUND} fill={c.skyTop} opacity={0.14} /> : null}
      {/* tiles behind the stove and behind the fruit */}
      {[
        [0, 440],
        [1460, 1920],
      ].map(([x0, x1], j) => (
        <g key={j}>
          <rect x={x0} y={330} width={x1 - x0} height={300} fill={tile} />
          {Array.from({ length: Math.ceil((x1 - x0) / 60) + 1 }, (_, i) => (
            <path key={i} d={`M${x0 + i * 60} 330 V630`} stroke="#FFFFFF" strokeWidth={4} opacity={0.6} />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <path key={i} d={`M${x0} ${330 + i * 60} H${x1}`} stroke="#FFFFFF" strokeWidth={4} opacity={0.6} />
          ))}
        </g>
      ))}
      {/* utensils hanging on a rail */}
      <g>
        <rect x={40} y={344} width={340} height={9} rx={4} fill={lite(w, 0.1)} />
        {[0, 1, 2, 3].map((k) => {
          const sw = Math.sin(t * 0.6 + k * 1.3) * 3;
          const x = 80 + k * 80;
          return (
            <g key={k} transform={`rotate(${sw.toFixed(2)} ${x} 350)`}>
              <path d={`M${x} 350 V${410 + k * 8}`} stroke={lite(c.accent, 0.1)} strokeWidth={7} strokeLinecap="round" />
              {k === 0 ? <ellipse cx={x} cy={430} rx={18} ry={22} fill={lite(c.accent, 0.1)} /> : null}
              {k === 1 ? <rect x={x - 15} y={414} width={30} height={34} rx={9} fill={mix(c.mid, "#FFFFFF", 0.1)} /> : null}
              {k === 2 ? <circle cx={x} cy={430} r={20} fill="none" stroke={w} strokeWidth={5} /> : null}
              {k === 3 ? <path d={`M${x - 10} 428 q10 28 20 0 Z`} fill={mix(c.near, c.accent, 0.3)} /> : null}
            </g>
          );
        })}
      </g>
      {/* the counter, stove and the steaming pot */}
      <g>
        <Body x={0} y={620} w={440} h={190} r={10} fill={c.mid} />
        <rect x={0} y={606} width={450} height={24} rx={10} fill={counterTop} />
        <rect x={14} y={640} width={190} height={150} rx={12} fill={lite(c.mid, 0.25)} />
        <rect x={228} y={640} width={190} height={150} rx={12} fill={lite(c.mid, 0.25)} />
        <circle cx={190} cy={716} r={9} fill={w} />
        <circle cx={240} cy={716} r={9} fill={w} />
        {[0, 1, 2].map((k) => (
          <Puff key={k} x={150} y={470} t={t} k={k} fill={steamFill} />
        ))}
        <g transform={`translate(150 604)`}>
          <ellipse cx={0} cy={4} rx={86} ry={8} fill={shade(c.mid, 0.3)} opacity={0.5} />
          <path d="M-72 0 V-84 Q-72 -100 -56 -100 H56 Q72 -100 72 -84 V0 Z" fill={c.accent} />
          <path d="M-62 -90 H-40 V-8 H-62 Z" fill="#FFFFFF" opacity={0.28} />
          <rect x={-100} y={-70} width={30} height={14} rx={7} fill={shade(c.accent, 0.2)} />
          <rect x={70} y={-70} width={30} height={14} rx={7} fill={shade(c.accent, 0.2)} />
          <g transform={`translate(0 ${lidY.toFixed(1)})`}>
            <path d="M-78 -100 Q0 -150 78 -100 Z" fill={lite(c.accent, 0.35)} />
            <circle cx={0} cy={-132} r={11} fill={w} />
          </g>
          <Face x={0} y={-52} r={30} blush="#FFFFFF" />
        </g>
      </g>
      {/* the window with a gingham valance, and the fruit basket on the counter */}
      <Win {...p} id="kit" x={1500} y={190} w={240} h={270} frame={lite(w, 0.15)} />
      <g>
        <path d="M1478 170 H1762 V230 H1478 Z" fill={c.accent} opacity={0.9} />
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={`M${1478 + i * 44} 170 V230`} stroke="#FFFFFF" strokeWidth={14} opacity={0.5} />
        ))}
        <path d="M1478 230 q20 22 40 0 q20 22 40 0 q20 22 40 0 q20 22 40 0 q20 22 40 0 q20 22 40 0 q20 22 40 0 Z" fill={c.accent} opacity={0.9} />
      </g>
      <g>
        <Body x={1460} y={620} w={460} h={190} r={10} fill={c.mid} />
        <rect x={1450} y={606} width={480} height={24} rx={10} fill={counterTop} />
        <rect x={1480} y={640} width={190} height={150} rx={12} fill={lite(c.mid, 0.25)} />
        <rect x={1700} y={640} width={190} height={150} rx={12} fill={lite(c.mid, 0.25)} />
        <circle cx={1650} cy={716} r={9} fill={w} />
        <circle cx={1720} cy={716} r={9} fill={w} />
        <g transform={`translate(1640 ${606 + Math.sin(t * 0.8) * 0})`}>
          {[
            [-40, -44, 30, c.accent],
            [6, -50, 30, "#FFC48E"],
            [44, -40, 28, "#BDE3A0"],
          ].map(([x, y, r, f], k) => {
            const bob = settle(loop(t - k * 2.5, 12) / 12 * 2.2) * (loop(t - k * 2.5, 12) < 5.4 ? 1 : 0);
            return (
              <g key={k} transform={`translate(0 ${(-bob * 7).toFixed(1)})`}>
                <circle cx={x as number} cy={y as number} r={r as number} fill={f as string} />
                <ellipse cx={(x as number) - (r as number) * 0.35} cy={(y as number) - (r as number) * 0.35} rx={(r as number) * 0.22} ry={(r as number) * 0.14} fill="#FFFFFF" opacity={0.5} />
                {k === 0 ? <path d={`M${x} ${(y as number) - (r as number)} q4 -14 14 -16`} fill="none" stroke="#7BAF6A" strokeWidth={5} strokeLinecap="round" /> : null}
              </g>
            );
          })}
          <path d="M-72 -36 H72 L58 0 Q0 8 -58 0 Z" fill={lite(w, 0.15)} stroke={lite(w, 0.15)} strokeWidth={10} strokeLinejoin="round" />
          <path d="M-62 -24 H62" stroke={w} strokeWidth={5} opacity={0.5} />
          <path d="M-52 -34 L-44 -2 M-26 -34 L-22 2 M0 -34 V4 M26 -34 L22 2 M52 -34 L44 -2" stroke={w} strokeWidth={4} opacity={0.4} />
        </g>
        {/* jars on the shelf at the right edge */}
        <Body x={1760} y={330} w={160} h={14} r={6} fill={w} />
        {[0, 1, 2].map((k) => (
          <g key={k}>
            <rect x={1772 + k * 46} y={284} width={36} height={46} rx={9} fill={lite([c.accent, "#FFE08A", c.mid][k], 0.45)} stroke="#FFFFFF" strokeWidth={4} opacity={0.95} />
            <rect x={1770 + k * 46} y={276} width={40} height={12} rx={6} fill={w} />
          </g>
        ))}
      </g>
      {/* a hanging lamp, lit at night */}
      <g>
        <path d="M600 0 V170" stroke={lite(w, 0.1)} strokeWidth={5} />
        {night ? <Pool x={600} y={250} r={300} color={c.light} a={0.3} t={t} /> : null}
        <path d="M550 238 Q600 150 650 238 Z" fill={night ? mix(c.accent, c.light, 0.45) : c.accent} stroke={night ? mix(c.accent, c.light, 0.45) : c.accent} strokeWidth={8} strokeLinejoin="round" />
        <path d="M572 218 Q600 170 628 218" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.5} />
      </g>
    </>
  );
};

/* ---------- bakery ---------- */
const Loaf: React.FC<{ x: number; y: number; kind: number; fill: string; t: number; k: number }> = ({ x, y, kind, fill, t, k }) => {
  const dark = mix(fill, "#C98A5A", 0.3);
  const rise = Math.sin(t * 0.6 + k * 2) * 0.02;
  return (
    <g transform={`translate(${x} ${y}) scale(${1 + rise} ${1 - rise})`}>
      {kind === 0 ? (
        <g transform="rotate(-18)">
          <rect x={-62} y={-16} width={124} height={32} rx={16} fill={fill} />
          <path d="M-36 -12 l12 24 M-8 -14 l12 28 M20 -12 l12 24" stroke={dark} strokeWidth={5} strokeLinecap="round" opacity={0.7} />
          <rect x={-52} y={-13} width={80} height={6} rx={3} fill="#FFFFFF" opacity={0.35} />
        </g>
      ) : kind === 1 ? (
        <g>
          <ellipse cx={0} cy={0} rx={44} ry={32} fill={fill} />
          <path d="M-18 -18 q18 -8 36 0 M-22 -4 q22 -8 44 0" stroke={dark} strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.7} />
          <ellipse cx={-16} cy={-18} rx={14} ry={6} fill="#FFFFFF" opacity={0.35} />
        </g>
      ) : (
        <g>
          <path d="M-52 10 Q-52 -34 0 -34 Q52 -34 52 10 Q40 -8 24 4 Q0 -14 -24 4 Q-40 -8 -52 10 Z" fill={fill} stroke={fill} strokeWidth={14} strokeLinejoin="round" />
          <path d="M-22 -20 l8 22 M0 -24 v26 M22 -20 l-8 22" stroke={dark} strokeWidth={4} strokeLinecap="round" opacity={0.6} />
        </g>
      )}
    </g>
  );
};

const Cake: React.FC<{ x: number; y: number; s: number; t: number; c: Look; tiers?: number; flame?: boolean; k?: number }> = ({ x, y, s, t, c, tiers = 2, flame = false, k = 0 }) => {
  const cream = "#FFF8F0";
  const sponge = [c.accent, mix(c.accent, "#FFE08A", 0.5), mix(c.mid, "#C7B2F0", 0.4)];
  // the cherry squashes and springs back once every 6 beats
  const q = loop(t + k * 2, 6) / 6;
  const sq = q < 0.5 ? settle(q * 2) * 0.12 : 0;
  const fl = Math.sin(t * 3.1 + k) * 2.5;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={6} rx={92} ry={14} fill={shade(c.mid, 0.3)} opacity={0.35} />
      {Array.from({ length: tiers }, (_, i) => {
        const w = 160 - i * 46;
        const yy = -i * 70;
        return (
          <g key={i}>
            <rect x={-w / 2} y={yy - 62} width={w} height={62} rx={14} fill={sponge[i % 3]} />
            <path d={`M${-w / 2} ${yy - 62} h${w} v14 q${-w / 12} 14 ${-w / 6} 0 q${-w / 12} 18 ${-w / 6} 0 q${-w / 12} 14 ${-w / 6} 0 q${-w / 12} 18 ${-w / 6} 0 q${-w / 12} 14 ${-w / 6} 0 q${-w / 12} 14 ${-w / 6} 0 Z`} fill={cream} />
            <rect x={-w / 2 + 8} y={yy - 56} width={w - 16} height={6} rx={3} fill="#FFFFFF" opacity={0.6} />
          </g>
        );
      })}
      <g transform={`translate(0 ${-(tiers - 1) * 70 - 62}) scale(${1 + sq} ${1 - sq * 1.4})`}>
        <circle cx={0} cy={-14} r={15} fill="#F2788E" />
        <circle cx={-5} cy={-19} r={4} fill="#FFFFFF" opacity={0.55} />
        <path d="M0 -28 q4 -14 14 -16" stroke="#7BAF6A" strokeWidth={4} fill="none" strokeLinecap="round" />
      </g>
      {flame ? (
        <g transform={`translate(${tiers > 1 ? 34 : -34} ${-(tiers - 1) * 70 - 62})`}>
          <rect x={-4} y={-40} width={8} height={36} rx={4} fill="#FFFFFF" stroke={c.accent} strokeWidth={2} />
          <ellipse cx={fl * 0.4} cy={-52} rx={7} ry={12} fill="#FFD36E" />
          <ellipse cx={fl * 0.4} cy={-50} rx={3.5} ry={7} fill="#FFF3C0" />
        </g>
      ) : null}
    </g>
  );
};

const Bakery: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const w = wood(c);
  const stripe = lite(c.accent, 0.3);
  const cream = "#FFF6EA";
  const glass = mix(c.skyBot, "#FFFFFF", 0.55);
  const lit = night ? c.light : mix(c.light, "#FFD9A0", 0.4);
  // the awning: stripes with a scalloped edge, its fringe rippling gently
  const n = 16;
  const sw = W / n;
  return (
    <>
      <Wall c={c} panel={c.mid} top={700} />
      {night ? <rect x={0} y={0} width={W} height={GROUND} fill={c.skyTop} opacity={0.14} /> : null}
      {/* the shop window on the right, lit at night */}
      <Win {...p} id="bak" x={1500} y={300} w={290} h={270} frame={mix(w, c.accent, 0.35)} />
      {/* shelf of bread on the left wall */}
      <g>
        <Body x={40} y={450} w={300} h={18} r={9} fill={w} />
        <Loaf x={96} y={424} kind={0} fill={c.near} t={t} k={0} />
        <Loaf x={190} y={424} kind={1} fill={lite(c.near, 0.1)} t={t} k={1} />
        <Loaf x={286} y={428} kind={2} fill={lite(c.near, 0.25)} t={t} k={2} />
        <Body x={40} y={330} w={300} h={18} r={9} fill={w} />
        <Loaf x={90} y={306} kind={2} fill={lite(c.near, 0.2)} t={t} k={4} />
        <Loaf x={190} y={304} kind={0} fill={c.near} t={t} k={5} />
        <Loaf x={290} y={308} kind={1} fill={lite(c.near, 0.15)} t={t} k={6} />
        {[0, 1, 2].map((k) => {
          const u = loop(t * 0.26 + k / 3, 1);
          return <circle key={k} cx={150 + k * 110 + Math.sin(u * 5 + k) * 10} cy={290 - u * 60} r={10 + u * 14} fill="#FFFFFF" opacity={0.7 * (1 - u) * Math.min(1, u * 6)} />;
        })}
      </g>
      {/* the glass counter with cakes */}
      <g>
        <Body x={10} y={600} w={470} h={210} r={16} fill={c.mid} />
        <rect x={26} y={496} width={438} height={108} rx={16} fill={glass} opacity={0.8} stroke="#FFFFFF" strokeWidth={5} />
        <path d="M44 512 L90 512 L60 590 L44 590 Z" fill="#FFFFFF" opacity={0.5} />
        <Cake x={130} y={586} s={0.55} t={t} c={c} tiers={2} flame={false} k={1} />
        <Cake x={300} y={586} s={0.5} t={t} c={c} tiers={1} k={2} />
        {/* a row of cupcakes */}
        {[0, 1].map((k) => (
          <g key={k} transform={`translate(${392 + k * 46} 584)`}>
            <path d="M-17 -22 L-13 0 H13 L17 -22 Z" fill={lite(c.near, 0.15)} />
            <circle cx={0} cy={-30} r={19} fill={cream} />
            <circle cx={0} cy={-52} r={7} fill="#F2788E" />
          </g>
        ))}
        <rect x={10} y={604} width={470} height={20} rx={10} fill={lite(w, 0.3)} />
        <rect x={30} y={650} width={430} height={130} rx={12} fill={lite(c.mid, 0.3)} />
        <path d="M60 690 H120 M60 720 H100" stroke={c.accent} strokeWidth={8} strokeLinecap="round" opacity={0.6} />
      </g>
      {/* the big cake on a stand at the right, with a flickering candle */}
      <g>
        {night ? <Pool x={1800} y={560} r={260} color={lit} a={0.22} t={t} k={2} /> : null}
        <rect x={1796} y={716} width={16} height={74} rx={8} fill={lite(w, 0.2)} />
        <ellipse cx={1804} cy={792} rx={70} ry={12} fill={shade(w, 0.2)} opacity={0.5} />
        <ellipse cx={1804} cy={714} rx={100} ry={16} fill={lite(c.mid, 0.45)} />
        <rect x={1704} y={702} width={200} height={14} rx={7} fill={lite(c.mid, 0.45)} />
        <Cake x={1804} y={704} s={0.95} t={t} c={c} tiers={3} flame k={0} />
      </g>
      {/* the striped awning over everything */}
      <g>
        <rect x={0} y={250} width={W} height={30} fill={shade(c.far, 0.3)} opacity={0.35} />
        {Array.from({ length: n }, (_, i) => {
          const r = Math.sin(t * 0.5 + i * 0.7) * 3;
          return (
            <g key={i}>
              <path d={`M${i * sw} 172 H${(i + 1) * sw} L${(i + 1) * sw + (i % 2 ? 4 : -4)} 250 H${i * sw - (i % 2 ? 4 : -4)} Z`} fill={i % 2 ? cream : stripe} />
              <path d={`M${i * sw - 4} 246 q${sw / 2 + 4} ${46 + r} ${sw + 8} 0 Z`} fill={i % 2 ? cream : stripe} />
              <path d={`M${i * sw + 10} 184 H${i * sw + 30}`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.35} />
            </g>
          );
        })}
        <rect x={0} y={164} width={W} height={14} fill={shade(stripe, 0.1)} />
      </g>
    </>
  );
};

/* ---------- toyRoom ---------- */
const Teddy: React.FC<{ x: number; y: number; s: number; t: number; fur: string; k?: number }> = ({ x, y, s, t, fur, k = 0 }) => {
  const tilt = Math.sin(t * 0.5 + k) * 5;
  const muzzle = lite(fur, 0.55);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={4} rx={52} ry={9} fill={shade(fur, 0.4)} opacity={0.3} />
      <ellipse cx={0} cy={-34} rx={42} ry={38} fill={fur} />
      <ellipse cx={0} cy={-26} rx={24} ry={24} fill={muzzle} />
      <circle cx={-38} cy={-4} r={15} fill={fur} />
      <circle cx={38} cy={-4} r={15} fill={fur} />
      <g transform={`rotate(${tilt.toFixed(2)} 0 -70)`}>
        <circle cx={-30} cy={-112} r={14} fill={fur} />
        <circle cx={30} cy={-112} r={14} fill={fur} />
        <circle cx={-30} cy={-112} r={7} fill={muzzle} />
        <circle cx={30} cy={-112} r={7} fill={muzzle} />
        <circle cx={0} cy={-86} r={38} fill={fur} />
        <ellipse cx={0} cy={-74} rx={18} ry={14} fill={muzzle} />
        <circle cx={-14} cy={-94} r={4.5} fill={INK} />
        <circle cx={14} cy={-94} r={4.5} fill={INK} />
        <ellipse cx={0} cy={-80} rx={6} ry={4.5} fill={INK} />
        <path d="M-8 -70 q8 8 16 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        <circle cx={-26} cy={-76} r={6} fill="#FF9FAE" opacity={0.5} />
        <circle cx={26} cy={-76} r={6} fill="#FF9FAE" opacity={0.5} />
      </g>
    </g>
  );
};

const Toy: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const w = wood(c);
  const fur = mix("#E8C49A", c.near, 0.2);
  const blocks = [c.near, c.accent, mix(c.mid, "#9ED3F0", 0.5), mix(c.far, "#FFE08A", 0.6), c.accent];
  // the horse rocks with a little overshoot; the top block of the tower hops once every 8 beats
  const rock = Math.sin(t * 0.8) * 9 + Math.sin(t * 1.6) * 1.5;
  const q = loop(t, 8) / 8;
  const hop = q < 0.4 ? settle(q / 0.4) : 0;
  const up = q < 0.4 ? Math.abs(Math.sin((q / 0.4) * Math.PI)) * 40 * (1 - q / 0.4) : 0;
  return (
    <>
      <Wall c={c} panel={c.mid} top={690} />
      {night ? <rect x={0} y={0} width={W} height={GROUND} fill={c.skyTop} opacity={0.14} /> : null}
      {/* polka-dot wallpaper */}
      {Array.from({ length: 34 }, (_, k) => {
        const x = 60 + (k % 17) * 112 + (Math.floor(k / 17) % 2) * 56;
        const y = 170 + Math.floor(k / 17) * 190 + (k % 2) * 40;
        return x > 500 && x < 1450 && y > 300 ? null : <circle key={k} cx={x} cy={y} r={14} fill={lite(c.far, 0.55)} />;
      })}
      {/* block tower, left */}
      <g transform={`rotate(${(Math.sin(t * 0.4) * 0.8).toFixed(2)} 100 ${GROUND})`}>
        {blocks.map((f, i) => {
          const y = GROUND - 80 - i * 76;
          const top = i === blocks.length - 1;
          const dy = top ? -up : 0;
          const sq = top ? hop * 0.08 : 0;
          return (
            <g key={i} transform={`translate(${((i % 2) * 8 - 4) + (top ? 0 : 0)} ${dy.toFixed(1)}) translate(100 ${y + 40}) scale(${1 + sq} ${1 - sq}) translate(-100 ${-(y + 40)})`}>
              <Body x={50} y={y} w={100} h={74} r={12} fill={f} />
              <circle cx={100} cy={y + 37} r={18} fill="none" stroke="#FFFFFF" strokeWidth={6} opacity={0.8} />
            </g>
          );
        })}
      </g>
      {/* rocking horse */}
      <g transform={`translate(330 ${GROUND}) rotate(${rock.toFixed(2)} 0 -4)`}>
        <path d="M-130 -14 Q0 28 130 -14" fill="none" stroke={w} strokeWidth={18} strokeLinecap="round" />
        <path d="M-100 -26 L-70 -90 M100 -26 L70 -90 M-40 -10 L-30 -90 M40 -10 L30 -90" stroke={lite(w, 0.15)} strokeWidth={16} strokeLinecap="round" />
        <Body x={-100} y={-170} w={200} h={90} r={44} fill={c.accent} />
        <path d="M-96 -140 q40 -20 80 0" fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.5} />
        <rect x={-30} y={-186} width={60} height={22} rx={11} fill={mix(c.mid, "#9ED3F0", 0.4)} />
        <path d="M70 -160 L92 -240 Q122 -262 150 -240 L158 -198 Q130 -180 104 -190 L96 -150 Z" fill={c.accent} stroke={c.accent} strokeWidth={14} strokeLinejoin="round" />
        <path d="M78 -176 Q60 -250 96 -252 Q104 -214 92 -178 Z" fill={mix(c.far, "#FFE08A", 0.8)} />
        <circle cx={132} cy={-226} r={5.5} fill={INK} />
        <path d="M122 -204 q10 8 22 0" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={142} cy={-214} r={7} fill="#FF9FAE" opacity={0.5} />
        <path d="M96 -250 q10 -20 30 -14 q-8 14 -22 16 Z" fill={lite(c.accent, 0.3)} />
        <path d="M-100 -140 q-28 4 -30 40 q14 -20 34 -22 Z" fill={mix(c.far, "#FFE08A", 0.8)} />
      </g>
      {/* the toy shelf with a teddy, a ball and a train */}
      <g>
        <Body x={1560} y={410} w={360} h={400} r={14} fill={w} />
        {[0, 1, 2].map((r) => (
          <rect key={r} x={1578} y={430 + r * 124} width={324} height={106} rx={10} fill={shade(lite(c.far, 0.3), 0.1)} />
        ))}
        <Teddy x={1660} y={532} s={0.62} t={t} fur={fur} />
        <circle cx={1800} cy={498} r={32} fill={c.accent} />
        <path d="M1772 490 Q1800 512 1828 490" fill="none" stroke="#FFFFFF" strokeWidth={7} opacity={0.8} />
        <g transform="translate(1630 656)">
          <Body x={0} y={-28} w={70} h={44} r={10} fill={c.near} />
          <Body x={74} y={-20} w={54} h={36} r={10} fill={mix(c.mid, "#9ED3F0", 0.4)} />
          <Body x={132} y={-34} w={50} h={50} r={10} fill={c.accent} />
          {[14, 50, 96, 150].map((x) => (
            <circle key={x} cx={x} cy={20} r={10} fill={INK} opacity={0.5} />
          ))}
        </g>
        <g transform="translate(1790 780)">
          <Body x={-40} y={-70} w={90} h={70} r={12} fill={mix(c.far, "#FFE08A", 0.6)} />
          <Body x={-18} y={-120} w={56} h={52} r={12} fill={c.near} />
        </g>
      </g>
      <Win {...p} id="toy" x={1590} y={130} w={230} h={230} shape="arch" frame={w} />
    </>
  );
};

/* ---------- library ---------- */
const Shelf: React.FC<{ x: number; w: number; top: number; rows: number; rowH: number; c: Look; t: number; seed: string; frame: string }> = ({ x, w, top, rows, rowH, c, t, seed, frame }) => {
  const spines = [...PASTELS, c.accent, c.near, c.mid].map((f) => mix(f, c.far, 0.12));
  return (
    <g>
      <Body x={x} y={top} w={w} h={rows * rowH + 30} r={12} fill={frame} />
      {Array.from({ length: rows }, (_, r) => {
        const y = top + 20 + r * rowH;
        let bx = x + 16;
        const books: React.ReactNode[] = [];
        let i = 0;
        while (bx < x + w - 36) {
          const bw = 18 + random(`${seed}w${r}${i}`) * 16;
          const bh = rowH * (0.56 + random(`${seed}h${r}${i}`) * 0.32);
          const f = spines[Math.floor(random(`${seed}c${r}${i}`) * spines.length)];
          // one book per shelf slides out a little and back, at a different moment each
          const slide = r === 1 && i === 4 ? Math.max(0, Math.sin(t * 0.3 + r)) * 10 : 0;
          books.push(
            <g key={i} transform={`translate(0 ${slide})`}>
              <rect x={bx} y={y + rowH - 14 - bh} width={bw} height={bh} rx={5} fill={f} />
              <rect x={bx + 3} y={y + rowH - 14 - bh + 12} width={bw - 6} height={5} rx={2.5} fill="#FFFFFF" opacity={0.5} />
              <rect x={bx + 3} y={y + rowH - 14 - 20} width={bw - 6} height={4} rx={2} fill="#FFFFFF" opacity={0.35} />
            </g>,
          );
          bx += bw + 3;
          i++;
        }
        return (
          <g key={r}>
            <rect x={x + 8} y={y} width={w - 16} height={rowH} rx={6} fill={shade(frame, 0.25)} opacity={0.4} />
            {books}
            <rect x={x + 6} y={y + rowH - 14} width={w - 12} height={14} rx={7} fill={lite(frame, 0.2)} />
          </g>
        );
      })}
    </g>
  );
};

const Owl: React.FC<{ x: number; y: number; t: number; fur: string; c: Look }> = ({ x, y, t, fur, c }) => {
  const open = blink(t, 11, 2);
  const tilt = Math.sin(t * 0.35) * 10;
  const eye = lite(c.far, 0.6);
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={2} rx={46} ry={8} fill={shade(fur, 0.4)} opacity={0.3} />
      <ellipse cx={0} cy={-46} rx={40} ry={48} fill={fur} />
      <ellipse cx={0} cy={-34} rx={24} ry={30} fill={lite(fur, 0.5)} />
      <g transform={`rotate(${tilt.toFixed(2)} 0 -86)`}>
        <path d="M-40 -108 L-34 -140 L-12 -122 Z M40 -108 L34 -140 L12 -122 Z" fill={fur} stroke={fur} strokeWidth={8} strokeLinejoin="round" />
        <ellipse cx={0} cy={-96} rx={42} ry={34} fill={fur} />
        <circle cx={-17} cy={-98} r={16} fill={eye} />
        <circle cx={17} cy={-98} r={16} fill={eye} />
        <ellipse cx={-17} cy={-98} rx={6} ry={6 * Math.max(0.1, open)} fill={INK} />
        <ellipse cx={17} cy={-98} rx={6} ry={6 * Math.max(0.1, open)} fill={INK} />
        <path d="M-6 -86 L0 -74 L6 -86 Z" fill="#FFB27A" stroke="#FFB27A" strokeWidth={4} strokeLinejoin="round" />
      </g>
      <path d="M-36 -58 q-12 20 -2 42 M36 -58 q12 20 2 42" stroke={shade(fur, 0.2)} strokeWidth={8} fill="none" strokeLinecap="round" />
    </g>
  );
};

const Library: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const w = wood(c);
  const lampOn = night ? 1 : time === "sunset" ? 0.4 : 0;
  const glow = night ? c.light : mix(c.light, "#FFD9A0", 0.5);
  const sway = Math.sin(t * 0.3) * 0.5;
  return (
    <>
      <Wall c={c} rail={false} panel={c.far} top={GROUND} />
      {night ? <rect x={0} y={0} width={W} height={GROUND} fill={c.skyTop} opacity={0.14} /> : null}
      {/* tall shelves of many-coloured books on both sides */}
      <Shelf x={10} w={380} top={130} rows={4} rowH={150} c={c} t={t} seed="lbl" frame={w} />
      <Shelf x={1560} w={350} top={250} rows={3} rowH={150} c={c} t={t} seed="lbr" frame={w} />
      {/* the arched window between the shelf and the middle */}
      <Win {...p} id="lib" x={1310} y={170} w={200} h={260} shape="arch" frame={w} />
      {/* the owl on top of the right shelf */}
      <Owl x={1700} y={254} t={t} fur={mix(c.near, c.mid, 0.3)} c={c} />
      {/* a desk lamp on the right shelf's lowest ledge, with a little stack of books */}
      <g>
        {lampOn > 0 ? <Pool x={1750} y={600} r={300} color={glow} a={0.3 * lampOn} t={t} /> : null}
      </g>
      {/* the wooden ladder, leaning on the left shelf, swaying a hair */}
      <g transform={`rotate(${sway.toFixed(2)} 470 ${GROUND})`}>
        <path d={`M400 ${GROUND} L452 190 M492 ${GROUND} L524 190`} stroke={w} strokeWidth={14} strokeLinecap="round" />
        {Array.from({ length: 8 }, (_, i) => {
          const y = GROUND - 70 - i * 76;
          const u = (GROUND - y) / (GROUND - 190);
          return <path key={i} d={`M${400 + 52 * u + 4} ${y} H${492 + 32 * u - 4}`} stroke={lite(w, 0.25)} strokeWidth={11} strokeLinecap="round" />;
        })}
      </g>
      {/* a reading table with a lamp at the very right, in front of the shelf */}
      <g>
        <Body x={1740} y={700} w={180} h={100} r={14} fill={lite(w, 0.1)} />
        <rect x={1760} y={796} width={16} height={30} rx={6} fill={w} />
        <rect x={1884} y={796} width={16} height={30} rx={6} fill={w} />
        <rect x={1770} y={690} width={70} height={14} rx={6} fill={c.accent} />
        <rect x={1776} y={676} width={60} height={14} rx={6} fill={mix(c.mid, "#9ED3F0", 0.5)} />
        <rect x={1840} y={560} width={10} height={130} rx={5} fill={lite(c.accent, 0.1)} />
        <path d="M1812 580 L1830 534 Q1860 520 1890 534 L1908 580 Q1860 592 1812 580 Z" fill={night ? mix(c.accent, c.light, 0.5) : c.accent} stroke={night ? mix(c.accent, c.light, 0.5) : c.accent} strokeWidth={8} strokeLinejoin="round" />
        <path d="M1834 544 Q1860 534 1886 544" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.5} />
      </g>
      {/* dust motes in the window light */}
      {Array.from({ length: 8 }, (_, k) => (
        <circle key={k} cx={1180 + random(`dmx${k}`) * 300 + Math.sin(t * 0.3 + k) * 14} cy={200 + loop(random(`dmy${k}`) * 400 + t * 6, 400)} r={3 + random(`dmr${k}`) * 2.5} fill={c.light} opacity={0.5 * twinkle(t, k, 0.5)} />
      ))}
    </>
  );
};

/* ---------- rainy ---------- */
const Umbrella: React.FC<{ x: number; y: number; r: number; fill: string; alt: string; tilt: number; c: Look }> = ({ x, y, r, fill, alt, tilt, c }) => {
  const n = 6;
  const pts = Array.from({ length: n + 1 }, (_, i) => x - r + (i * 2 * r) / n);
  return (
    <g transform={`rotate(${tilt.toFixed(2)} ${x} ${GROUND})`}>
      <path d={`M${x} ${y} V${GROUND}`} stroke={lite(INK, 0.3)} strokeWidth={9} strokeLinecap="round" />
      <path d={`M${x} ${GROUND} q0 14 -22 14`} stroke={lite(INK, 0.3)} strokeWidth={0} />
      <path d={`M${x - r} ${y} Q${x - r} ${y - r * 0.95} ${x} ${y - r * 0.95} Q${x + r} ${y - r * 0.95} ${x + r} ${y} Z`} fill={fill} />
      {Array.from({ length: n }, (_, i) =>
        i % 2 ? (
          <path key={i} d={`M${pts[i]} ${y} Q${x + (pts[i] - x) * 0.9} ${y - r * 0.9} ${x} ${y - r * 0.95} Q${x + (pts[i + 1] - x) * 0.9} ${y - r * 0.9} ${pts[i + 1]} ${y} Z`} fill={alt} />
        ) : null,
      )}
      {pts.slice(0, n).map((px, i) => (
        <path key={i} d={`M${px} ${y} q${r / n} ${r * 0.22} ${(2 * r) / n} 0 Z`} fill={i % 2 ? alt : fill} />
      ))}
      <path d={`M${x - r * 0.7} ${y - r * 0.4} Q${x - r * 0.5} ${y - r * 0.75} ${x - r * 0.15} ${y - r * 0.82}`} fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.45} />
      <circle cx={x} cy={y - r * 0.97} r={7} fill={shade(fill, 0.25)} />
      <path d={`M${x} ${GROUND} q0 -0 0 0`} stroke={c.near} strokeWidth={0} />
    </g>
  );
};

const Rainy: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const cloudA = night ? mix(c.skyTop, "#9CA6CC", 0.45) : time === "sunset" ? mix("#C7B8CF", "#F0CFC6", 0.3) : mix("#C5CFDA", "#FFFFFF", 0.1);
  const cloudB = night ? mix(c.skyTop, "#B0B8D8", 0.5) : time === "sunset" ? mix("#D9C6D2", "#FFE0D0", 0.4) : mix("#DCE3EB", "#FFFFFF", 0.2);
  const rainC = night ? mix(c.skyBot, "#FFFFFF", 0.5) : mix(c.skyTop, "#7E92B8", 0.55);
  const water = mix(c.skyBot, "#FFFFFF", night ? 0.1 : 0.35);
  const frog = mix(c.near, "#8FD08C", 0.5);
  // the frog hops once every 14 beats, landing in the right puddle with a ripple
  const q = loop(t, 14) / 14;
  const air = q < 0.12 ? Math.sin((q / 0.12) * Math.PI) * 36 : 0;
  const sq = q > 0.12 && q < 0.26 ? settle((q - 0.12) / 0.14) * 0.14 : 0;
  const ripple = (px: number, k: number, every = 7) => {
    const u = loop(t + k * 2.3, every) / every;
    return <ellipse key={k} cx={px} cy={GROUND - 12} rx={20 + u * 70} ry={4 + u * 10} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.7 * (1 - u)} />;
  };
  const bob = Math.sin(t * 0.7) * 3;
  return (
    <>
      {/* a rainbow peeking out behind the right hills, breathing in and out */}
      {!night
        ? ["#F6A6A8", "#FFD08A", "#FFF2A6", "#BFE6A8", "#A6D6F2", "#C7B2F0"].map((f, i) => (
            <path key={i} d={`M${1500 - i * 16} 760 A${300 - i * 16} ${300 - i * 16} 0 0 1 ${2100 + i * 16 - 0} 760`} transform="translate(-100 0)" fill="none" stroke={f} strokeWidth={16} opacity={(0.28 + 0.14 * Math.sin(t * 0.22)) * (time === "sunset" ? 0.8 : 1)} />
          ))
        : null}
      {/* soft grey clouds, in two slow layers */}
      {[0, 1, 2, 3].map((k) => (
        <Cloud key={`a${k}`} x={drift(k * 700 + 100, t, 1.2, 2800)} y={130 + (k % 2) * 40} s={2.3} fill={cloudA} opacity={0.95} />
      ))}
      {[0, 1, 2, 3, 4].map((k) => (
        <Cloud key={`b${k}`} x={drift(k * 560 + 300, t, 2, 2800)} y={260 + (k % 3) * 30} s={1.5 + (k % 2) * 0.4} fill={cloudB} opacity={night ? 0.55 : 0.9} />
      ))}
      <path d={hills(660, 110, 300, 0.9 + t * 0.002)} fill={c.far} />
      {/* a few small houses far away, windows warm at dusk */}
      {[
        [150, 690, 1],
        [330, 700, 0.8],
        [1580, 696, 0.9],
        [1790, 690, 1.1],
      ].map(([x, y, s], k) => (
        <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
          <rect x={-40} y={-30} width={80} height={50} rx={6} fill={mix(c.far, c.mid, 0.5)} />
          <path d="M-52 -26 L0 -70 L52 -26 Z" fill={mix(c.mid, c.accent, 0.35)} stroke={mix(c.mid, c.accent, 0.35)} strokeWidth={8} strokeLinejoin="round" />
          <rect x={-12} y={-18} width={24} height={26} rx={5} fill={night ? c.light : time === "sunset" ? mix(c.light, "#FFD9A0", 0.5) : lite(c.far, 0.6)} />
        </g>
      ))}
      <path d={hills(750, 70, 240, 2.4)} fill={c.mid} />
      {/* puddles with ripples; a paper boat floats in the left one */}
      {[
        [560, 170],
        [1420, 210],
      ].map(([x, rx], k) => (
        <g key={k}>
          <ellipse cx={x} cy={GROUND - 12} rx={rx} ry={14} fill={water} />
          <ellipse cx={x - rx * 0.3} cy={GROUND - 16} rx={rx * 0.3} ry={3} fill="#FFFFFF" opacity={0.6} />
          {ripple(x - rx * 0.2, k * 2)}
          {ripple(x + rx * 0.3, k * 2 + 1, 9)}
        </g>
      ))}
      <g transform={`translate(520 ${GROUND - 20 + bob}) rotate(${(Math.sin(t * 0.7) * 3).toFixed(1)})`}>
        <path d="M-34 0 L34 0 L22 14 L-22 14 Z" fill={c.accent} />
        <path d="M0 -40 L24 -2 L-24 -2 Z" fill="#FFFFFF" />
        <path d="M0 -40 L0 -2" stroke={shade(c.accent, 0.2)} strokeWidth={2} />
      </g>
      {/* the big umbrella on the left and a little frog under a small one on the right */}
      <Umbrella x={190} y={560} r={150} fill={c.accent} alt={lite(c.accent, 0.55)} tilt={Math.sin(t * 0.25) * 1.2} c={c} />
      <g transform={`translate(1760 ${GROUND - air})`}>
        <Umbrella x={0} y={-150} r={80} fill={mix(c.mid, "#9ED3F0", 0.55)} alt={lite(c.mid, 0.55)} tilt={0} c={c} />
        <g transform={`scale(${1 + sq} ${1 - sq})`}>
          <ellipse cx={0} cy={-26} rx={36} ry={28} fill={frog} />
          <circle cx={-18} cy={-54} r={13} fill={frog} />
          <circle cx={18} cy={-54} r={13} fill={frog} />
          <circle cx={-18} cy={-55} r={5.5} fill="#FFFFFF" />
          <circle cx={18} cy={-55} r={5.5} fill="#FFFFFF" />
          <ellipse cx={-18} cy={-55} rx={3} ry={3 * Math.max(0.15, blink(t, 7, 1))} fill={INK} />
          <ellipse cx={18} cy={-55} rx={3} ry={3 * Math.max(0.15, blink(t, 7, 1))} fill={INK} />
          <path d="M-14 -34 q14 12 28 0" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
          <ellipse cx={-28} cy={-2} rx={14} ry={6} fill={frog} />
          <ellipse cx={28} cy={-2} rx={14} ry={6} fill={frog} />
        </g>
      </g>
      {/* gentle rain, slanting a little */}
      {Array.from({ length: 70 }, (_, k) => {
        const span = GROUND + 80;
        const y = loop(random(`ry${k}`) * span + t * (95 + random(`rs${k}`) * 50), span) - 40;
        const x = random(`rx${k}`) * (W + 100) - y * 0.08;
        return <path key={k} d={`M${x.toFixed(1)} ${y.toFixed(1)} l-6 24`} stroke={rainC} strokeWidth={3} strokeLinecap="round" opacity={0.5} />;
      })}
    </>
  );
};

/* ---------- lanternFest ---------- */
const Lantern: React.FC<{ x: number; y: number; r: number; fill: string; on: number; t: number; k: number; cord?: number }> = ({ x, y, r, fill, on, t, k, cord = 30 }) => {
  const swing = Math.sin(t * 0.8 - x * 0.006 + k) * 5;
  const glow = on * (0.75 + 0.25 * Math.sin(t * 1.1 - x * 0.008));
  const cap = shade(fill, 0.35);
  return (
    <g transform={`rotate(${swing.toFixed(2)} ${x} ${y - cord})`}>
      <path d={`M${x} ${y - cord} V${y}`} stroke={cap} strokeWidth={3} />
      {on > 0 ? <circle cx={x} cy={y + r} r={r * 2.4} fill={fill} opacity={0.2 * glow} /> : null}
      <rect x={x - r * 0.4} y={y - 4} width={r * 0.8} height={10} rx={4} fill={cap} />
      <ellipse cx={x} cy={y + r + 4} rx={r} ry={r * 1.05} fill={fill} />
      <ellipse cx={x} cy={y + r + 4} rx={r * 0.5} ry={r * 1.05} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.5} />
      <ellipse cx={x - r * 0.4} cy={y + r * 0.5} rx={r * 0.2} ry={r * 0.3} fill="#FFFFFF" opacity={0.5} />
      {on > 0 ? <ellipse cx={x} cy={y + r + 4} rx={r * 0.7} ry={r * 0.8} fill={c_light} opacity={0.5 * glow} /> : null}
      <rect x={x - r * 0.4} y={y + r * 2 - 2} width={r * 0.8} height={10} rx={4} fill={cap} />
      <path d={`M${x} ${y + r * 2 + 8} v${r * 0.7}`} stroke={cap} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
};
const c_light = "#FFF3C0";

const StarLantern: React.FC<{ x: number; y: number; r: number; fill: string; on: number; t: number }> = ({ x, y, r, fill, on, t }) => {
  // the five-pointed festival lantern turns slowly: its width narrows and widens
  const sx = 0.82 + 0.18 * Math.cos(t * 0.5);
  const swing = Math.sin(t * 0.45) * 4;
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.55 : r;
    d += `${i ? "L" : "M"}${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)} `;
  }
  return (
    <g transform={`translate(${x} ${y}) rotate(${swing.toFixed(2)} 0 -${r + 70})`}>
      <path d={`M0 ${-r - 70} V${-r}`} stroke={shade(fill, 0.35)} strokeWidth={4} />
      {on > 0 ? <circle cx={0} cy={0} r={r * 1.9} fill={c_light} opacity={0.2 * on * (0.8 + 0.2 * Math.sin(t * 0.9))} /> : null}
      <g transform={`scale(${sx.toFixed(3)} 1)`}>
        <path d={`${d}Z`} fill={fill} stroke={fill} strokeWidth={r * 0.2} strokeLinejoin="round" />
        <path d={`${d}Z`} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" opacity={0.5} transform="scale(0.62)" />
        {on > 0 ? <circle cx={0} cy={0} r={r * 0.4} fill={c_light} opacity={0.7 * on} /> : null}
      </g>
      <path d={`M0 ${r} v34`} stroke={shade(fill, 0.35)} strokeWidth={4} />
      <path d={`M-10 ${r + 34} h20 l-4 30 h-12 Z`} fill={shade(fill, 0.2)} />
    </g>
  );
};

const LanternFest: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const on = night ? 1 : time === "sunset" ? 0.5 : 0;
  const cols = [c.accent, "#FFD08A", "#BFE6A8", "#A6D6F2", "#D4B8F2", "#F8B6D0"].map((f) => mix(f, c.far, night ? 0.05 : 0.0));
  const roof = mix(c.near, "#B07A86", 0.25);
  const win = night ? c.light : time === "sunset" ? mix(c.light, "#FFD9A0", 0.5) : lite(c.far, 0.5);
  const post = mix(c.mid, "#B98A6A", 0.6);
  // sky lanterns rising slowly at the sides
  return (
    <>
      <SkyM {...p} clouds={2} />
      <path d={hills(660, 100, 320, 0.4 + t * 0.002)} fill={c.far} />
      {/* small houses with tiled roofs along the hill */}
      {[
        [90, 1.1],
        [300, 0.85],
        [1560, 0.9],
        [1790, 1.15],
      ].map(([x, s], k) => (
        <g key={k} transform={`translate(${x} 720) scale(${s})`}>
          <rect x={-60} y={-70} width={120} height={80} rx={8} fill={mix(c.mid, "#FFFFFF", 0.3)} />
          <path d="M-80 -64 Q0 -130 80 -64 Q0 -84 -80 -64 Z" fill={roof} stroke={roof} strokeWidth={10} strokeLinejoin="round" />
          <rect x={-40} y={-48} width={30} height={32} rx={8} fill={win} />
          <rect x={14} y={-48} width={30} height={32} rx={8} fill={win} />
          <path d="M-25 -48 V-16 M-40 -32 H-10" stroke="#FFFFFF" strokeWidth={3} opacity={0.6} />
          <path d="M29 -48 V-16 M14 -32 H44" stroke="#FFFFFF" strokeWidth={3} opacity={0.6} />
          {on > 0 ? <circle cx={0} cy={-34} r={90} fill={win} opacity={0.1 * on} /> : null}
        </g>
      ))}
      <path d={hills(760, 60, 250, 2.0)} fill={c.mid} />
      {/* two festival poles with strings of lanterns and flags between them */}
      {[100, 1820].map((x, k) => (
        <g key={k}>
          <rect x={x - 9} y={150} width={18} height={GROUND - 150} rx={9} fill={post} />
          <circle cx={x} cy={150} r={13} fill={lite(post, 0.2)} />
        </g>
      ))}
      <path d={`M100 160 Q960 300 1820 160`} fill="none" stroke={post} strokeWidth={4} opacity={0.7} />
      {Array.from({ length: 11 }, (_, i) => {
        const u = (i + 0.5) / 11;
        const x = 100 + 1720 * u;
        const qy = 160 + 4 * 70 * u * (1 - u);
        return <Lantern key={i} x={x} y={qy + 4} r={i % 3 === 1 ? 40 : 32} fill={cols[i % cols.length]} on={on} t={t} k={i} cord={18} />;
      })}
      <Bunting x0={110} x1={330} y={330} sag={22} n={3} t={t} colors={cols} string={post} glyph={false} k={1} />
      <Bunting x0={1220} x1={1810} y={330} sag={34} n={8} t={t} colors={cols.slice().reverse()} string={post} glyph={false} k={3} />
      <StarLantern x={215} y={560} r={72} fill={c.accent} on={on} t={t} />
      <StarLantern x={1560} y={540} r={62} fill={"#FFD08A"} on={on} t={t + 3} />
      {/* sky lanterns drifting up, fading at the top */}
      {[
        [300, 0],
        [660, 7],
        [1280, 3],
        [1700, 10],
      ].map(([x, ph], k) => {
        const u = loop(t * 0.03 + ph / 14, 1);
        const y = 620 - u * 520;
        return (
          <g key={k} opacity={Math.min(1, u * 8) * (1 - sstep((u - 0.7) / 0.3)) * 0.9} transform={`translate(${x + Math.sin(u * 8 + k) * 20} ${y})`}>
            {on > 0 ? <circle cx={0} cy={0} r={46} fill={c_light} opacity={0.25 * on} /> : null}
            <path d="M-20 14 L-26 -14 Q0 -40 26 -14 L20 14 Z" fill={lite(cols[k], 0.2)} />
            <ellipse cx={0} cy={10} rx={20} ry={5} fill={shade(cols[k], 0.3)} transform="translate(0 4)" />
            <circle cx={0} cy={4} r={5} fill={c_light} opacity={0.4 + 0.5 * on} />
          </g>
        );
      })}
      {night ? <Glow t={t} color={c.light} n={8} top={380} bottom={GROUND - 80} /> : null}
    </>
  );
};

export const INDOOR_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  classroom: Classroom,
  bedroom: Bedroom,
  kitchen: Kitchen,
  bakery: Bakery,
  toyRoom: Toy,
  library: Library,
  rainy: Rainy,
  lanternFest: LanternFest,
};
