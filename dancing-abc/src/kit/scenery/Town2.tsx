// Six shared places (market, raceTrack, village, lighthouse, camp, pirate), drawn the same way as More.tsx: a sky, soft
// layers, a few things at the left and right sides, a calm middle (x 250 to 1670, from y 300 down) and the plain floor
// that SharedScenery paints from GROUND down. Everything is a pure function of the beat t, and every colour comes from
// the Look (colors.ts), so sunset and night re-colour each place by themselves; the lights that come on at night use c.light.
//  - market: two striped-awning stalls with fruit crates, a string of swaying bunting, little far-off houses; a cheeky
//    orange hops (squash, stretch, wobble) on the left counter, lamps and bulbs light up at night.
//  - raceTrack: a pale ribbon of track with two toy cars passing each other (exhaust puffs on the beat), a grandstand
//    whose crowd does a slow wave, a finish arch with a checkered banner and a little flag-waver; floodlights at night.
//  - village: red-roofed houses with smoking chimneys (a puff on every beat), a picket fence, a winding path and a
//    dog wagging its tail; the windows light up at night.
//  - lighthouse: a red and white striped tower on a rock, a gently rolling sea, a sailboat, gulls and a waving crab;
//    at night the lamp sweeps a soft beam over the water.
//  - camp: two tents, a dancing campfire whose sparks float up, a pine forest, a sleepy owl, and a sky full of stars at night.
//  - pirate: a big ship rocking on the sea with billowing sails and a smiling flag, a small island with a palm and a
//    treasure chest whose lid pops open with a sparkle every few beats.
import React from "react";
import { random } from "remotion";
import { H, W } from "../stage";
import { mix } from "../theme";
import type { TimeOfDay } from "../places";
import type { Look } from "./colors";
import { drift, Flag, Glow, GROUND, hills, loop, PASTELS, SkyM, Stars, twinkle, type P } from "./parts";
import type { SharedPlace } from "./places";

/* ---------- small helpers shared by the places ---------- */
const INK = "#4A4060";
const fr = (v: number) => v - Math.floor(v);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const u = clamp01(v);
  return u * u * (3 - 2 * u);
};
/** ease out with a little overshoot, 0 to 1 */
const back = (v: number) => {
  const u = clamp01(v) - 1;
  return 1 + 2.70158 * u * u * u + 1.70158 * u * u;
};
const lamp = (c: Look, time: TimeOfDay) => (time === "night" ? c.light : time === "sunset" ? mix(c.light, "#FFFFFF", 0.3) : mix("#FFFFFF", c.skyBot, 0.45));

const Face: React.FC<{ x: number; y: number; s?: number; blink?: number }> = ({ x, y, s = 1, blink = 1 }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`}>
    <ellipse cx={-8} cy={0} rx={2.7} ry={2.7 * blink} fill={INK} />
    <ellipse cx={8} cy={0} rx={2.7} ry={2.7 * blink} fill={INK} />
    <circle cx={-14} cy={6} r={4} fill="#FF9FB2" opacity={0.5} />
    <circle cx={14} cy={6} r={4} fill="#FF9FB2" opacity={0.5} />
    <path d="M-5 5 Q0 11 5 5" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
  </g>
);
const Star4: React.FC<{ x: number; y: number; r: number; fill: string; opacity?: number }> = ({ x, y, r, fill, opacity = 1 }) => (
  <path d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`} fill={fill} opacity={opacity} />
);
/** a soft glow of light: a wide faint disc and a tighter one */
const Halo: React.FC<{ x: number; y: number; r: number; color: string; o: number }> = ({ x, y, r, color, o }) => (
  <>
    <circle cx={x} cy={y} r={r * 2.1} fill={color} opacity={o * 0.35} />
    <circle cx={x} cy={y} r={r} fill={color} opacity={o} />
  </>
);
const Shade: React.FC<{ x: number; y: number; rx: number; ry?: number }> = ({ x, y, rx, ry = rx * 0.12 }) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={INK} opacity={0.08} />;
/** a flag-like bird flapping on the spot; used by the sea places */
const Gull: React.FC<{ x: number; y: number; t: number; k: number; s?: number; color: string }> = ({ x, y, t, k, s = 1, color }) => {
  const f = 12 + Math.sin(t * 2.2 + k * 1.7) * 8;
  return <path d={`M${x - 30 * s} ${y - f * s} Q${x - 12 * s} ${y - 6 * s} ${x} ${y} Q${x + 12 * s} ${y - 6 * s} ${x + 30 * s} ${y - f * s}`} fill="none" stroke={color} strokeWidth={5 * s} strokeLinecap="round" strokeLinejoin="round" />;
};

/** layers of sea, back to front, from the horizon (top) to the floor (bottom); each layer rolls its own way */
const Sea: React.FC<{ c: Look; t: number; top: number; bottom: number; n: number; time: TimeOfDay; seed: string }> = ({ c, t, top, bottom, n, time, seed }) => {
  const line = (y0: number, amp: number, len: number, ph: number) => {
    let d = "";
    for (let x = -40; x <= W + 40; x += 30) d += `${x === -40 ? "M" : "L"}${x} ${(y0 + Math.sin(x / len + ph) * amp).toFixed(1)} `;
    return d;
  };
  const glint = time === "night" ? c.light : "#FFFFFF";
  return (
    <>
      {Array.from({ length: n }, (_, r) => {
        const u = r / (n - 1);
        const y0 = lerp(top, bottom - 50, Math.pow(u, 1.25));
        const d = line(y0, 3 + r * 2.2, 80 + r * 40, t * (0.5 + 0.06 * r) * (r % 2 ? 1 : -1) + r * 1.7);
        return (
          <g key={r}>
            <path d={`${d} L${W + 40} ${H} L-40 ${H} Z`} fill={mix(c.far, c.mid, u)} />
            {r > 0 ? <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={3 + r * 0.8} strokeLinecap="round" strokeLinejoin="round" opacity={0.28 + r * 0.05} /> : null}
          </g>
        );
      })}
      {Array.from({ length: 16 }, (_, k) => {
        const x = random(`${seed}gx${k}`) * W;
        const y = lerp(top + 14, bottom - 40, random(`${seed}gy${k}`));
        const w = 18 + random(`${seed}gw${k}`) * 30;
        return <path key={k} d={`M${x - w / 2} ${y} h${w}`} stroke={glint} strokeWidth={4} strokeLinecap="round" opacity={twinkle(t, k, 0.8) * (time === "night" ? 0.5 : 0.55)} />;
      })}
    </>
  );
};

/* ---------- market ---------- */
const FRUIT = ["#F59A9A", "#FFB766", "#FFE27A", "#B8E08A", "#C4A6EC"];
const Fruit: React.FC<{ x: number; y: number; r: number; fill: string; leaf?: string }> = ({ x, y, r, fill, leaf }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={fill} />
    <circle cx={x + r * 0.2} cy={y + r * 0.3} r={r * 0.7} fill={mix(fill, "#C98A8A", 0.18)} opacity={0.35} />
    <circle cx={x - r * 0.38} cy={y - r * 0.36} r={r * 0.26} fill="#FFFFFF" opacity={0.55} />
    {leaf ? <path d={`M${x} ${y - r} q${r * 0.5} ${-r * 0.7} ${r * 0.95} ${-r * 0.3} q${-r * 0.4} ${r * 0.65} ${-r * 0.95} ${r * 0.3}Z`} fill={leaf} /> : null}
  </g>
);
/** a wooden crate with a heap of fruit; fruit of the given colour indexes */
const Crate: React.FC<{ x: number; y: number; w: number; wood: string; kinds: number[]; leaf: string }> = ({ x, y, w, wood, kinds, leaf }) => {
  const r = w / 7.5;
  return (
    <g>
      <Shade x={x + w / 2} y={y + 2} rx={w * 0.55} />
      {[0, 1, 2, 3, 4, 5, 6].map((k) => (
        <Fruit key={`b${k}`} x={x + r + k * ((w - 2 * r) / 6)} y={y - 34} r={r} fill={FRUIT[kinds[k % kinds.length]]} />
      ))}
      {[0, 1, 2, 3, 4].map((k) => (
        <Fruit key={`t${k}`} x={x + r * 2.2 + k * ((w - 4.4 * r) / 4)} y={y - 34 - r * 1.35} r={r} fill={FRUIT[kinds[(k + 1) % kinds.length]]} leaf={k % 2 ? leaf : undefined} />
      ))}
      <rect x={x} y={y - 38} width={w} height={40} rx={8} fill={wood} />
      <rect x={x} y={y - 38} width={w} height={11} rx={5} fill="#FFFFFF" opacity={0.25} />
      <path d={`M${x + 6} ${y - 18} H${x + w - 6}`} stroke={mix(wood, INK, 0.2)} strokeWidth={3} strokeLinecap="round" opacity={0.5} />
    </g>
  );
};
/** the striped canvas roof of a stall; its scalloped edge sways a little */
const Awning: React.FC<{ x0: number; x1: number; y0: number; y1: number; n: number; a: string; b: string; t: number; k: number }> = ({ x0, x1, y0, y1, n, a, b, t, k }) => {
  const inset = (x1 - x0) * 0.07;
  const sw = (x1 - x0) / n;
  const tw = (x1 - x0 - 2 * inset) / n;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const xa = x0 + i * sw;
        const ta = x0 + inset + i * tw;
        const fill = i % 2 ? b : a;
        const bob = Math.sin(t * 1.0 + i * 0.9 + k) * 3.5;
        return (
          <g key={i}>
            <path d={`M${ta} ${y0} L${ta + tw} ${y0} L${xa + sw} ${y1} L${xa} ${y1} Z`} fill={fill} />
            <circle cx={xa + sw / 2} cy={y1 + bob * 0.4} r={sw / 2} fill={fill} />
            <circle cx={xa + sw / 2} cy={y1 + bob * 0.4 + 2} r={sw / 2 - 5} fill="#FFFFFF" opacity={0.12} />
          </g>
        );
      })}
      <path d={`M${x0 + inset} ${y0 + 6} H${x1 - inset}`} stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" opacity={0.35} />
    </g>
  );
};
const Stall: React.FC<{ x: number; w: number; c: Look; t: number; time: TimeOfDay; a: string; b: string; k: number; hopper?: boolean; kinds: number[][] }> = ({ x, w, c, t, time, a, b, k, hopper, kinds }) => {
  const wood = mix("#E6C29A", c.far, 0.3);
  const y0 = GROUND - 380;
  const y1 = GROUND - 290;
  const top = GROUND - 116;
  const post = mix(wood, INK, 0.12);
  const cw = (w - 60) / 3;
  // the hopping orange: waits, squashes, springs up, lands with a wobble
  const ph = fr(t / 4);
  let hy = 0;
  let sx = 1;
  let sy = 1;
  if (ph < 0.14) {
    const u = ph / 0.14;
    sy = 1 - 0.2 * smooth(u);
    sx = 1 + 0.12 * smooth(u);
  } else if (ph < 0.5) {
    const u = (ph - 0.14) / 0.36;
    hy = -80 * 4 * u * (1 - u);
    sy = 1 + 0.14 * Math.sin(u * Math.PI);
    sx = 1 - 0.07 * Math.sin(u * Math.PI);
  } else if (ph < 0.8) {
    const u = (ph - 0.5) / 0.3;
    const e = Math.exp(-5 * u) * Math.sin(u * 22);
    sy = 1 - 0.18 * e;
    sx = 1 + 0.12 * e;
  }
  return (
    <g>
      <rect x={x + 8} y={y1} width={w - 16} height={GROUND - y1} fill={mix(c.far, "#FFFFFF", 0.35)} />
      <rect x={x + 8} y={y1} width={w - 16} height={30} fill={INK} opacity={0.07} />
      <rect x={x} y={y0} width={14} height={GROUND - y0} rx={7} fill={post} />
      <rect x={x + w - 14} y={y0} width={14} height={GROUND - y0} rx={7} fill={post} />
      {hopper ? (
        <g>
          <Shade x={x + w / 2} y={top + 2} rx={34} />
          <g transform={`translate(${x + w / 2} ${top - 28 + hy}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(0 28)`}>
            <g transform="translate(0 -28)">
              <circle r={30} fill="#FFB766" />
              <circle cx={7} cy={9} r={22} fill="#F59A60" opacity={0.3} />
              <circle cx={-12} cy={-12} r={7} fill="#FFFFFF" opacity={0.55} />
              <path d="M0 -30 q10 -18 24 -12 q-6 14 -24 12Z" fill="#9FD08A" />
              <Face x={0} y={2} s={1.15} />
            </g>
          </g>
        </g>
      ) : null}
      <Crate x={x + 14} y={top} w={cw} wood={wood} kinds={kinds[0]} leaf="#9FD08A" />
      <Crate x={x + w - 14 - cw} y={top} w={cw} wood={wood} kinds={kinds[1]} leaf="#9FD08A" />
      <rect x={x - 6} y={top} width={w + 12} height={GROUND - top} rx={12} fill={wood} />
      <rect x={x - 6} y={top} width={w + 12} height={22} rx={11} fill={a} />
      <rect x={x - 6} y={top + 2} width={w + 12} height={8} rx={4} fill="#FFFFFF" opacity={0.3} />
      {[0.25, 0.5, 0.75].map((u) => (
        <path key={u} d={`M${x + w * u} ${top + 34} V${GROUND - 10}`} stroke={mix(wood, INK, 0.18)} strokeWidth={4} strokeLinecap="round" opacity={0.45} />
      ))}
      <Awning x0={x - 14} x1={x + w + 14} y0={y0} y1={y1} n={7} a={a} b={b} t={t} k={k} />
      {time !== "day" ? (
        <g>
          <path d={`M${x + w / 2} ${y1 + 10} V${y1 + 44}`} stroke={INK} strokeWidth={3} opacity={0.4} />
          <Halo x={x + w / 2} y={y1 + 56} r={16} color={c.light} o={time === "night" ? 0.9 : 0.5} />
          <circle cx={x + w / 2} cy={y1 + 56} r={10} fill={c.light} />
        </g>
      ) : null}
    </g>
  );
};
/** a string of pennants hanging in a curve from (x0,y0) to (x1,y1), swaying; bulbs between them at night */
const Bunting: React.FC<{ x0: number; y0: number; x1: number; y1: number; sag: number; n: number; t: number; k: number; colors: string[]; c: Look; time: TimeOfDay }> = ({ x0, y0, x1, y1, sag, n, t, k, colors, c, time }) => {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2 + sag * 2;
  const at = (u: number) => [(1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * cx + u * u * x1, (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * cy + u * u * y1];
  return (
    <g>
      <path d={`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`} fill="none" stroke={mix(c.far, INK, 0.35)} strokeWidth={4} strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => {
        const [px, py] = at((i + 0.5) / n);
        const sway = Math.sin(t * 1.2 + i * 0.7 + k) * 7;
        return (
          <g key={i} transform={`rotate(${sway.toFixed(2)} ${px.toFixed(1)} ${py.toFixed(1)})`}>
            <path d={`M${px - 20} ${py} L${px + 20} ${py} L${px} ${py + 46} Z`} fill={colors[i % colors.length]} stroke={colors[i % colors.length]} strokeWidth={6} strokeLinejoin="round" />
            <path d={`M${px - 14} ${py + 4} L${px + 2} ${py + 4} L${px - 6} ${py + 20} Z`} fill="#FFFFFF" opacity={0.35} />
          </g>
        );
      })}
      {time !== "day"
        ? Array.from({ length: n }, (_, i) => {
            const [px, py] = at(i / n);
            return <Halo key={`l${i}`} x={px} y={py + 8} r={7} color={c.light} o={twinkle(t, i + k, 0.9) * (time === "night" ? 0.95 : 0.5)} />;
          })
        : null}
    </g>
  );
};

const Market: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const stripeA = c.accent;
  const stripeB = mix(c.near, "#8FD0D8", 0.45);
  const win = lamp(c, time);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(705, 55, 400, 1.2)} fill={c.far} />
      {/* little houses far away */}
      {Array.from({ length: 13 }, (_, k) => {
        const w = 90 + random(`mkw${k}`) * 40;
        const h = 60 + random(`mkh${k}`) * 50;
        const x = k * 150 + random(`mkx${k}`) * 40;
        const base = 760;
        return (
          <g key={k}>
            <rect x={x} y={base - h} width={w} height={h} rx={8} fill={mix(c.far, "#FFFFFF", 0.35)} />
            <path d={`M${x - 8} ${base - h + 4} L${x + w / 2} ${base - h - 38} L${x + w + 8} ${base - h + 4} Z`} fill={mix(c.accent, c.far, 0.55)} stroke={mix(c.accent, c.far, 0.55)} strokeWidth={8} strokeLinejoin="round" />
            <rect x={x + w * 0.2} y={base - h * 0.62} width={18} height={22} rx={5} fill={win} />
            <rect x={x + w * 0.6} y={base - h * 0.62} width={18} height={22} rx={5} fill={win} />
          </g>
        );
      })}
      <path d={hills(790, 34, 300, 2.4)} fill={c.mid} />
      {/* two smaller stalls far back, between the near ones */}
      {[
        [470, 0],
        [1450, 1],
      ].map(([cx, k]) => (
        <g key={`far${k}`} opacity={0.8} transform={`translate(${cx} 770) scale(0.42) translate(${-(cx as number)} ${-GROUND})`}>
          <Stall x={(cx as number) - 150} w={300} c={c} t={t} time={time} a={k ? stripeB : stripeA} b="#FFFFFF" k={(k as number) + 2} kinds={[[0, 1, 2], [3, 4, 1]]} />
        </g>
      ))}
      <Stall x={26} w={310} c={c} t={t} time={time} a={stripeA} b="#FFFFFF" k={0} hopper kinds={[[0, 2, 1], [3, 1, 4]]} />
      <Stall x={1584} w={310} c={c} t={t} time={time} a={stripeB} b="#FFFFFF" k={1} kinds={[[3, 4, 0], [2, 0, 1]]} />
      <Bunting x0={-10} y0={210} x1={W + 10} y1={210} sag={52} n={19} t={t} k={0} colors={PASTELS} c={c} time={time} />
      {time === "night" ? <Glow t={t} color={c.light} n={10} top={360} bottom={GROUND - 80} /> : null}
    </>
  );
};

/* ---------- raceTrack ---------- */
const trackY = (x: number) => 738 + Math.sin(x / 430 + 0.6) * 16;
const Car: React.FC<{ x: number; y: number; dir: number; t: number; k: number; body: string; roof: string; c: Look }> = ({ x, y, dir, t, k, body, roof, c }) => {
  const bob = Math.sin(t * 4 + k) * 1.6;
  // a puff of exhaust on every beat, trailing behind
  const u = fr(t + k * 0.5);
  return (
    <g transform={`translate(${x.toFixed(1)} ${(y + bob).toFixed(1)}) scale(${dir} 1)`}>
      <circle cx={-72 - u * 46} cy={-16 - u * 20} r={5 + u * 14} fill="#FFFFFF" opacity={0.7 * (1 - u)} />
      <Shade x={0} y={2} rx={64} ry={7} />
      <rect x={-60} y={-44} width={120} height={36} rx={16} fill={body} />
      <rect x={-60} y={-44} width={120} height={10} rx={5} fill="#FFFFFF" opacity={0.3} />
      <path d="M-26 -44 Q-22 -72 6 -72 Q30 -72 34 -44 Z" fill={roof} />
      <path d="M-14 -47 Q-12 -64 6 -64 Q22 -64 24 -47 Z" fill={mix("#FFFFFF", c.skyBot, 0.5)} />
      <circle cx={6} cy={-54} r={9} fill="#FFE0C8" />
      <circle cx={3} cy={-56} r={1.8} fill={INK} />
      <circle cx={10} cy={-56} r={1.8} fill={INK} />
      <path d="M2 -51.5 Q6.5 -48 11 -51.5" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      <path d="M-4 -63 H18" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      <circle cx={52} cy={-26} r={5} fill="#FFF1A6" />
      {[-34, 34].map((wx) => (
        <g key={wx} transform={`translate(${wx} -8) rotate(${(t * 60 * dir) % 360})`}>
          <circle r={16} fill={INK} opacity={0.75} />
          <circle r={8} fill="#FFFFFF" opacity={0.85} />
          <path d="M-8 0 H8 M0 -8 V8" stroke={INK} strokeWidth={2.4} opacity={0.5} />
        </g>
      ))}
      <path d="M-60 -26 H-44" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.5} />
    </g>
  );
};
const Checkers: React.FC<{ x: number; y: number; cols: number; rows: number; s: number; a: string; b: string; t: number }> = ({ x, y, cols, rows, s, a, b, t }) => (
  <g>
    {Array.from({ length: cols * rows }, (_, i) => {
      const cx = i % cols;
      const cy = Math.floor(i / cols);
      const wob = Math.sin(t * 1.2 + cx * 0.6) * 2.4;
      return <rect key={i} x={x + cx * s} y={y + cy * s + wob} width={s + 0.5} height={s + 0.5} fill={(cx + cy) % 2 ? a : b} />;
    })}
  </g>
);
const RaceTrack: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const asphalt = mix("#CFCBE0", c.mid, 0.25);
  const kerbRed = mix(c.accent, "#FFFFFF", 0.1);
  const dark = mix(INK, c.far, 0.55);
  const wood = mix("#E6C29A", c.far, 0.35);
  let top = "";
  let bot = "";
  for (let x = -40; x <= W + 40; x += 40) {
    top += `${x === -40 ? "M" : "L"}${x} ${(trackY(x) - 40).toFixed(1)} `;
  }
  for (let x = W + 40; x >= -40; x -= 40) bot += `L${x} ${(trackY(x) + 40).toFixed(1)} `;
  const centre = (() => {
    let d = "";
    for (let x = -40; x <= W + 40; x += 40) d += `${x === -40 ? "M" : "L"}${x} ${trackY(x).toFixed(1)} `;
    return d;
  })();
  const edge = (off: number) => {
    let d = "";
    for (let x = -40; x <= W + 40; x += 40) d += `${x === -40 ? "M" : "L"}${x} ${(trackY(x) + off).toFixed(1)} `;
    return d;
  };
  const stand = (
    <g>
      {/* a grandstand of four tiers, the crowd doing a slow wave */}
      {[0, 1, 2, 3].map((r) => {
        const y = GROUND - 30 - r * 54;
        const w = 470 - r * 52;
        return (
          <g key={r}>
            <rect x={-20} y={y - 14} width={w + 20} height={68} rx={14} fill={r % 2 ? mix(c.accent, "#FFFFFF", 0.45) : mix(c.near, c.far, 0.4)} />
            <rect x={-20} y={y - 14} width={w + 20} height={12} rx={6} fill="#FFFFFF" opacity={0.3} />
            {Array.from({ length: Math.floor(w / 44) }, (_, k) => {
              const x = 24 + k * 44 + (r % 2) * 14;
              const wave = Math.max(0, Math.sin(t * 1.1 - x / 70 + r * 0.4));
              const bob = wave * 9;
              const col = PASTELS[(k + r * 2) % PASTELS.length];
              return (
                <g key={k} transform={`translate(${x} ${y + 2 - bob})`}>
                  <rect x={-12} y={4} width={24} height={26} rx={11} fill={col} />
                  <circle cy={-6} r={13} fill="#FFE3CC" />
                  <circle cx={-4.5} cy={-7} r={1.9} fill={INK} />
                  <circle cx={4.5} cy={-7} r={1.9} fill={INK} />
                  <path d="M-4 -1.5 Q0 2.5 4 -1.5" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
                  <path d={`M12 8 L${20 + wave * 3} ${-14 - wave * 12}`} stroke="#FFE3CC" strokeWidth={6} strokeLinecap="round" opacity={wave > 0.15 ? 1 : 0} />
                </g>
              );
            })}
          </g>
        );
      })}
      <rect x={-20} y={GROUND - 262} width={410} height={14} rx={7} fill={mix(c.accent, "#FFFFFF", 0.2)} />
      {[40, 340].map((x) => (
        <rect key={x} x={x} y={GROUND - 250} width={10} height={220} rx={5} fill={wood} opacity={0.6} />
      ))}
      <path d={`M-20 ${GROUND - 262} H390 L420 ${GROUND - 300} H-20 Z`} fill={mix(c.accent, "#FFFFFF", 0.35)} stroke={mix(c.accent, "#FFFFFF", 0.35)} strokeWidth={8} strokeLinejoin="round" />
      <Flag x={380} y={GROUND - 360} t={t} k={1} fill={c.accent} w={64} />
      <rect x={378} y={GROUND - 366} width={5} height={70} rx={2.5} fill={wood} />
    </g>
  );
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(660, 90, 420, 0.6 + t * 0.002)} fill={c.far} />
      <path d={hills(730, 55, 300, 2.1)} fill={c.mid} />
      {/* the track, with kerbs and a dashed middle line */}
      <path d={`${top}${bot} Z`} fill={asphalt} />
      <path d={edge(-40)} fill="none" stroke={kerbRed} strokeWidth={11} strokeDasharray="38 38" opacity={0.8} />
      <path d={edge(-40)} fill="none" stroke="#FFFFFF" strokeWidth={11} strokeDasharray="38 38" strokeDashoffset={38} opacity={0.9} />
      <path d={edge(40)} fill="none" stroke={kerbRed} strokeWidth={11} strokeDasharray="38 38" opacity={0.8} />
      <path d={edge(40)} fill="none" stroke="#FFFFFF" strokeWidth={11} strokeDasharray="38 38" strokeDashoffset={38} opacity={0.9} />
      <path d={centre} fill="none" stroke="#FFFFFF" strokeWidth={5} strokeDasharray="34 30" strokeLinecap="round" opacity={0.7} />
      {/* the start line, checkered, across the track */}
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={1480 + (i % 2) * 14} y={trackY(1500) - 40 + i * 10} width={14} height={10} fill={i % 2 ? "#FFFFFF" : dark} opacity={0.8} />
      ))}
      {stand}
      {/* two toy cars passing each other on the two lanes */}
      {[0, 1].map((k) => {
        const dir = k ? -1 : 1;
        const x = k ? W - drift(900, t, 17, 2600) : drift(300, t, 22, 2600);
        const lane = k ? 18 : -18;
        return <Car key={k} x={x} y={trackY(x) + lane + 18} dir={dir} t={t} k={k} body={k ? "#8EC9F0" : "#F59FA6"} roof={k ? "#6FAEDA" : "#EE7F90"} c={c} />;
      })}
      {/* finish arch with a checkered banner, and a little flag-waver */}
      <g>
        {[1650, 1860].map((x) => (
          <rect key={x} x={x - 9} y={GROUND - 420} width={18} height={420} rx={9} fill={mix("#FFFFFF", c.far, 0.35)} />
        ))}
        <rect x={1640} y={GROUND - 440} width={240} height={34} rx={17} fill={mix(c.accent, "#FFFFFF", 0.3)} />
        <Checkers x={1650} y={GROUND - 404} cols={20} rows={3} s={11} a="#FFFFFF" b={dark} t={t} />
        <Flag x={1700} y={GROUND - 480} t={t} k={2} fill={PASTELS[1]} w={56} />
        <rect x={1698} y={GROUND - 486} width={5} height={50} rx={2.5} fill={wood} />
        <Flag x={1810} y={GROUND - 480} t={t} k={4} fill={PASTELS[3]} w={56} />
        <rect x={1808} y={GROUND - 486} width={5} height={50} rx={2.5} fill={wood} />
      </g>
      <g>
        {/* the flag-waver: a round friend with a checkered flag */}
        <Shade x={1580} y={trackY(1580) + 50} rx={26} />
        <rect x={1566} y={trackY(1580) - 4} width={28} height={50} rx={13} fill={PASTELS[5]} />
        <circle cx={1580} cy={trackY(1580) - 20} r={20} fill="#FFE3CC" />
        <circle cx={1573} cy={trackY(1580) - 22} r={2.4} fill={INK} />
        <circle cx={1587} cy={trackY(1580) - 22} r={2.4} fill={INK} />
        <path d={`M1573 ${trackY(1580) - 14} Q1580 ${trackY(1580) - 8} 1587 ${trackY(1580) - 14}`} fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <g transform={`rotate(${(Math.sin(t * 2.2) * 22).toFixed(1)} 1596 ${trackY(1580) + 8})`}>
          <path d={`M1596 ${trackY(1580) + 8} L1612 ${trackY(1580) - 70}`} stroke={wood} strokeWidth={5} strokeLinecap="round" />
          <Checkers x={1612} y={trackY(1580) - 78} cols={4} rows={3} s={10} a="#FFFFFF" b={dark} t={t} />
        </g>
      </g>
      {time !== "day" ? (
        <g>
          {[470, 1560].map((x) => (
            <g key={x}>
              <rect x={x - 5} y={GROUND - 250} width={10} height={250} rx={5} fill={mix(wood, INK, 0.25)} opacity={0.7} />
              <Halo x={x} y={GROUND - 262} r={22} color={c.light} o={time === "night" ? 0.9 : 0.5} />
            </g>
          ))}
        </g>
      ) : null}
      {time === "night" ? <Glow t={t} color={c.light} n={8} top={420} bottom={GROUND - 120} /> : null}
    </>
  );
};

/* ---------- village ---------- */
const House: React.FC<{ x: number; y: number; w: number; h: number; wall: string; roof: string; t: number; k: number; c: Look; time: TimeOfDay; smoke?: boolean }> = ({ x, y, w, h, wall, roof, t, k, c, time, smoke }) => {
  const win = lamp(c, time);
  const woodDoor = mix("#C99A78", c.mid, 0.25);
  const cx = x + w * 0.24;
  const chimTop = y - h - w * 0.34;
  return (
    <g>
      <Shade x={x} y={y + 2} rx={w * 0.62} />
      {smoke ? (
        <g>
          <rect x={cx - 14} y={chimTop} width={28} height={70} rx={6} fill={mix(wall, roof, 0.45)} />
          <rect x={cx - 19} y={chimTop - 6} width={38} height={14} rx={7} fill={mix(wall, roof, 0.6)} />
          {[0, 1, 2, 3].map((j) => {
            const u = fr((t + j) / 4);
            const r = (8 + u * 22) * (0.4 + 0.6 * back(u * 4));
            return <circle key={j} cx={cx + u * 70 + Math.sin(u * 7 + j) * 9} cy={chimTop - 14 - u * 160} r={r} fill="#FFFFFF" opacity={0.85 * (1 - u)} />;
          })}
        </g>
      ) : null}
      <rect x={x - w / 2} y={y - h} width={w} height={h} rx={14} fill={wall} />
      <rect x={x + w * 0.3} y={y - h} width={w * 0.2} height={h} rx={10} fill={INK} opacity={0.05} />
      <path d={`M${x - w / 2 - 16} ${y - h + 10} L${x} ${y - h - w * 0.4} L${x + w / 2 + 16} ${y - h + 10} Z`} fill={roof} stroke={roof} strokeWidth={14} strokeLinejoin="round" />
      <path d={`M${x - w / 2 - 6} ${y - h + 2} L${x - 4} ${y - h - w * 0.36}`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.3} />
      <path d={`M${x - w * 0.34} ${y} V${y - h * 0.42} a${w * 0.11} ${w * 0.11} 0 0 1 ${w * 0.22} 0 V${y} Z`} fill={woodDoor} />
      <circle cx={x - w * 0.16} cy={y - h * 0.2} r={3} fill="#FFE27A" />
      <rect x={x + w * 0.04} y={y - h * 0.72} width={w * 0.26} height={w * 0.26} rx={9} fill={win} stroke="#FFFFFF" strokeWidth={5} />
      <path d={`M${x + w * 0.17} ${y - h * 0.72} v${w * 0.26} M${x + w * 0.04} ${y - h * 0.72 + w * 0.13} h${w * 0.26}`} stroke="#FFFFFF" strokeWidth={4} />
      <rect x={x + w * 0.02} y={y - h * 0.72 + w * 0.27} width={w * 0.3} height={12} rx={5} fill={mix(wall, c.mid, 0.4)} />
      {[0, 1, 2].map((j) => (
        <circle key={j} cx={x + w * 0.09 + j * w * 0.09} cy={y - h * 0.72 + w * 0.27 - 2 + Math.sin(t * 1.3 + j + k) * 1.2} r={5} fill={PASTELS[(j * 2 + k) % 6]} />
      ))}
    </g>
  );
};
const Fence: React.FC<{ x0: number; x1: number; y: number; col: string }> = ({ x0, x1, y, col }) => (
  <g fill={col}>
    {Array.from({ length: Math.floor((x1 - x0) / 46) }, (_, k) => (
      <path key={k} d={`M${x0 + k * 46} ${y} V${y - 60} q10 -14 20 0 V${y} Z`} />
    ))}
    <rect x={x0} y={y - 46} width={x1 - x0} height={9} rx={4.5} />
    <rect x={x0} y={y - 20} width={x1 - x0} height={9} rx={4.5} />
  </g>
);
const Village: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const wall = mix("#FFFFFF", "#F6E4B4", 0.5);
  const roof = mix(c.accent, "#FFFFFF", 0.12);
  const white = mix("#FFFFFF", c.ground, 0.15);
  const pathCol = mix(c.ground, "#FFFFFF", 0.5);
  const wag = Math.sin(t * 4.5) * 24;
  return (
    <>
      <SkyM {...p} clouds={4} />
      <path d={hills(660, 120, 340, 0.9 + t * 0.003)} fill={c.far} />
      <path d={hills(750, 70, 270, 2.7)} fill={c.mid} />
      {/* round trees on the hill */}
      {[
        [520, 700, 54],
        [590, 715, 40],
        [1380, 712, 48],
        [1450, 700, 62],
      ].map(([x, y, r], k) => (
        <g key={k} transform={`rotate(${(Math.sin(t * 0.4 + k) * 1.2).toFixed(2)} ${x} ${y})`}>
          <rect x={x - 6} y={y - 10} width={12} height={46} rx={6} fill={mix(c.near, "#8A6A50", 0.5)} />
          <circle cx={x} cy={y - r * 0.9} r={r} fill={c.near} />
          <circle cx={x - r * 0.3} cy={y - r * 1.15} r={r * 0.35} fill="#FFFFFF" opacity={0.25} />
        </g>
      ))}
      {/* the little path winding from the front to the houses on both sides */}
      <path d={`M760 ${GROUND + 2} C860 770 1250 800 1560 706 L1600 708 C1330 826 1060 810 960 ${GROUND + 2} Z`} fill={pathCol} />
      <path d={`M700 ${GROUND + 2} C640 780 430 780 330 712 L300 716 C400 800 540 806 600 ${GROUND + 2} Z`} fill={pathCol} />
      <House x={150} y={776} w={230} h={150} wall={wall} roof={roof} t={t} k={0} c={c} time={time} smoke />
      <House x={400} y={752} w={150} h={104} wall={mix(wall, c.far, 0.25)} roof={mix(roof, c.far, 0.2)} t={t} k={1} c={c} time={time} />
      <House x={1770} y={776} w={250} h={160} wall={wall} roof={roof} t={t} k={2} c={c} time={time} smoke />
      <House x={1560} y={744} w={150} h={106} wall={mix(wall, c.far, 0.25)} roof={mix(roof, c.far, 0.2)} t={t} k={3} c={c} time={time} />
      <Fence x0={0} x1={290} y={GROUND + 4} col={white} />
      <Fence x0={1610} x1={W} y={GROUND + 4} col={white} />
      {/* a dog by the door, tail wagging */}
      <g transform={`translate(300 ${GROUND - 2})`}>
        <Shade x={0} y={2} rx={36} />
        <g transform={`rotate(${wag.toFixed(1)} 28 -34)`}>
          <path d="M26 -30 Q50 -44 48 -66" fill="none" stroke="#E3C39F" strokeWidth={10} strokeLinecap="round" />
        </g>
        <ellipse cx={0} cy={-26} rx={34} ry={26} fill="#E3C39F" />
        <ellipse cx={-4} cy={-18} rx={20} ry={14} fill="#FFFFFF" opacity={0.3} />
        <circle cx={-24} cy={-58} r={22} fill="#E3C39F" />
        <ellipse cx={-42} cy={-58} rx={9} ry={16} fill="#C9A47E" transform="rotate(14 -42 -58)" />
        <circle cx={-30} cy={-62} r={2.6} fill={INK} />
        <circle cx={-16} cy={-62} r={2.6} fill={INK} />
        <ellipse cx={-34} cy={-52} rx={5} ry={3.6} fill={INK} />
        <path d="M-30 -47 Q-24 -42 -18 -47" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      </g>
      {time === "night" ? <Glow t={t} color={c.light} n={10} top={400} bottom={GROUND - 80} /> : null}
    </>
  );
};

/* ---------- lighthouse ---------- */
const Lighthouse: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const tx = 1790;
  const base = 712;
  const rock = mix(c.near, "#B9A9B8", 0.5);
  const red = mix(c.accent, "#FFFFFF", 0.08);
  const gull = time === "night" ? mix(c.skyBot, "#FFFFFF", 0.4) : "#FFFFFF";
  const lampY = 336;
  // the sweeping beam: its width follows the cosine of the turn, so it seems to come round
  const turn = Math.cos(t * 0.32);
  const bw = 1150 * turn;
  const on = time === "night" ? 1 : time === "sunset" ? 0.5 : 0;
  const lerpW = (b: number, u: number) => lerp(b - 40 * u, b + 40 * u, 0.5);
  void lerpW;
  const sailX = drift(300, t, 3, 2600);
  const claw = Math.sin(t * 3) * 18 * (fr(t / 4) < 0.5 ? 1 : 0.15);
  const blink = fr(t / 6) > 0.94 ? 0.2 : 1;
  return (
    <>
      <SkyM {...p} clouds={3} />
      <Sea c={c} t={t} top={650} bottom={GROUND} n={5} time={time} seed="lh" />
      {/* a sailboat far out */}
      <g transform={`translate(${sailX.toFixed(1)} ${(654 + Math.sin(t * 0.9) * 3).toFixed(1)}) rotate(${(Math.sin(t * 0.9) * 3).toFixed(1)})`} opacity={0.95}>
        <path d="M-50 0 H50 Q40 22 20 22 H-20 Q-40 22 -50 0Z" fill={mix(c.accent, "#FFFFFF", 0.2)} />
        <path d="M-4 -6 V-92 Q36 -50 38 -6Z" fill="#FFFFFF" />
        <path d="M-10 -6 V-70 Q-42 -36 -44 -6Z" fill={mix("#FFFFFF", c.far, 0.35)} />
      </g>
      {[0, 1].map((k) => (
        <Gull key={k} x={drift(k * 1100 + 400, t, 4, 2600)} y={250 + k * 70 + Math.sin(t * 0.5 + k) * 12} t={t} k={k} s={0.9} color={gull} />
      ))}
      {/* the rock and the tower */}
      <path d={`M1360 ${GROUND + 4} C1400 790 1470 740 1560 724 C1650 706 1780 700 1920 712 V${GROUND + 4} Z`} fill={rock} />
      <path d={`M1470 ${GROUND + 4} C1520 770 1600 740 1700 732 C1790 726 1850 728 1920 740 V${GROUND + 4} Z`} fill={mix(rock, "#FFFFFF", 0.18)} />
      <path d={`M1480 735 C1560 706 1700 698 1920 706 V716 C1740 712 1600 716 1500 748 Z`} fill={c.near} />
      <path d={`M${tx - 78} ${base} L${tx - 52} ${lampY + 40} H${tx + 52} L${tx + 78} ${base} Z`} fill="#FFFFFF" />
      {[0, 1, 2].map((b) => {
        const y0 = lampY + 40 + b * 2 * 62 + 62 * 0.0;
        const y1 = y0 + 62;
        const wAt = (y: number) => lerp(52, 78, (y - (lampY + 40)) / (base - lampY - 40));
        return <path key={b} d={`M${tx - wAt(y0)} ${y0} H${tx + wAt(y0)} L${tx + wAt(Math.min(y1, base))} ${Math.min(y1, base)} H${tx - wAt(Math.min(y1, base))} Z`} fill={red} />;
      })}
      <path d={`M${tx - 66} ${base} L${tx - 52} ${lampY + 40} H${tx - 36} L${tx - 46} ${base} Z`} fill="#FFFFFF" opacity={0.35} />
      <path d={`M${tx - 14} ${base} V${base - 46} a14 14 0 0 1 28 0 V${base} Z`} fill={mix("#C99A78", c.near, 0.2)} />
      <rect x={tx - 12} y={base - 190} width={24} height={30} rx={11} fill={lamp(c, time)} />
      <rect x={tx - 68} y={lampY + 34} width={136} height={16} rx={8} fill={mix("#FFFFFF", c.far, 0.3)} />
      <rect x={tx - 40} y={lampY - 40} width={80} height={76} rx={16} fill={mix(c.light, "#FFFFFF", time === "night" ? 0.1 : 0.5)} opacity={time === "day" ? 0.85 : 1} />
      <path d={`M${tx - 14} ${lampY - 36} V${lampY + 30} M${tx + 14} ${lampY - 36} V${lampY + 30}`} stroke="#FFFFFF" strokeWidth={5} opacity={0.7} />
      <path d={`M${tx - 54} ${lampY - 34} Q${tx} ${lampY - 100} ${tx + 54} ${lampY - 34} Z`} fill={red} stroke={red} strokeWidth={8} strokeLinejoin="round" />
      <circle cx={tx} cy={lampY - 88} r={9} fill={red} />
      {on > 0 ? (
        <g>
          <Halo x={tx} y={lampY - 2} r={46 + Math.sin(t * 1.4) * 4} color={c.light} o={0.5 * on} />
          <path d={`M${tx} ${lampY} L${tx - bw} ${lampY - 60 - Math.abs(bw) * 0.06} L${tx - bw} ${lampY + 70 + Math.abs(bw) * 0.06} Z`} fill={c.light} opacity={0.1 * on * Math.abs(turn)} />
          <path d={`M${tx} ${lampY} L${tx - bw * 0.55} ${lampY - 30 - Math.abs(bw) * 0.03} L${tx - bw * 0.55} ${lampY + 40 + Math.abs(bw) * 0.03} Z`} fill={c.light} opacity={0.14 * on * Math.abs(turn)} />
        </g>
      ) : (
        <Star4 x={tx + 22} y={lampY - 14} r={10 + Math.sin(t * 2) * 3} fill="#FFFFFF" opacity={0.8} />
      )}
      {/* a small rock on the left with a waving crab */}
      <path d={`M-20 ${GROUND + 4} C20 770 90 744 170 748 C250 752 300 790 330 ${GROUND + 4} Z`} fill={rock} />
      <path d={`M40 758 C100 740 190 742 260 766`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.25} fill="none" />
      <g transform="translate(190 748)">
        <Shade x={0} y={2} rx={36} />
        <ellipse cx={0} cy={-18} rx={34} ry={22} fill={mix(c.accent, "#FFFFFF", 0.15)} />
        <ellipse cx={-8} cy={-26} rx={14} ry={7} fill="#FFFFFF" opacity={0.3} />
        <g transform={`rotate(${(-claw).toFixed(1)} 34 -20)`}>
          <path d="M30 -20 Q50 -34 46 -54" fill="none" stroke={mix(c.accent, "#FFFFFF", 0.15)} strokeWidth={8} strokeLinecap="round" />
          <circle cx={46} cy={-58} r={11} fill={mix(c.accent, "#FFFFFF", 0.15)} />
        </g>
        <path d="M-30 -20 Q-50 -26 -46 -42" fill="none" stroke={mix(c.accent, "#FFFFFF", 0.15)} strokeWidth={8} strokeLinecap="round" />
        <circle cx={-46} cy={-46} r={11} fill={mix(c.accent, "#FFFFFF", 0.15)} />
        {[-12, 12].map((ex) => (
          <g key={ex}>
            <path d={`M${ex} -36 V-46`} stroke={mix(c.accent, "#FFFFFF", 0.15)} strokeWidth={4} />
            <circle cx={ex} cy={-50} r={7} fill="#FFFFFF" />
            <ellipse cx={ex} cy={-50} rx={3} ry={3 * blink} fill={INK} />
          </g>
        ))}
        <path d="M-7 -14 Q0 -7 7 -14" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      </g>
      {/* foam where the water meets the shore */}
      {[0, 1].map((r) => {
        let d = "";
        for (let x = -40; x <= W + 40; x += 30) d += `${x === -40 ? "M" : "L"}${x} ${(GROUND - 8 - r * 14 + Math.sin(x / 70 + t * 0.7 + r * 2) * 4).toFixed(1)} `;
        return <path key={r} d={d} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.5 - r * 0.2} />;
      })}
    </>
  );
};

/* ---------- camp ---------- */
const Pine: React.FC<{ x: number; y: number; h: number; fill: string; t: number; k: number; snowy?: boolean }> = ({ x, y, h, fill, t, k }) => {
  const w = h * 0.34;
  const lo = mix(fill, "#3E6A58", 0.22);
  return (
    <g transform={`rotate(${(Math.sin(t * 0.5 + k * 1.7) * 0.9).toFixed(2)} ${x} ${y})`}>
      <rect x={x - 7} y={y - h * 0.18} width={14} height={h * 0.18} rx={5} fill={mix(fill, "#8A6A50", 0.55)} />
      {[0, 1, 2].map((j) => {
        const by = y - h * 0.12 - j * h * 0.27;
        const ww = w * (1 - j * 0.24);
        return <path key={j} d={`M${x} ${by - h * 0.44} L${x + ww} ${by} L${x - ww} ${by} Z`} fill={j % 2 ? fill : lo} stroke={j % 2 ? fill : lo} strokeWidth={14} strokeLinejoin="round" />;
      })}
      <path d={`M${x - w * 0.2} ${y - h * 0.5} L${x - w * 0.5} ${y - h * 0.18}`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.2} />
    </g>
  );
};
const Tent: React.FC<{ x: number; y: number; w: number; h: number; fill: string; stripe: string; t: number; k: number; c: Look; time: TimeOfDay }> = ({ x, y, w, h, fill, stripe, t, k, c, time }) => {
  const inside = time === "day" ? mix(fill, INK, 0.3) : mix(c.light, fill, time === "night" ? 0.15 : 0.45);
  return (
    <g>
      <Shade x={x} y={y + 2} rx={w * 0.6} />
      <path d={`M${x - w / 2} ${y} L${x} ${y - h} L${x + w / 2} ${y} Z`} fill={fill} stroke={fill} strokeWidth={18} strokeLinejoin="round" />
      <path d={`M${x - w / 2} ${y - 6} L${x - w * 0.18} ${y - h * 0.62} L${x - w * 0.02} ${y - h * 0.66} L${x - w * 0.3} ${y - 6} Z`} fill="#FFFFFF" opacity={0.18} />
      <path d={`M${x - w / 2 + 6} ${y - h * 0.16} H${x + w / 2 - 6}`} stroke={stripe} strokeWidth={12} strokeLinecap="round" />
      <path d={`M${x - w * 0.15} ${y} L${x} ${y - h * 0.58} L${x + w * 0.15} ${y} Z`} fill={inside} />
      {time !== "day" ? <Halo x={x} y={y - h * 0.22} r={22} color={c.light} o={time === "night" ? 0.45 : 0.25} /> : null}
      <path d={`M${x - w * 0.17} ${y + 2} L${x - w * 0.02} ${y - h * 0.62} M${x + w * 0.17} ${y + 2} L${x + w * 0.02} ${y - h * 0.62}`} stroke={mix(fill, "#FFFFFF", 0.45)} strokeWidth={7} strokeLinecap="round" />
      <rect x={x - 3} y={y - h - 44} width={6} height={50} rx={3} fill={mix(fill, INK, 0.3)} />
      <Flag x={x + 3} y={y - h - 44} t={t} k={k} fill={stripe} w={48} />
      {[-1, 1].map((d) => (
        <g key={d}>
          <path d={`M${x} ${y - h * 0.8} L${x + d * (w * 0.78)} ${y + 2}`} stroke={mix(fill, INK, 0.25)} strokeWidth={3} opacity={0.5} />
          <path d={`M${x + d * w * 0.78} ${y + 2} l${d * 8} -14`} stroke={mix(fill, INK, 0.35)} strokeWidth={5} strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
};
const Camp: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const night = time === "night";
  const fx = 1530;
  const fy = GROUND - 6;
  const wood = mix("#B98A66", c.far, 0.3);
  const glow = time === "day" ? 0.12 : night ? 0.6 : 0.35;
  const flame = (h: number, w: number, k: number, fill: string, o = 1) => {
    const sx = 1 + Math.sin(t * 5.1 + k * 2) * 0.1;
    const sy = 1 + Math.sin(t * 4.3 + k * 1.3) * 0.14;
    const lean = Math.sin(t * 2.4 + k) * 6;
    return (
      <path
        d={`M0 0 C${w} ${-h * 0.3} ${w * 0.5} ${-h * 0.8} ${lean} ${-h} C${-w * 0.5} ${-h * 0.8} ${-w} ${-h * 0.3} 0 0Z`}
        fill={fill}
        opacity={o}
        transform={`translate(${fx + (k - 1) * 20} ${fy - 8}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`}
      />
    );
  };
  const eyeOpen = fr(t / 7) > 0.93 ? 0.15 : 1;
  const tilt = Math.sin(t * 0.5) * 6;
  const shoot = fr(t / 34);
  return (
    <>
      <SkyM {...p} clouds={night ? 1 : 3} />
      {night ? (
        <g>
          <Stars n={60} t={t} color={c.light} bottom={560} seed="cmp" />
          {shoot < 0.12 ? (
            <path d={`M${1000 - shoot * 3000} ${150 + shoot * 1200} l60 -26`} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={Math.sin((shoot / 0.12) * Math.PI) * 0.7} />
          ) : null}
        </g>
      ) : null}
      <path d={hills(700, 40, 420, 1.5)} fill={c.far} />
      {Array.from({ length: 16 }, (_, k) => (
        <Pine key={`f${k}`} x={k * 130 + 30} y={760} h={(k * 130 + 30 > 300 && k * 130 + 30 < 1650 ? 110 : 200) + random(`cpf${k}`) * 50} fill={c.far} t={t} k={k} />
      ))}
      <path d={hills(785, 30, 300, 0.4)} fill={c.mid} />
      {[60, 250, 1680, 1860, 1480].map((x, k) => (
        <Pine key={`m${k}`} x={x} y={800} h={x < 300 || x > 1650 ? 360 + (k % 2) * 60 : 230} fill={c.mid} t={t} k={k + 3} />
      ))}
      {/* the sleepy owl on a branch of the big pine on the left */}
      <Pine x={110} y={GROUND + 6} h={520} fill={c.near} t={t} k={9} />
      <g transform={`translate(190 520) rotate(${tilt.toFixed(1)} 0 30)`}>
        <path d="M-100 100 Q-50 50 -40 34 H40" fill="none" stroke={mix(c.near, "#8A6A50", 0.55)} strokeWidth={9} strokeLinecap="round" />
        <ellipse cx={0} cy={0} rx={30} ry={36} fill={mix("#C9A47E", c.mid, 0.2)} />
        <ellipse cx={0} cy={10} rx={18} ry={22} fill="#FFFFFF" opacity={0.35} />
        <path d="M-24 -26 L-20 -44 L-8 -32 M24 -26 L20 -44 L8 -32" fill={mix("#C9A47E", c.mid, 0.2)} stroke={mix("#C9A47E", c.mid, 0.2)} strokeWidth={6} strokeLinejoin="round" />
        {[-12, 12].map((ex) => (
          <g key={ex}>
            <circle cx={ex} cy={-10} r={11} fill="#FFFFFF" />
            <ellipse cx={ex} cy={-10} rx={5} ry={5 * eyeOpen} fill={INK} />
          </g>
        ))}
        <path d="M-5 0 L0 8 L5 0 Z" fill="#FFB766" stroke="#FFB766" strokeWidth={3} strokeLinejoin="round" />
        <path d="M-36 4 q-8 22 6 30 M36 4 q8 22 -6 30" fill="none" stroke={mix("#C9A47E", INK, 0.2)} strokeWidth={7} strokeLinecap="round" />
      </g>
      <Tent x={340} y={GROUND + 2} w={300} h={240} fill={c.accent} stripe={mix("#FFFFFF", c.near, 0.3)} t={t} k={0} c={c} time={time} />
      <Tent x={1750} y={GROUND + 2} w={210} h={170} fill={mix(c.near, "#8FD0D8", 0.4)} stripe={PASTELS[1]} t={t} k={2} c={c} time={time} />
      {/* the campfire: logs, three flames, a glow, sparks that float up and fade into the sky */}
      <Halo x={fx} y={fy - 40} r={70} color={time === "day" ? "#FFE8B8" : "#FFB36B"} o={glow} />
      <Shade x={fx} y={fy + 2} rx={80} />
      {flame(110, 34, 0, "#FFC08A")}
      {flame(126, 38, 1, "#FFB070")}
      {flame(100, 32, 2, "#FFC08A")}
      {flame(72, 22, 1, "#FFE48A")}
      {flame(40, 12, 1, "#FFF6C8")}
      <rect x={fx - 60} y={fy - 14} width={120} height={20} rx={10} fill={wood} transform={`rotate(12 ${fx} ${fy - 4})`} />
      <rect x={fx - 60} y={fy - 14} width={120} height={20} rx={10} fill={mix(wood, "#FFFFFF", 0.15)} transform={`rotate(-12 ${fx} ${fy - 4})`} />
      {Array.from({ length: 7 }, (_, k) => {
        const u = fr(t * 0.14 + k / 7);
        const x = fx + Math.sin(u * 6 + k * 2) * 30 + (k - 3) * 6;
        const y = fy - 120 - u * 300;
        return u < 0.7 ? <circle key={k} cx={x} cy={y} r={4.5 * (1 - u * 0.5)} fill="#FFD58A" opacity={(1 - u / 0.7) * 0.9} /> : <Star4 key={k} x={x} y={y} r={6} fill={c.light} opacity={Math.max(0, 1 - (u - 0.7) / 0.3) * twinkle(t, k)} />;
      })}
      {[fx - 120, fx + 120].map((x, k) => (
        <g key={`lg${k}`}>
          <rect x={x - 34} y={GROUND - 26} width={68} height={26} rx={13} fill={mix(wood, "#FFFFFF", 0.1)} />
          <ellipse cx={x + (k ? 28 : -28)} cy={GROUND - 13} rx={7} ry={11} fill={mix(wood, INK, 0.2)} />
        </g>
      ))}
      {night ? <Glow t={t} color={c.light} n={9} top={420} bottom={GROUND - 60} /> : null}
    </>
  );
};

/* ---------- pirate ---------- */
const Pirate: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const wood = mix(c.near, "#B98A66", 0.6);
  const woodHi = mix(wood, "#FFFFFF", 0.3);
  const sail = mix("#FFFFFF", c.accent, 0.12);
  const rock = Math.sin(t * 0.55) * 2.2;
  const bob = Math.sin(t * 0.9) * 5;
  const bil = Math.sin(t * 0.8) * 9;
  const flagA = Math.sin(t * 1.6) * 6;
  const PALM = mix("#9AD3A2", c.far, 0.3);
  // the chest: wobbles, lid springs up with an overshoot, sparkles, then closes
  const ph = fr(t / 6);
  let a = 0;
  let wob = 0;
  if (ph < 0.12) wob = Math.sin(ph * 90) * 4 * Math.sin((ph / 0.12) * Math.PI);
  else if (ph < 0.2) a = back((ph - 0.12) / 0.08);
  else if (ph < 0.6) a = 1 + Math.sin(t * 3) * 0.03;
  else if (ph < 0.72) a = 1 - smooth((ph - 0.6) / 0.12);
  const gold = "#FFE08A";
  const chestWood = mix("#C99A78", c.near, 0.2);
  const cx = 250;
  const cy = 722;
  return (
    <>
      <SkyM {...p} clouds={3} />
      <Sea c={c} t={t} top={600} bottom={GROUND} n={6} time={time} seed="pr" />
      {/* the big ship */}
      <g transform={`translate(1700 ${(742 + bob).toFixed(1)}) rotate(${rock.toFixed(2)} 0 0)`}>
        <path d="M-205 -70 L220 -70 L190 22 Q170 38 140 38 L-120 38 Q-170 32 -195 0 Z" fill={wood} />
        <path d="M-200 -56 H214" stroke={woodHi} strokeWidth={9} strokeLinecap="round" opacity={0.8} />
        <rect x={-214} y={-90} width={440} height={22} rx={11} fill={woodHi} />
        <path d="M-205 -74 L-282 -108" stroke={wood} strokeWidth={11} strokeLinecap="round" />
        {[-110, -30, 50, 130].map((x) => (
          <g key={x}>
            <circle cx={x} cy={-18} r={13} fill={lamp(c, time)} stroke="#FFFFFF" strokeWidth={5} />
            {time !== "day" ? <Halo x={x} y={-18} r={12} color={c.light} o={0.35} /> : null}
          </g>
        ))}
        {[
          [20, -340],
          [-115, -270],
        ].map(([x, top]) => (
          <rect key={x} x={x - 7} y={top} width={14} height={-top - 72} rx={7} fill={wood} />
        ))}
        {/* main sail with a star, a topsail, a fore sail and a jib */}
        <path d={`M-72 -290 Q20 ${-270 + bil} 112 -290 Q128 -220 110 -150 Q20 ${-128 - bil} -70 -150 Q-86 -220 -72 -290Z`} fill={sail} stroke="#FFFFFF" strokeWidth={4} />
        <Star4 x={20} y={-214} r={30} fill={c.accent} opacity={0.85} />
        <path d={`M-44 -336 Q20 ${-322 + bil * 0.5} 84 -336 L92 -296 Q20 ${-284 + bil * 0.5} -52 -296Z`} fill={mix(sail, c.far, 0.2)} />
        <path d={`M-170 -262 Q-115 ${-248 + bil} -60 -262 Q-52 -210 -62 -158 Q-115 ${-140 - bil} -168 -158 Q-178 -210 -170 -262Z`} fill={sail} stroke="#FFFFFF" strokeWidth={4} />
        <path d={`M-122 -262 L-262 -112 L-122 -108 Z`} fill={mix(sail, c.far, 0.25)} />
        <rect x={-84} y={-298} width={192} height={9} rx={4.5} fill={wood} />
        <rect x={-178} y={-268} width={126} height={9} rx={4.5} fill={wood} />
        {/* a smiling flag on top of the main mast */}
        <g transform={`translate(22 -338) rotate(${flagA.toFixed(1)} 0 0)`}>
          <rect x={-3} y={-8} width={5} height={14} fill={wood} />
          <path d="M0 -50 Q30 -60 62 -50 L62 -6 Q30 -16 0 -6 Z" fill={mix(INK, "#FFFFFF", 0.4)} />
          <circle cx={30} cy={-28} r={13} fill="#FFFFFF" />
          <circle cx={25} cy={-31} r={5} fill={INK} />
          <circle cx={35} cy={-30} r={2} fill={INK} />
          <path d="M20 -36 L32 -32" stroke={INK} strokeWidth={1.8} />
          <path d="M24 -22 Q30 -17 37 -23" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        </g>
      </g>
      {/* water in front of the hull */}
      {(() => {
        let d = "";
        for (let x = 1450; x <= W + 40; x += 30) d += `${x === 1450 ? "M" : "L"}${x} ${(752 + Math.sin(x / 60 + t * 0.9) * 6).toFixed(1)} `;
        return (
          <g>
            <path d={`${d} L${W + 40} ${GROUND} L1450 ${GROUND} Z`} fill={mix(c.far, c.mid, 0.6)} />
            <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.6} />
          </g>
        );
      })()}
      {/* the small island with a palm and the treasure chest */}
      <path d={`M-40 ${GROUND + 4} C20 740 110 710 200 712 C300 714 350 770 390 ${GROUND + 4} Z`} fill={c.near} />
      <path d={`M60 ${GROUND + 4} C120 780 220 760 330 ${GROUND + 4} Z`} fill={mix(c.near, "#FFFFFF", 0.3)} opacity={0.6} />
      <g>
        <path d={`M90 716 Q120 620 140 530`} fill="none" stroke={wood} strokeWidth={20} strokeLinecap="round" />
        {[-70, -30, 10, 50, 100, 150].map((ang, k) => (
          <ellipse key={k} cx={50} cy={0} rx={52} ry={14} fill={k % 2 ? PALM : mix(PALM, "#FFFFFF", 0.15)} transform={`translate(140 530) rotate(${ang + Math.sin(t * 0.9 + k) * 4}) `} />
        ))}
        <circle cx={132} cy={546} r={11} fill={mix(wood, "#FFFFFF", 0.1)} />
        <circle cx={152} cy={550} r={11} fill={mix(wood, "#FFFFFF", 0.1)} />
      </g>
      <g transform={`translate(${cx} ${cy}) rotate(${wob.toFixed(2)} 0 0)`}>
        <Shade x={0} y={2} rx={62} />
        {a > 0.02 ? (
          <g>
            {[-30, 0, 30].map((ang) => (
              <path key={ang} d={`M0 -60 L${-26} -150 L26 -150 Z`} fill={gold} opacity={0.16 * Math.min(1, a)} transform={`rotate(${ang} 0 -60)`} />
            ))}
            <ellipse cx={0} cy={-52} rx={42} ry={14} fill={mix(chestWood, INK, 0.4)} />
            <ellipse cx={0} cy={-58 - a * 6} rx={34} ry={14} fill={gold} />
            {[-20, 4, 22].map((x, k) => (
              <circle key={k} cx={x} cy={-66 - a * 8 + k * 2} r={8} fill="#FFF1A6" stroke={gold} strokeWidth={3} />
            ))}
            <Star4 x={-52} y={-96} r={11 * a} fill="#FFFFFF" opacity={twinkle(t, 1, 2)} />
            <Star4 x={56} y={-108} r={14 * a} fill="#FFF6C8" opacity={twinkle(t, 3, 2)} />
            <Star4 x={8} y={-132} r={9 * a} fill="#FFFFFF" opacity={twinkle(t, 5, 2)} />
          </g>
        ) : null}
        <rect x={-46} y={-52} width={92} height={54} rx={10} fill={chestWood} />
        <rect x={-46} y={-52} width={92} height={12} rx={6} fill="#FFFFFF" opacity={0.25} />
        <rect x={-46} y={-30} width={92} height={9} fill={gold} opacity={0.9} />
        <rect x={-10} y={-36} width={20} height={20} rx={6} fill={gold} />
        <circle cx={0} cy={-26} r={3} fill={INK} opacity={0.5} />
        <g transform={`translate(0 ${(-a * 40).toFixed(1)}) rotate(${(-a * 8 + Math.sin(t * 5) * a * 1.5).toFixed(2)} -40 -52)`}>
          <path d="M-46 -52 Q-46 -92 0 -92 Q46 -92 46 -52 Z" fill={mix(chestWood, "#FFFFFF", 0.08)} />
          <path d="M-36 -62 Q-30 -84 -8 -86" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.4} />
          <rect x={-46} y={-60} width={92} height={9} fill={gold} opacity={0.9} />
        </g>
      </g>
      {time === "night" ? <Stars n={14} t={t} color={c.light} bottom={420} seed="prx" /> : null}
    </>
  );
};

export const TOWN2_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  market: Market,
  raceTrack: RaceTrack,
  village: Village,
  lighthouse: Lighthouse,
  camp: Camp,
  pirate: Pirate,
};

// kept for parts the places do not all use
void loop;
