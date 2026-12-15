// Six shared places of the town (zoo, stadium, station, airport, harbor, construction), drawn like the others in More.tsx:
// a sky, soft layers, a few things at the left and right sides, a calm empty middle for the characters, and the plain floor
// (drawn by SharedScenery). Each has one small delight: a giraffe chewing with a butterfly, a Mexican wave of fans, a
// steaming little engine with a ticking clock, a plane towing a ribbon of flags that the tower waves at, a gull riding a
// swinging crane container, a nodding digger with a wobbling row of cones. Pure functions of the beat; colours come from the
// Look so sunset and night recolour everything, and lamps and windows light up at night.
import React from "react";
import type { TimeOfDay } from "../places";
import { W } from "../stage";
import { mix } from "../theme";
import type { Look } from "./colors";
import type { SharedPlace } from "./places";
import { drift, Flag, GROUND, hills, loop, PASTELS, SkyM, type P } from "./parts";

const INK = "#4A3A5A";
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** 0..1 with a little overshoot and settle, like a spring */
const spring = (x: number) => {
  const u = clamp01(x);
  return 1 - Math.exp(-6 * u) * Math.cos(9 * u);
};
/** a 0..1..0 bump of `len` beats that comes again every `period` beats, starting at `at` */
const bump = (t: number, period: number, at: number, len: number) => {
  const u = loop(t - at, period) / len;
  return u >= 1 ? 0 : Math.pow(Math.sin(u * Math.PI), 2);
};
/** a fixed colour, cooled at night and warmed at sunset like the Look's own colours */
const tone = (col: string, c: Look, time: TimeOfDay) => (time === "night" ? mix(col, c.skyTop, 0.38) : time === "sunset" ? mix(col, "#F4A68E", 0.16) : col);
const pt = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** a lamp globe: pale by day, lit with a soft halo at night */
const Lamp: React.FC<{ x: number; y: number; r: number; c: Look; time: TimeOfDay; t: number; k?: number }> = ({ x, y, r, c, time, t, k = 0 }) => (
  <g>
    {time === "night" ? <circle cx={x} cy={y} r={r * 3.4} fill={c.light} opacity={0.17 * (0.92 + 0.08 * Math.sin(t * 0.8 + k))} /> : null}
    {time === "night" ? <circle cx={x} cy={y} r={r * 1.9} fill={c.light} opacity={0.25} /> : null}
    <circle cx={x} cy={y} r={r} fill={time === "night" ? c.light : mix("#FFFFFF", c.light, 0.55)} />
  </g>
);

/** two dot eyes, a smile and rosy cheeks, centred on (x, y); blink 0..1 closes the eyes */
const Face: React.FC<{ x: number; y: number; s: number; blink?: number; blush?: string }> = ({ x, y, s, blink = 0, blush = "#FF9FB4" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={-30} cy={14} rx={10} ry={6} fill={blush} opacity={0.55} />
    <ellipse cx={30} cy={14} rx={10} ry={6} fill={blush} opacity={0.55} />
    <ellipse cx={-20} cy={0} rx={6.5} ry={Math.max(1.2, 7.5 * (1 - blink * 0.9))} fill={INK} />
    <ellipse cx={20} cy={0} rx={6.5} ry={Math.max(1.2, 7.5 * (1 - blink * 0.9))} fill={INK} />
    <circle cx={-18} cy={-3} r={2.2} fill="#FFFFFF" opacity={1 - blink} />
    <circle cx={22} cy={-3} r={2.2} fill="#FFFFFF" opacity={1 - blink} />
    <path d="M-12 12 Q0 25 12 12" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
  </g>
);

/** a puff of steam or smoke that grows, drifts and fades as it rises; age 0..1 */
const Puff: React.FC<{ x: number; y: number; age: number; r: number; fill: string; wind?: number }> = ({ x, y, age, r, fill, wind = -40 }) => (
  <g opacity={0.9 * smooth(age * 6) * (1 - smooth((age - 0.55) / 0.45))}>
    <circle cx={x + wind * age + Math.sin(age * 5) * 10} cy={y - 150 * age} r={r * (0.5 + 0.9 * age)} fill={fill} />
    <circle cx={x + wind * age + Math.sin(age * 5) * 10 + r * 0.45 * age} cy={y - 150 * age + 6} r={r * (0.34 + 0.6 * age)} fill={fill} />
  </g>
);

/* ---------- zoo ---------- */
const Fence: React.FC<{ x0: number; x1: number; wood: string; shade: string }> = ({ x0, x1, wood, shade }) => {
  const n = Math.max(1, Math.round((x1 - x0) / 46));
  const step = (x1 - x0) / n;
  return (
    <g>
      {[GROUND - 64, GROUND - 28].map((y) => (
        <g key={y}>
          <rect x={x0} y={y + 4} width={x1 - x0} height={14} rx={7} fill={shade} />
          <rect x={x0} y={y} width={x1 - x0} height={14} rx={7} fill={wood} />
        </g>
      ))}
      {Array.from({ length: n + 1 }, (_, i) => (
        <g key={i}>
          <rect x={x0 + i * step - 14} y={GROUND - 100} width={28} height={104} rx={13} fill={shade} opacity={0.6} />
          <rect x={x0 + i * step - 14} y={GROUND - 104} width={28} height={104} rx={13} fill={wood} />
          <rect x={x0 + i * step - 8} y={GROUND - 96} width={7} height={70} rx={3.5} fill="#FFFFFF" opacity={0.35} />
        </g>
      ))}
    </g>
  );
};

const Giraffe: React.FC<{ x: number; t: number; fur: string; spot: string; blush: string }> = ({ x, t, fur, spot, blush }) => {
  const bx = x + 10;
  const by = GROUND - 90;
  const hx = x + 130 + Math.sin(t * 0.25) * 14;
  const hy = 380 + Math.sin(t * 0.4) * 8;
  const cx = x - 10;
  const cy = 590;
  const at = (u: number): [number, number] => [(1 - u) * (1 - u) * bx + 2 * u * (1 - u) * cx + u * u * hx, (1 - u) * (1 - u) * by + 2 * u * (1 - u) * cy + u * u * (hy + 36)];
  const blink = bump(t, 7, 3, 0.4);
  const chew = Math.sin(t * 2.6) * 0.5 + 0.5;
  const tilt = Math.sin(t * 0.3) * 5 - 6;
  // a butterfly that flutters round the giraffe's head
  const fx = hx + 105 + Math.sin(t * 0.6) * 60;
  const fy = hy - 70 + Math.sin(t * 1.1) * 40;
  const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 4.2));
  return (
    <g>
      <ellipse cx={x - 10} cy={GROUND - 92} rx={132} ry={80} fill={fur} />
      {[
        [-60, -112, 16],
        [10, -80, 13],
        [-30, -60, 11],
        [50, -118, 12],
      ].map(([dx, dy, r], k) => (
        <circle key={k} cx={x + dx} cy={GROUND + dy} r={r} fill={spot} />
      ))}
      <path d={`M${pt(bx, by)} Q${pt(cx, cy)} ${pt(hx, hy + 36)}`} fill="none" stroke={fur} strokeWidth={64} strokeLinecap="round" />
      <path d={`M${pt(bx + 18, by - 30)} Q${pt(cx + 22, cy)} ${pt(hx + 20, hy + 40)}`} fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.25} />
      {[0.12, 0.26, 0.4, 0.55, 0.7, 0.84].map((u, k) => {
        const [sx, sy] = at(u);
        return <circle key={k} cx={sx + (k % 2 ? 10 : -12)} cy={sy} r={11 - k * 0.5} fill={spot} />;
      })}
      <g transform={`translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${tilt.toFixed(2)})`}>
        {[
          [-10, -64],
          [18, -62],
        ].map(([ox, oy], k) => (
          <g key={k}>
            <path d={`M${ox - (k ? -2 : 2)} -30 L${ox} ${oy}`} stroke={spot} strokeWidth={9} strokeLinecap="round" />
            <circle cx={ox} cy={oy - 2} r={9} fill={spot} />
          </g>
        ))}
        <ellipse cx={-34} cy={-18} rx={26} ry={12} transform="rotate(-28 -34 -18)" fill={fur} />
        <ellipse cx={-34} cy={-18} rx={14} ry={6} transform="rotate(-28 -34 -18)" fill={blush} opacity={0.6} />
        <ellipse cx={0} cy={0} rx={54} ry={40} fill={fur} />
        <ellipse cx={44} cy={14} rx={42} ry={28} fill={mix(fur, "#FFFFFF", 0.4)} />
        <ellipse cx={-4} cy={-18} rx={26} ry={9} fill="#FFFFFF" opacity={0.25} />
        <circle cx={70} cy={4} r={3.5} fill={INK} opacity={0.7} />
        <ellipse cx={22} cy={-6} rx={7.5} ry={Math.max(1.2, 8.5 * (1 - blink * 0.9))} fill={INK} />
        <circle cx={24} cy={-9} r={2.4} fill="#FFFFFF" opacity={1 - blink} />
        <ellipse cx={4} cy={14} rx={11} ry={7} fill={blush} opacity={0.55} />
        <path d={`M34 30 Q54 ${36 + chew * 7} 72 26`} fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
      </g>
      <g transform={`translate(${fx.toFixed(1)} ${fy.toFixed(1)})`}>
        <g transform={`scale(${flap.toFixed(2)} 1)`}>
          <ellipse cx={-14} cy={-6} rx={15} ry={11} fill={PASTELS[0]} />
          <ellipse cx={14} cy={-6} rx={15} ry={11} fill={PASTELS[3]} />
          <ellipse cx={-10} cy={9} rx={10} ry={7} fill={PASTELS[4]} />
          <ellipse cx={10} cy={9} rx={10} ry={7} fill={PASTELS[1]} />
        </g>
        <rect x={-2.5} y={-12} width={5} height={26} rx={2.5} fill={INK} opacity={0.7} />
      </g>
    </g>
  );
};

const Elephant: React.FC<{ x: number; y: number; t: number; skin: string; inner: string; blush: string }> = ({ x, y, t, skin, inner, blush }) => {
  const flap = Math.sin(t * 1.1) * 6;
  const blink = bump(t, 9, 5, 0.4);
  return (
    <g>
      <ellipse cx={x} cy={y + 110} rx={140} ry={120} fill={skin} />
      {[-1, 1].map((d) => (
        <g key={d} transform={`rotate(${(flap * d).toFixed(2)} ${x + d * 62} ${y - 40})`}>
          <ellipse cx={x + d * 100} cy={y + 6} rx={64} ry={82} fill={mix(skin, "#FFFFFF", 0.1)} />
          <ellipse cx={x + d * 104} cy={y + 12} rx={40} ry={58} fill={inner} opacity={0.7} />
        </g>
      ))}
      <circle cx={x} cy={y} r={96} fill={skin} />
      <ellipse cx={x - 28} cy={y - 50} rx={34} ry={16} fill="#FFFFFF" opacity={0.25} />
      <Face x={x} y={y - 8} s={1.25} blink={blink} blush={blush} />
    </g>
  );
};

const Zoo: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const wood = mix(c.accent, c.band, 0.6);
  const shade = mix(wood, "#8A7A60", 0.25);
  const fur = mix(c.accent, "#FFFFFF", 0.1);
  const spot = mix(c.accent, "#C98650", 0.45);
  const skin = mix("#AEB9DC", c.far, 0.15);
  const blush = tone("#FF9FB4", c, time);
  const gate = tone("#FFB9A3", c, time);
  const gateDark = mix(gate, "#8A5A6A", 0.3);
  const pillar = mix("#FFFFFF", c.near, 0.3);
  const ex = 1792;
  const ey = 648;
  // the elephant lifts its trunk and sprays a little water every sixteen beats
  const u = smooth(bump(t, 16, 5, 6) * 1.6);
  const tipx = ex - 28 - 26 * Math.sin(t * 0.5) - 46 * u;
  const tipy = ey + 156 - 215 * u;
  const trunk = `M${pt(ex, ey + 32)} Q${pt(ex + 22, ey + 120 - 50 * u)} ${pt(tipx, tipy)}`;
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(690, 90, 400, 0.6 + t * 0.003)} fill={c.far} />
      <path d={hills(765, 60, 300, 2.2)} fill={c.mid} />
      {/* bushes behind the fence */}
      {[330, 380, 1560, 1610].map((x, k) => (
        <ellipse key={x} cx={x} cy={GROUND - 40} rx={52 - (k % 2) * 12} ry={44 - (k % 2) * 8} fill={mix(c.near, "#FFFFFF", 0.08)} />
      ))}
      <Giraffe x={60} t={t} fur={fur} spot={spot} blush={blush} />
      <Fence x0={0} x1={400} wood={wood} shade={shade} />
      <Fence x0={1470} x1={1668} wood={wood} shade={shade} />
      <Elephant x={ex} y={ey} t={t} skin={skin} inner={mix(skin, "#FFB3C0", 0.5)} blush={blush} />
      {/* the gate: two round pillars and an arch with a paw print */}
      {[1690, 1896].map((x) => (
        <g key={x}>
          <rect x={x - 22} y={GROUND - 340} width={44} height={344} rx={16} fill={pillar} />
          <rect x={x - 14} y={GROUND - 330} width={9} height={300} rx={4} fill="#FFFFFF" opacity={0.4} />
          <circle cx={x} cy={GROUND - 350} r={30} fill={gateDark} />
          <circle cx={x - 9} cy={GROUND - 360} r={9} fill="#FFFFFF" opacity={0.35} />
          <Lamp x={x} y={GROUND - 396} r={14} c={c} time={time} t={t} k={x} />
        </g>
      ))}
      <rect x={1660} y={GROUND - 360} width={274} height={78} rx={34} fill={gateDark} />
      <rect x={1660} y={GROUND - 368} width={274} height={78} rx={34} fill={gate} />
      <rect x={1684} y={GROUND - 360} width={226} height={14} rx={7} fill="#FFFFFF" opacity={0.35} />
      <g fill="#FFFFFF" transform={`translate(1793 ${GROUND - 326})`}>
        <ellipse cx={0} cy={8} rx={19} ry={15} />
        <circle cx={-26} cy={-10} r={8} />
        <circle cx={-9} cy={-22} r={8.5} />
        <circle cx={9} cy={-22} r={8.5} />
        <circle cx={26} cy={-10} r={8} />
      </g>
      <Fence x0={1920 - 12} x1={1950} wood={wood} shade={shade} />
      {/* trunk and spray, in front of the gate */}
      <path d={trunk} fill="none" stroke={mix(skin, "#8A7A9A", 0.2)} strokeWidth={50} strokeLinecap="round" opacity={0.5} transform="translate(3 5)" />
      <path d={trunk} fill="none" stroke={skin} strokeWidth={46} strokeLinecap="round" />
      <path d={trunk} fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.28} transform="translate(-12 -2)" />
      {u > 0.5
        ? Array.from({ length: 8 }, (_, i) => {
            const s = loop(t * 0.7 + i / 8, 1);
            return <circle key={i} cx={tipx - 140 * s} cy={tipy - 20 - 130 * s + 240 * s * s} r={7 - 3 * s} fill={tone("#C4E8FF", c, time)} opacity={smooth((u - 0.5) * 3)} />;
          })
        : null}
    </>
  );
};

/* ---------- stadium ---------- */
const Goal: React.FC<{ x: number; t: number; post: string; net: string; k: number }> = ({ x, t, post, net, k }) => {
  const top = GROUND - 150;
  return (
    <g>
      <rect x={x} y={top} width={190} height={150} fill={net} opacity={0.18} />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={`v${i}`} d={`M${x + i * 23.75} ${top} q${Math.sin(t * 0.6 + i + k) * 3} 75 0 150`} fill="none" stroke="#FFFFFF" strokeWidth={2.4} opacity={0.6} />
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <path key={`h${i}`} d={`M${x} ${top + 15 + i * 22} q95 ${Math.sin(t * 0.6 + i * 0.7 + k) * 4} 190 0`} fill="none" stroke="#FFFFFF" strokeWidth={2.4} opacity={0.6} />
      ))}
      <path d={`M${x} ${GROUND} V${top} H${x + 190} V${GROUND}`} fill="none" stroke="#FFFFFF" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${x} ${GROUND} V${top} H${x + 190} V${GROUND}`} fill="none" stroke={post} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0.4} />
    </g>
  );
};

const Floodlight: React.FC<{ x: number; c: Look; t: number; time: TimeOfDay; k: number }> = ({ x, c, t, time, k }) => {
  const metal = mix("#FFFFFF", c.mid, 0.4);
  return (
    <g>
      {time === "night" ? <path d={`M${x - 50} 350 L${x - 210} 740 L${x + 210} 740 L${x + 50} 350 Z`} fill={c.light} opacity={0.07 + 0.02 * Math.sin(t * 0.5 + k)} /> : null}
      <rect x={x - 8} y={340} width={16} height={230} rx={7} fill={metal} />
      <rect x={x - 56} y={282} width={112} height={72} rx={20} fill={mix(metal, "#8A8AA8", 0.25)} />
      <rect x={x - 56} y={276} width={112} height={72} rx={20} fill={metal} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={x - 32 + (i % 3) * 32} cy={298 + Math.floor(i / 3) * 34} r={11} fill={time === "night" ? c.light : "#FFFFFF"} opacity={time === "night" ? 0.95 : 0.8} />
      ))}
    </g>
  );
};

const Stadium: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const wall = mix(c.far, c.mid, 0.4);
  const skin = [tone("#F8D2B8", c, time), tone("#F6C4A8", c, time), tone("#EDB896", c, time), tone("#FADFC8", c, time)];
  const wave = (x: number) => Math.pow(Math.max(0, Math.sin((x / W) * Math.PI * 2 - (t * Math.PI) / 8)), 2.2);
  const stripe = [mix(c.mid, c.near, 0.3), mix(c.mid, c.near, 0.6)];
  const ball = Math.abs(Math.sin(t * 0.42));
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(660, 70, 380, 1.1 + t * 0.003)} fill={c.far} />
      {/* the stands: a back wall, the fans, then rows of coloured seats in front of them */}
      <rect x={-10} y={556} width={W + 20} height={190} rx={22} fill={wall} />
      {Array.from({ length: 41 }, (_, i) => {
        const x = 20 + i * 47.5;
        const w = wave(x);
        const hy = 556 - 8 - 34 * w;
        return (
          <g key={i}>
            <path d={`M${x - 12} 580 L${x - 17 + 2 * w} ${hy + 14} M${x + 12} 580 L${x + 17 - 2 * w} ${hy + 14}`} stroke={skin[i % 4]} strokeWidth={7} strokeLinecap="round" opacity={w > 0.05 ? 1 : 0} />
            <rect x={x - 15} y={hy + 16} width={30} height={40} rx={13} fill={tone(PASTELS[(i * 5) % 6], c, time)} />
            <circle cx={x} cy={hy} r={15} fill={skin[i % 4]} />
            <circle cx={x - 5} cy={hy - 1} r={1.8} fill={INK} />
            <circle cx={x + 5} cy={hy - 1} r={1.8} fill={INK} />
            <path d={`M${x - 4} ${hy + 5} Q${x} ${hy + 5 + 3 + 3 * w} ${x + 4} ${hy + 5}`} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
          </g>
        );
      })}
      {[0, 1, 2].map((r) =>
        Array.from({ length: 13 }, (_, i) => (
          <rect key={`${r}-${i}`} x={-24 + i * 156 + (r % 2) * 48} y={582 + r * 54} width={146} height={44} rx={14} fill={tone(PASTELS[(i + r * 2) % 6], c, time)} />
        )),
      )}
      <rect x={-10} y={736} width={W + 20} height={14} fill={mix(wall, "#FFFFFF", 0.3)} />
      {/* small flags on the rim of the stands */}
      {[280, 1500].map((x, k) => (
        <g key={x}>
          <rect x={x - 2} y={480} width={5} height={78} rx={2.5} fill={mix(c.mid, "#8A7A98", 0.4)} />
          <Flag x={x + 3} y={482} t={t} k={k * 2} fill={k ? c.accent : PASTELS[3]} w={70} />
        </g>
      ))}
      <Floodlight x={78} c={c} t={t} time={time} k={0} />
      <Floodlight x={1846} c={c} t={t} time={time} k={2} />
      {/* the pitch: mown stripes, behind the plain floor */}
      {Array.from({ length: 17 }, (_, i) => (
        <rect key={i} x={i * 120 - 10} y={750} width={121} height={GROUND - 750} fill={stripe[i % 2]} />
      ))}
      <rect x={0} y={750} width={W} height={7} fill="#FFFFFF" opacity={0.7} />
      <Goal x={50} t={t} post={c.far} net={c.far} k={0} />
      <Goal x={1690} t={t} post={c.far} net={c.far} k={3} />
      {/* a ball in the right-hand goal that hops a little */}
      <g transform={`translate(1785 ${GROUND - 24 - 34 * ball}) scale(${1 + 0.1 * (1 - ball)} ${1 - 0.1 * (1 - ball)})`}>
        <circle r={24} fill="#FFFFFF" />
        <circle r={24} fill="none" stroke={mix("#FFFFFF", c.mid, 0.4)} strokeWidth={3} />
        <path d="M0 -9 L9 -3 L5 8 L-5 8 L-9 -3 Z" fill={tone(PASTELS[3], c, time)} />
        <circle cx={-8} cy={-10} r={4} fill="#FFFFFF" opacity={0.9} />
      </g>
    </>
  );
};

/* ---------- station ---------- */
const Clock: React.FC<{ x: number; y: number; r: number; t: number; rim: string; face: string }> = ({ x, y, r, t, rim, face }) => {
  // the minute hand ticks forward with a little overshoot every four beats
  const n = Math.floor(t / 4);
  const minute = 30 * (n + spring((t - n * 4) / 1.3));
  const hour = t * 0.25;
  const hand = (deg: number, len: number, w: number) => <path d={`M${x} ${y} L${(x + Math.sin((deg * Math.PI) / 180) * len).toFixed(1)} ${(y - Math.cos((deg * Math.PI) / 180) * len).toFixed(1)}`} stroke={INK} strokeWidth={w} strokeLinecap="round" />;
  return (
    <g>
      <circle cx={x} cy={y + 5} r={r + 8} fill={INK} opacity={0.1} />
      <circle cx={x} cy={y} r={r + 8} fill={rim} />
      <circle cx={x} cy={y} r={r} fill={face} />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={x + Math.sin((i * Math.PI) / 6) * (r - 9)} cy={y - Math.cos((i * Math.PI) / 6) * (r - 9)} r={i % 3 ? 2 : 3.6} fill={INK} opacity={0.55} />
      ))}
      {hand(hour, r * 0.5, 6)}
      {hand(minute, r * 0.76, 4.4)}
      <circle cx={x} cy={y} r={5} fill={INK} />
    </g>
  );
};

const Station: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const brick = mix(c.near, "#FFFFFF", 0.12);
  const roof = mix(c.near, "#9A7A8A", 0.35);
  const glass = time === "night" ? c.light : mix(c.skyBot, "#BFE0F5", 0.5);
  const white = mix("#FFFFFF", c.mid, 0.2);
  const engine = tone(mix("#9EC7F0", c.far, 0.2), c, time);
  const engineDark = mix(engine, "#5A6A9A", 0.35);
  const rail = mix(c.ground, "#8A8AA0", 0.45);
  const chuff = bump(t, 8, 0, 0.7);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(690, 70, 380, 0.9)} fill={c.far} />
      <path d={hills(755, 50, 300, 2.4)} fill={c.mid} />
      {/* the station house with its clock tower, on the left */}
      <rect x={96} y={236} width={118} height={190} rx={6} fill={brick} />
      <path d={`M84 246 L155 168 L226 246 Z`} fill={roof} stroke={roof} strokeWidth={14} strokeLinejoin="round" />
      <circle cx={155} cy={150} r={11} fill={roof} />
      <rect x={36} y={420} width={238} height={GROUND - 420} rx={8} fill={brick} />
      <rect x={22} y={404} width={266} height={30} rx={14} fill={roof} />
      <rect x={30} y={410} width={250} height={8} rx={4} fill="#FFFFFF" opacity={0.3} />
      <Clock x={155} y={328} r={50} t={t} rim={mix(c.accent, "#FFFFFF", 0.2)} face={white} />
      {[88, 222].map((x) => (
        <g key={x}>
          <path d={`M${x - 24} 560 V500 a24 24 0 0 1 48 0 V560 Z`} fill={glass} />
          <path d={`M${x} 478 V560 M${x - 24} 522 H${x + 24}`} stroke={brick} strokeWidth={4} />
        </g>
      ))}
      <path d={`M126 ${GROUND} V670 a29 29 0 0 1 58 0 V${GROUND} Z`} fill={mix(brick, "#8A6A7A", 0.4)} />
      <path d={`M155 641 V${GROUND}`} stroke={brick} strokeWidth={3} opacity={0.6} />
      {time === "night" ? <circle cx={155} cy={330} r={100} fill={c.light} opacity={0.12} /> : null}
      {/* two lamp posts */}
      {[330, 1395].map((x, k) => (
        <g key={x}>
          <rect x={x - 5} y={560} width={10} height={GROUND - 560} rx={5} fill={mix(c.mid, "#7A7A98", 0.4)} />
          <Lamp x={x} y={548} r={18} c={c} time={time} t={t} k={k * 2} />
        </g>
      ))}
      {/* the covered platform on the right: a scalloped roof on three posts */}
      {[1450, 1690, 1890].map((x) => (
        <rect key={x} x={x - 8} y={380} width={16} height={GROUND - 380} rx={6} fill={mix(c.mid, "#8A8AA8", 0.35)} />
      ))}
      <rect x={1410} y={326} width={540} height={38} rx={18} fill={mix(c.accent, "#E0A870", 0.25)} />
      <rect x={1420} y={332} width={520} height={9} rx={4} fill="#FFFFFF" opacity={0.35} />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${1424 + i * 46} 360 a23 23 0 0 0 46 0 Z`} fill={i % 2 ? white : mix(c.accent, "#FFFFFF", 0.1)} />
      ))}
      {time === "night" ? <path d={`M1470 372 L1380 ${GROUND} L1560 ${GROUND} Z M1860 372 L1760 ${GROUND} L1950 ${GROUND} Z`} fill={c.light} opacity={0.06} /> : null}
      {/* the track along the foot of the platform */}
      <rect x={0} y={GROUND - 30} width={W} height={30} fill={mix(c.ground, "#9A9AB0", 0.22)} />
      {Array.from({ length: 44 }, (_, i) => (
        <rect key={i} x={i * 46 - 6} y={GROUND - 30} width={16} height={30} fill={mix(rail, "#8A6A5A", 0.3)} opacity={0.5} />
      ))}
      <rect x={0} y={GROUND - 22} width={W} height={6} rx={3} fill={rail} />
      <rect x={0} y={GROUND - 8} width={W} height={6} rx={3} fill={rail} />
      {/* the little engine, parked, with a face on its boiler */}
      <g transform={`translate(0 ${(-Math.sin(t * 0.6) * 1.2).toFixed(2)}) rotate(${(-chuff * 0.5).toFixed(2)} 1730 ${GROUND})`}>
        <rect x={1556} y={GROUND - 66} width={344} height={34} rx={12} fill={engineDark} />
        <rect x={1566} y={GROUND - 200} width={206} height={136} rx={58} fill={engine} />
        <rect x={1578} y={GROUND - 188} width={160} height={14} rx={7} fill="#FFFFFF" opacity={0.35} />
        <rect x={1566} y={GROUND - 100} width={206} height={14} fill={mix(c.accent, "#FFFFFF", 0.1)} />
        <rect x={1590} y={GROUND - 244} width={46} height={52} rx={10} fill={engineDark} />
        <rect x={1582} y={GROUND - 254} width={62} height={20} rx={10} fill={mix(c.accent, "#E0A870", 0.2)} />
        <circle cx={1710} cy={GROUND - 212} r={22} fill={mix(c.accent, "#E0A870", 0.2)} />
        <rect x={1768} y={GROUND - 262} width={122} height={198} rx={16} fill={engine} />
        <rect x={1758} y={GROUND - 276} width={142} height={26} rx={13} fill={mix(c.accent, "#E0A870", 0.2)} />
        <rect x={1790} y={GROUND - 236} width={76} height={72} rx={18} fill={glass} />
        <path d={`M1828 ${GROUND - 236} V${GROUND - 164} M1790 ${GROUND - 200} H1866`} stroke={engine} strokeWidth={4} />
        <circle cx={1566} cy={GROUND - 128} r={15} fill={time === "night" ? c.light : "#FFF3B8"} />
        {time === "night" ? <circle cx={1566} cy={GROUND - 128} r={46} fill={c.light} opacity={0.2} /> : null}
        <Face x={1664} y={GROUND - 132} s={1.15} blink={bump(t, 11, 6, 0.4)} blush={tone("#FF9FB4", c, time)} />
        {[1620, 1714, 1832].map((x, k) => (
          <g key={x}>
            <circle cx={x} cy={GROUND - 38} r={34} fill={engineDark} />
            <circle cx={x} cy={GROUND - 38} r={18} fill={mix(engine, "#FFFFFF", 0.4)} />
            <circle cx={x} cy={GROUND - 38} r={5} fill={engineDark} />
            <circle cx={x - 8} cy={GROUND - 48 - k * 0} r={4} fill="#FFFFFF" opacity={0.4} />
          </g>
        ))}
      </g>
      {[0, 1, 2, 3].map((k) => (
        <Puff key={k} x={1613} y={GROUND - 260} age={loop(t + k * 2, 8) / 8} r={26} fill={time === "night" ? mix("#FFFFFF", c.skyBot, 0.35) : "#FFFFFF"} wind={-50} />
      ))}
    </>
  );
};

/* ---------- airport ---------- */
const Plane: React.FC<{ c: Look; t: number; time: TimeOfDay; x: number; y: number }> = ({ c, t, time, x, y }) => {
  const body = mix("#FFFFFF", c.far, 0.12);
  const acc = c.accent;
  const glass = time === "night" ? c.light : mix(c.skyBot, "#BFE0F5", 0.45);
  const prop = 4 + 26 * Math.abs(Math.cos(t * 2.4));
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.sin(t * 0.35) * 2.5).toFixed(2)}) scale(1.15)`}>
      {/* the string of little flags trailing behind */}
      <path d={`M-96 -6 ${Array.from({ length: 9 }, (_, i) => `L${-96 - i * 38} ${(-6 + Math.sin(t * 1.5 - i * 0.8) * (3 + i * 1.6)).toFixed(1)}`).join(" ")}`} fill="none" stroke={mix(c.far, "#8A7A98", 0.5)} strokeWidth={3} />
      {Array.from({ length: 8 }, (_, i) => {
        const fx = -114 - i * 38;
        const fy = -6 + Math.sin(t * 1.5 - (i + 0.5) * 0.8) * (3 + (i + 0.5) * 1.6);
        return <path key={i} d={`M${fx - 15} ${fy} L${fx + 15} ${fy} L${fx} ${fy + 34} Z`} fill={tone(PASTELS[i % 6], c, time)} transform={`rotate(${(Math.sin(t * 1.5 - i) * 6).toFixed(1)} ${fx} ${fy})`} />;
      })}
      <path d="M-72 -8 L-102 -56 L-80 -56 L-44 -14 Z" fill={acc} stroke={acc} strokeWidth={6} strokeLinejoin="round" />
      <ellipse cx={0} cy={0} rx={96} ry={32} fill={body} />
      <path d="M-86 8 Q0 20 86 8" fill="none" stroke={acc} strokeWidth={9} strokeLinecap="round" />
      <ellipse cx={-6} cy={-16} rx={50} ry={8} fill="#FFFFFF" opacity={0.7} />
      <rect x={-46} y={8} width={84} height={20} rx={10} fill={mix(acc, "#FFFFFF", 0.1)} transform="rotate(-4 0 18)" />
      {[-52, -30, -8, 14].map((wx) => (
        <circle key={wx} cx={wx} cy={-4} r={6.5} fill={glass} />
      ))}
      <circle cx={58} cy={-8} r={20} fill={glass} />
      <Face x={58} y={-8} s={0.42} blush={tone("#FF9FB4", c, time)} />
      <circle cx={96} cy={2} r={9} fill={acc} />
      <ellipse cx={100} cy={2} rx={5} ry={prop} fill={mix("#FFFFFF", c.far, 0.3)} opacity={0.75} />
      {time === "night" ? (
        <>
          <circle cx={-98} cy={-54} r={16} fill={c.light} opacity={0.25 + 0.2 * Math.sin(t * 1.4)} />
          <circle cx={-98} cy={-54} r={5} fill={c.light} />
        </>
      ) : null}
    </g>
  );
};

const Airport: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const tower = mix(c.near, "#FFFFFF", 0.4);
  const asphalt = mix(c.ground, "#98A4BE", 0.42);
  const glass = time === "night" ? c.light : mix(c.skyBot, "#BFE0F5", 0.5);
  const px = loop(t * 38 + 380, 3300) - 640;
  const py = 200 + Math.sin(t * 0.3) * 10;
  // the controller in the tower waves when the plane flies near
  const near = 1 - smooth(Math.abs(px - 160) / 760);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <Plane c={c} t={t} time={time} x={px} y={py} />
      <path d={hills(700, 60, 420, 1.3 + t * 0.002)} fill={c.far} />
      <path d={hills(752, 40, 320, 0.5)} fill={c.mid} />
      {/* the hangar on the right, with a windsock beside it */}
      <path d="M1626 752 V690 Q1766 560 1906 690 V752 Z" fill={mix(c.accent, "#FFFFFF", 0.35)} />
      <path d="M1626 752 V690 Q1766 560 1906 690" fill="none" stroke="#FFFFFF" strokeWidth={8} opacity={0.5} />
      <rect x={1690} y={668} width={152} height={84} rx={14} fill={mix(c.near, "#9A8AA8", 0.25)} />
      <path d="M1690 700 H1842 M1690 726 H1842" stroke="#FFFFFF" strokeWidth={3} opacity={0.4} />
      {time === "night" ? <rect x={1690} y={668} width={152} height={84} rx={14} fill={c.light} opacity={0.25} /> : null}
      <rect x={1578} y={556} width={8} height={196} rx={4} fill={mix(c.mid, "#8A8AA8", 0.4)} />
      {Array.from({ length: 6 }, (_, i) => {
        const pts = [0, 1].map((j) => {
          const k = i + j;
          return { x: 1582 + k * 26, y: 570 + k * 3.4 + Math.sin(t * 0.9 - k * 0.7) * k * 2.6, h: 16 - k * 1.7 };
        });
        return <path key={i} d={`M${pt(pts[0].x, pts[0].y - pts[0].h)} L${pt(pts[1].x, pts[1].y - pts[1].h)} L${pt(pts[1].x, pts[1].y + pts[1].h)} L${pt(pts[0].x, pts[0].y + pts[0].h)} Z`} fill={i % 2 ? "#FFFFFF" : tone(c.accent, c, time)} />;
      })}
      {/* the runway with its edge lights that blink in turn along it */}
      <rect x={-10} y={748} width={W + 20} height={GROUND - 748 + 4} fill={asphalt} />
      <rect x={-10} y={748} width={W + 20} height={6} fill="#FFFFFF" opacity={0.55} />
      {Array.from({ length: 14 }, (_, i) => (
        <rect key={i} x={i * 150 + 20} y={GROUND - 36} width={84} height={9} rx={4.5} fill="#FFFFFF" opacity={0.7} />
      ))}
      {Array.from({ length: 20 }, (_, i) => {
        const on = bump(t * 1 - i * 0.45, 9, 0, 2.2);
        return (
          <g key={i}>
            {time === "night" ? <circle cx={i * 100 + 30} cy={745} r={20} fill={c.light} opacity={0.12 + 0.3 * on} /> : null}
            <circle cx={i * 100 + 30} cy={745} r={6} fill={time === "night" ? c.light : tone("#FFE9A0", c, time)} opacity={0.55 + 0.45 * on} />
          </g>
        );
      })}
      {/* the control tower on the left */}
      <path d="M116 752 L198 752 L190 464 L124 464 Z" fill={tower} />
      <path d="M130 752 L146 752 L140 464 L128 464 Z" fill="#FFFFFF" opacity={0.3} />
      <rect x={120} y={560} width={76} height={16} fill={tone(c.accent, c, time)} />
      <rect x={118} y={640} width={80} height={16} fill={tone(c.accent, c, time)} />
      <rect x={78} y={456} width={158} height={20} rx={10} fill={mix(tower, "#8A8AA8", 0.25)} />
      <path d="M92 456 L226 456 L212 384 L106 384 Z" fill={glass} />
      <path d="M142 456 L141 384 M176 456 L177 384" stroke={tower} strokeWidth={5} />
      <rect x={96} y={366} width={130} height={24} rx={12} fill={tone(c.accent, c, time)} />
      <rect x={157} y={316} width={6} height={54} rx={3} fill={mix(c.mid, "#8A8AA8", 0.4)} />
      <Lamp x={160} y={308} r={9} c={c} time={time} t={t} k={1} />
      {time === "night" ? <path d={`M160 308 L${400 + Math.sin(t * 0.5) * 120} 150 L${400 + Math.sin(t * 0.5) * 120} 300 Z`} fill={c.light} opacity={0.08} /> : null}
      <g>
        <rect x={146} y={438} width={28} height={22} rx={10} fill={tone("#FFC9D4", c, time)} />
        <circle cx={160} cy={424} r={14} fill={tone("#F8D2B8", c, time)} />
        <circle cx={155} cy={423} r={2} fill={INK} />
        <circle cx={166} cy={423} r={2} fill={INK} />
        <path d="M155 429 Q160.5 434 166 429" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        <path d={`M172 444 L${pt(190 + near * 6, 436 - near * 26 + Math.sin(t * 5) * 7 * near)}`} stroke={tone("#F8D2B8", c, time)} strokeWidth={6} strokeLinecap="round" />
      </g>
    </>
  );
};

/* ---------- harbor ---------- */
const Gull: React.FC<{ x: number; y: number; flap: number; s?: number; wing: string }> = ({ x, y, flap, s = 1, wing }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`}>
    <path d={`M0 0 Q${-24} ${(-28 * flap).toFixed(1)} ${-50} ${(-8 * flap + 4).toFixed(1)} M0 0 Q${24} ${(-28 * flap).toFixed(1)} ${50} ${(-8 * flap + 4).toFixed(1)}`} fill="none" stroke={wing} strokeWidth={9} strokeLinecap="round" />
    <ellipse cx={0} cy={2} rx={18} ry={9} fill="#FFFFFF" />
    <circle cx={16} cy={-2} r={8} fill="#FFFFFF" />
    <path d="M22 -1 L32 2 L22 4 Z" fill="#FFB85A" />
    <circle cx={18} cy={-4} r={1.8} fill={INK} />
  </g>
);

const Harbor: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const water = c.mid;
  const wood = mix(c.near, "#C9A27A", 0.35);
  const woodDark = mix(wood, "#7A5A5A", 0.3);
  const crane = tone(c.accent, c, time);
  const craneLite = mix(crane, "#FFFFFF", 0.45);
  const wing = mix("#FFFFFF", "#8FA2C8", 0.7);
  const bob = (k: number, amp: number) => Math.sin(t * 0.5 + k * 1.7) * amp;
  // the container hangs from a trolley and swings and lifts gently; a gull rides on top of it
  const L = 160 + 50 * (0.5 + 0.5 * Math.sin(t * 0.3));
  const ang = Math.sin(t * 0.5) * 0.06;
  const hx = 1600;
  const hy = 446;
  const cx = hx + Math.sin(ang) * L;
  const cy = hy + Math.cos(ang) * L;
  const box = tone("#7FCFC0", c, time);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(650, 40, 420, 2.1)} fill={c.far} />
      <rect x={0} y={668} width={W} height={GROUND - 668 + 4} fill={water} />
      <rect x={0} y={668} width={W} height={8} fill="#FFFFFF" opacity={0.4} />
      {[0, 1, 2, 3].map((r) => {
        let d = "";
        for (let x = -40; x <= W + 40; x += 40) d += `${x === -40 ? "M" : "L"}${x} ${(700 + r * 28 + Math.sin(x / 90 - t * 0.5 + r * 1.9) * 4).toFixed(1)} `;
        return <path key={r} d={d} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.4 - r * 0.06} />;
      })}
      {/* a far-away sailboat */}
      <g transform={`translate(${(1180 + Math.sin(t * 0.08) * 30).toFixed(1)} 694)`} opacity={0.85}>
        <path d="M-4 0 V-44 L30 -4 Z" fill="#FFFFFF" />
        <path d="M-6 0 V-34 L-30 -2 Z" fill="#FFFFFF" opacity={0.8} />
        <path d="M-34 4 H36 L26 16 H-24 Z" fill={tone("#F6A8A0", c, time)} />
      </g>
      {/* the pier on the left, on piles, with two bollards */}
      {[30, 130, 230, 330, 420].map((x) => (
        <rect key={x} x={x - 11} y={758} width={22} height={GROUND - 758 + 6} rx={8} fill={woodDark} />
      ))}
      <rect x={-12} y={730} width={462} height={34} rx={14} fill={woodDark} />
      <rect x={-12} y={724} width={462} height={30} rx={14} fill={wood} />
      <path d="M40 726 V752 M120 726 V752 M200 726 V752 M280 726 V752 M360 726 V752" stroke={woodDark} strokeWidth={3} opacity={0.5} />
      <rect x={-12} y={727} width={462} height={7} rx={3.5} fill="#FFFFFF" opacity={0.3} />
      {[90, 330].map((x) => (
        <g key={x}>
          <rect x={x - 16} y={696} width={32} height={34} rx={12} fill={woodDark} />
          <ellipse cx={x} cy={697} rx={20} ry={9} fill={mix(woodDark, "#FFFFFF", 0.25)} />
        </g>
      ))}
      <rect x={394} y={590} width={9} height={140} rx={4} fill={mix(c.mid, "#8A8AA8", 0.45)} />
      <Lamp x={398} y={580} r={15} c={c} time={time} t={t} k={2} />
      {/* a little tugboat tied to the pier, puffing */}
      <g transform={`translate(560 ${(750 + bob(0, 4)).toFixed(1)}) rotate(${(bob(0.5, 2.4)).toFixed(2)})`}>
        <path d="M-84 -8 H86 Q80 34 54 38 H-52 Q-78 34 -84 -8 Z" fill={crane} />
        <path d="M-82 4 H84" stroke="#FFFFFF" strokeWidth={8} opacity={0.8} />
        <rect x={-40} y={-56} width={74} height={50} rx={14} fill={mix("#FFFFFF", c.far, 0.1)} />
        <circle cx={-18} cy={-32} r={11} fill={time === "night" ? c.light : mix(c.skyBot, "#BFE0F5", 0.5)} />
        <circle cx={10} cy={-32} r={11} fill={time === "night" ? c.light : mix(c.skyBot, "#BFE0F5", 0.5)} />
        <rect x={42} y={-52} width={22} height={46} rx={8} fill={mix(crane, "#FFFFFF", 0.1)} />
        <rect x={38} y={-62} width={30} height={14} rx={7} fill={woodDark} />
      </g>
      {[0, 1, 2].map((k) => (
        <Puff key={k} x={620} y={668 + bob(0, 4)} age={loop(t * 0.8 + k * 1.1, 3.3) / 3.3} r={13} fill={mix("#FFFFFF", "#B8C4DC", 0.45)} wind={46} />
      ))}
      <path d={`M${pt(330, 700)} Q${pt(450, 752 + bob(0, 2))} ${pt(500, 728)}`} fill="none" stroke={mix(wood, "#FFFFFF", 0.3)} strokeWidth={3} />
      {/* a buoy that bobs */}
      <g transform={`translate(690 ${(772 + bob(2, 5)).toFixed(1)}) rotate(${(bob(1, 5)).toFixed(2)})`}>
        <ellipse cx={0} cy={8} rx={26} ry={7} fill="#FFFFFF" opacity={0.4} />
        <path d="M-22 4 A22 22 0 0 1 22 4 Z" fill={crane} />
        <path d="M-22 4 A22 22 0 0 0 22 4 Z" fill="#FFFFFF" />
        <path d="M-12 -14 A22 22 0 0 1 12 -14 L9 -2 H-9 Z" fill="#FFFFFF" opacity={0.7} />
        <rect x={-3} y={-34} width={6} height={20} rx={3} fill={mix(wood, "#FFFFFF", 0.2)} />
        <Lamp x={0} y={-38} r={7} c={c} time={time} t={t} k={3} />
      </g>
      {/* the quay and the harbour crane on the right */}
      <rect x={1470} y={742} width={460} height={GROUND - 742 + 4} fill={mix(c.near, c.ground, 0.4)} />
      <rect x={1470} y={742} width={460} height={8} fill="#FFFFFF" opacity={0.35} />
      {[1750, 1874].map((x) => (
        <rect key={x} x={x - 12} y={446} width={24} height={GROUND - 446} rx={9} fill={crane} />
      ))}
      <path d={`M1738 ${GROUND - 30} L1862 480 M1862 ${GROUND - 30} L1738 480`} stroke={craneLite} strokeWidth={9} strokeLinecap="round" />
      <path d="M1738 560 H1862 M1738 660 H1862" stroke={craneLite} strokeWidth={9} strokeLinecap="round" />
      <rect x={1520} y={426} width={400} height={30} rx={14} fill={crane} />
      <rect x={1528} y={431} width={384} height={8} rx={4} fill="#FFFFFF" opacity={0.4} />
      <rect x={1836} y={372} width={68} height={58} rx={16} fill={craneLite} />
      <rect x={1848} y={382} width={32} height={26} rx={8} fill={time === "night" ? c.light : mix(c.skyBot, "#BFE0F5", 0.5)} />
      <rect x={hx - 24} y={444} width={48} height={14} rx={7} fill={woodDark} />
      <path d={`M${hx - 14} 456 L${pt(cx - 40, cy + 2)} M${hx + 14} 456 L${pt(cx + 40, cy + 2)}`} stroke={mix(c.far, "#7A6A88", 0.6)} strokeWidth={3} />
      <g transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(ang * 57.3).toFixed(2)})`}>
        <rect x={-62} y={0} width={124} height={78} rx={12} fill={box} />
        {[-44, -22, 0, 22, 44].map((x) => (
          <rect key={x} x={x - 3} y={10} width={6} height={58} rx={3} fill="#FFFFFF" opacity={0.4} />
        ))}
        <rect x={-62} y={0} width={124} height={10} rx={5} fill="#FFFFFF" opacity={0.35} />
        {time !== "night" ? <Gull x={-4 + Math.sin(t * 0.7) * 1.5} y={-10} flap={0.1} s={1.1} wing={wing} /> : null}
      </g>
      {/* two boxes on the quay */}
      {[
        [1600, tone(PASTELS[0], c, time)],
        [1700, tone(PASTELS[2], c, time)],
      ].map(([x, f], k) => (
        <g key={k}>
          <rect x={(x as number) - 46} y={GROUND - 64} width={92} height={66} rx={10} fill={f as string} />
          <rect x={(x as number) - 46} y={GROUND - 64} width={92} height={9} rx={4.5} fill="#FFFFFF" opacity={0.35} />
          {[-28, -10, 8, 26].map((o) => (
            <rect key={o} x={(x as number) + o - 2.5} y={GROUND - 52} width={5} height={46} rx={2.5} fill="#FFFFFF" opacity={0.35} />
          ))}
        </g>
      ))}
      {time === "night" ? <Lamp x={1872} y={366} r={9} c={c} time={time} t={t} k={4} /> : null}
      {/* gulls gliding across */}
      {time !== "night"
        ? [0, 1, 2].map((k) => (
            <Gull key={k} x={drift(k * 900 + 200, t, 7, 2700)} y={290 + k * 46 + Math.sin(t * 0.5 + k * 2) * 12} flap={0.2 + 0.8 * (0.5 + 0.5 * Math.sin(t * 3 + k * 2))} s={1.6 - k * 0.2} wing={wing} />
          ))
        : null}
    </>
  );
};

/* ---------- construction ---------- */
const Cone: React.FC<{ x: number; t: number; k: number; fill: string }> = ({ x, t, k, fill }) => {
  // a wobble that runs along the row of cones, with a little squash
  const w = bump(t * 1, 10, -k * 0.7, 2.2);
  const rot = Math.sin(t * 2.4 - k * 1.1) * 7 * w;
  return (
    <g transform={`translate(${x} ${GROUND + 2}) rotate(${rot.toFixed(2)}) scale(${(1 + 0.06 * w).toFixed(3)} ${(1 - 0.08 * w).toFixed(3)})`}>
      <ellipse cx={0} cy={0} rx={36} ry={8} fill={INK} opacity={0.1} />
      <rect x={-34} y={-12} width={68} height={14} rx={7} fill={mix(fill, "#7A5A6A", 0.25)} />
      <path d="M-24 -10 L-9 -86 Q0 -94 9 -86 L24 -10 Z" fill={fill} stroke={fill} strokeWidth={6} strokeLinejoin="round" />
      <path d="M-18 -38 H18 L14 -56 H-14 Z" fill="#FFFFFF" />
      <path d="M-13 -80 L-9 -62" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.5} />
    </g>
  );
};

const Construction: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const yellow = tone(c.near, c, time);
  const yellowDark = mix(yellow, "#C28A4A", 0.3);
  const steel = mix("#FFFFFF", c.mid, 0.3);
  const glass = time === "night" ? c.light : mix(c.skyBot, "#BFE0F5", 0.5);
  const brickA = tone("#F4B79E", c, time);
  const brickB = tone("#F8CDB4", c, time);
  const wood = mix(c.near, "#C9A27A", 0.4);
  const track = mix(c.near, "#8A7A8A", 0.5);
  // the digger: boom, stick and bucket move together in a slow dig-and-lift
  const ph = (t / 14) * Math.PI * 2;
  const a1 = 44 + 9 * Math.sin(ph);
  const a2 = a1 - 56 - 26 * Math.sin(ph + 0.6);
  const a3 = a2 - 62 + 50 * Math.sin(ph + 1.6);
  const dir = (a: number): [number, number] => [-Math.cos((a * Math.PI) / 180), -Math.sin((a * Math.PI) / 180)];
  const P0: [number, number] = [1690, GROUND - 104];
  const d1 = dir(a1);
  const P1: [number, number] = [P0[0] + d1[0] * 136, P0[1] + d1[1] * 136];
  const d2 = dir(a2);
  const P2: [number, number] = [P1[0] + d2[0] * 104, P1[1] + d2[1] * 104];
  const rot3 = Math.atan2(dir(a3)[1], dir(a3)[0]) * (180 / Math.PI);
  // the tower crane's hook swings with its load
  const L = 130 + 60 * (0.5 + 0.5 * Math.sin(t * 0.25 + 1));
  const ang = Math.sin(t * 0.45) * 0.07;
  const tx = 1560;
  const lx = tx + Math.sin(ang) * L;
  const ly = 244 + Math.cos(ang) * L;
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(690, 70, 400, 1.6 + t * 0.003)} fill={c.far} />
      <path d={hills(758, 50, 310, 0.3)} fill={c.mid} />
      {/* the house going up on the left: brick walls, a roof frame, scaffolding and a flag at the top */}
      <rect x={34} y={GROUND - 12} width={282} height={14} rx={6} fill={mix(c.ground, "#9A9AB0", 0.3)} />
      {Array.from({ length: 7 }, (_, r) =>
        Array.from({ length: 6 }, (_, i) => {
          const x = 44 + i * 46 - (r % 2) * 23;
          if (x < 40 || x > 270) return null;
          if (r > 1 && r < 5 && x > 112 && x < 200) return null;
          return <rect key={`${r}-${i}`} x={x} y={GROUND - 12 - 24 * (r + 1)} width={44} height={22} rx={6} fill={(i + r) % 3 ? brickA : brickB} />;
        }),
      )}
      <rect x={112} y={GROUND - 12 - 24 * 5} width={88} height={6} rx={3} fill={wood} />
      <path d={`M46 ${GROUND - 180} L170 ${GROUND - 300} L294 ${GROUND - 180}`} fill="none" stroke={wood} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M110 ${GROUND - 180} L170 ${GROUND - 240} L230 ${GROUND - 180} M170 ${GROUND - 300} V${GROUND - 180}`} fill="none" stroke={wood} strokeWidth={8} strokeLinecap="round" opacity={0.85} />
      <rect x={170 - 2} y={GROUND - 366} width={5} height={70} rx={2.5} fill={mix(c.mid, "#8A7A98", 0.4)} />
      <Flag x={174} y={GROUND - 366} t={t} k={1} fill={tone(PASTELS[0], c, time)} w={64} />
      {[24, 322].map((x) => (
        <rect key={x} x={x - 5} y={GROUND - 230} width={10} height={232} rx={5} fill={steel} />
      ))}
      <rect x={14} y={GROUND - 150} width={64} height={11} rx={5} fill={wood} />
      <rect x={290} y={GROUND - 150} width={64} height={11} rx={5} fill={wood} />
      {/* a string of work lights over the house, lit at night */}
      {[60, 110, 230, 290].map((x, k) => (
        <Lamp key={x} x={x} y={GROUND - 188 - (k % 2) * 4} r={7} c={c} time={time} t={t} k={k} />
      ))}
      {/* the row of cones */}
      {[372, 432, 492].map((x, k) => (
        <Cone key={x} x={x} t={t} k={k} fill={tone(c.accent, c, time)} />
      ))}
      {/* a heap of earth and the digger */}
      <ellipse cx={1520} cy={GROUND} rx={130} ry={50} fill={mix(c.mid, "#B88A60", 0.4)} />
      <ellipse cx={1500} cy={GROUND - 20} rx={70} ry={20} fill="#FFFFFF" opacity={0.18} />
      <g>
        <rect x={1592} y={GROUND - 48} width={206} height={50} rx={24} fill={track} />
        {[1622, 1668, 1722, 1768].map((x) => (
          <circle key={x} cx={x} cy={GROUND - 23} r={14} fill={mix(track, "#FFFFFF", 0.35)} />
        ))}
        <rect x={1606} y={GROUND - 142} width={170} height={98} rx={22} fill={yellow} />
        <rect x={1618} y={GROUND - 134} width={120} height={12} rx={6} fill="#FFFFFF" opacity={0.4} />
        <rect x={1750} y={GROUND - 128} width={52} height={84} rx={18} fill={yellowDark} />
        <rect x={1664} y={GROUND - 212} width={96} height={76} rx={20} fill={yellow} />
        <rect x={1674} y={GROUND - 202} width={76} height={56} rx={14} fill={glass} />
        <Face x={1712} y={GROUND - 174} s={0.5} blink={bump(t, 10, 4, 0.4)} blush={tone("#FF9FB4", c, time)} />
        <path d={`M${pt(P0[0], P0[1])} L${pt(P1[0], P1[1])}`} stroke={yellowDark} strokeWidth={30} strokeLinecap="round" />
        <path d={`M${pt(P0[0], P0[1])} L${pt(P1[0], P1[1])}`} stroke={yellow} strokeWidth={22} strokeLinecap="round" />
        <path d={`M${pt(P1[0], P1[1])} L${pt(P2[0], P2[1])}`} stroke={yellowDark} strokeWidth={22} strokeLinecap="round" />
        <path d={`M${pt(P1[0], P1[1])} L${pt(P2[0], P2[1])}`} stroke={yellow} strokeWidth={15} strokeLinecap="round" />
        <circle cx={P0[0]} cy={P0[1]} r={12} fill={yellowDark} />
        <circle cx={P1[0]} cy={P1[1]} r={11} fill={yellowDark} />
        <g transform={`translate(${P2[0].toFixed(1)} ${P2[1].toFixed(1)}) rotate(${rot3.toFixed(1)})`}>
          <path d="M0 -14 L48 -26 Q64 0 48 26 L0 14 Z" fill={yellowDark} stroke={yellowDark} strokeWidth={6} strokeLinejoin="round" />
          <path d="M6 -8 L42 -17" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.4} />
          <circle cx={0} cy={0} r={9} fill={mix(yellowDark, "#FFFFFF", 0.2)} />
        </g>
      </g>
      {/* the tower crane at the right edge */}
      <rect x={1862} y={246} width={38} height={GROUND - 246} fill={steel} opacity={0.4} />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M1862 ${246 + i * 72} L1900 ${246 + (i + 1) * 72} M1900 ${246 + i * 72} L1862 ${246 + (i + 1) * 72}`} stroke={steel} strokeWidth={6} />
      ))}
      <rect x={1858} y={246} width={6} height={GROUND - 246} rx={3} fill={steel} />
      <rect x={1898} y={246} width={6} height={GROUND - 246} rx={3} fill={steel} />
      <path d="M1862 232 L1881 170 L1900 232 Z" fill={yellow} stroke={yellow} strokeWidth={8} strokeLinejoin="round" />
      <rect x={1440} y={222} width={520} height={26} rx={12} fill={yellow} />
      <rect x={1450} y={226} width={500} height={7} rx={3.5} fill="#FFFFFF" opacity={0.4} />
      <path d={`M1470 248 L1500 222 L1530 248 L1560 222 L1590 248 L1620 222 L1650 248 L1680 222 L1710 248 L1740 222 L1770 248 L1800 222 L1830 248`} fill="none" stroke={yellowDark} strokeWidth={4} opacity={0.5} />
      <rect x={1914} y={216} width={60} height={50} rx={10} fill={yellowDark} />
      <rect x={1826} y={250} width={44} height={42} rx={12} fill={yellowDark} />
      <rect x={1832} y={256} width={26} height={22} rx={7} fill={glass} />
      <Lamp x={1881} y={158} r={9} c={c} time={time} t={t} k={3} />
      <rect x={tx - 14} y={248} width={28} height={12} rx={6} fill={yellowDark} />
      <path d={`M${tx} 258 L${pt(lx, ly)}`} stroke={mix(c.far, "#7A6A88", 0.6)} strokeWidth={3} />
      <g transform={`translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${(ang * 57.3).toFixed(2)})`}>
        <path d="M-5 -2 q5 -12 10 0" fill="none" stroke={yellowDark} strokeWidth={4} />
        <rect x={-46} y={6} width={92} height={30} rx={10} fill={wood} />
        <rect x={-46} y={6} width={92} height={7} rx={3.5} fill="#FFFFFF" opacity={0.35} />
        {[-26, -8, 10, 28].map((x) => (
          <rect key={x} x={x - 3} y={14} width={6} height={18} rx={3} fill={mix(wood, "#7A5A5A", 0.3)} />
        ))}
      </g>
    </>
  );
};

export const TOWN1_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  zoo: Zoo,
  stadium: Stadium,
  station: Station,
  airport: Airport,
  harbor: Harbor,
  construction: Construction,
};
