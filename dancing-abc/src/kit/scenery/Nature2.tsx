// Seven shared places (orchard, pond, autumn, bamboo, savanna, dino, moon), drawn like Scenery.tsx and More.tsx: a sky, soft
// layers, a few things at the left and right sides, a calm middle for the characters and a plain floor. Pure functions of
// the beat; colours come from the Look (colors.ts), so sunset and night re-colour everything by themselves.
//  - orchard: apple trees, a basket and a ladder; every few beats an apple shivers, drops into the basket and the basket bounces.
//  - pond: a pond with a duck and her ducklings following in a line, lily pads, reeds and an arched wooden bridge; the duck dips.
//  - autumn: trees of gold, orange and red and leaves swirling down; a hedgehog in a leaf pile shakes a fallen leaf off its back.
//  - bamboo: tall bending stalks, misty ones behind, falling leaves and a panda chewing a stalk.
//  - savanna: golden hills, flat-top acacias and giraffes; the near giraffe stretches up and nibbles the acacia.
//  - dino: giant ferns, a far volcano puffing smoke, a long-neck dinosaur swaying its neck, and an egg a baby dinosaur peeks out of.
//  - moon: grey craters, the Earth turning in the sky (lit differently by time of day), a flag and a little alien hopping slowly.
// Night is dusky blue (colors.ts); lights and glows come on at night.
import React from "react";
import { random } from "remotion";
import { W } from "../stage";
import { mix } from "../theme";
import { drift, Flag, GROUND, hills, loop, SkyM, Stars, type P } from "./parts";
import type { SharedPlace } from "./places";

/* ---------- small helpers ---------- */
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const v = clamp(x);
  return v * v * (3 - 2 * v);
};
/** eases out with a little overshoot */
const backOut = (x: number) => {
  const v = clamp(x);
  return 1 + 2.70158 * Math.pow(v - 1, 3) + 1.70158 * Math.pow(v - 1, 2);
};
/** a damped wobble that starts at 0: used for "follow-through" after something lands or stops */
const wobble = (dt: number, speed: number, decay: number) => (dt < 0 ? 0 : Math.sin(dt * speed) * Math.exp(-dt * decay));
/** y of the hills() line at x, same formula as hills() */
const hillY = (x: number, y: number, amp: number, wave: number, phase: number) => y - amp * (0.5 + 0.5 * Math.sin(x / wave + phase)) - amp * 0.25 * Math.sin(x / (wave * 0.37) + phase * 2.1);
const rot = (px: number, py: number, cx: number, cy: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)] as const;
};
const wood = (c: P["c"], k = 0.25) => mix("#D9B27C", c.mid, k);
const dark = (col: string, k = 0.3) => mix(col, "#5A4A6A", k);

/** a blink now and then, 0 open .. 1 shut */
const blinkAt = (t: number, k: number) => {
  const u = loop(t + k * 3.1, 7);
  return u < 0.25 ? Math.sin((u / 0.25) * Math.PI) : 0;
};

/* ---------- orchard ---------- */
const APPLES = [
  [-105, -250],
  [-50, -318],
  [40, -345],
  [95, -270],
  [10, -255],
  [-30, -200],
  [70, -210],
];
const Apple: React.FC<{ x: number; y: number; r?: number; fill: string; rotate?: number; scale?: number }> = ({ x, y, r = 14, fill, rotate = 0, scale = 1 }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rotate.toFixed(1)}) scale(${scale.toFixed(3)})`}>
    <path d={`M0 ${-r * 0.8} q${r * 0.05} ${-r * 0.5} ${r * 0.35} ${-r * 0.7}`} stroke="#8A6448" strokeWidth={3.5} strokeLinecap="round" fill="none" />
    <ellipse cx={r * 0.5} cy={-r * 1.2} rx={r * 0.38} ry={r * 0.2} fill="#8CCB84" transform={`rotate(-25 ${r * 0.5} ${-r * 1.2})`} />
    <circle cx={0} cy={0} r={r} fill={fill} />
    <circle cx={r * 0.32} cy={r * 0.28} r={r * 0.62} fill={mix(fill, "#C86A74", 0.18)} opacity={0.5} />
    <ellipse cx={-r * 0.38} cy={-r * 0.34} rx={r * 0.22} ry={r * 0.14} fill="#FFFFFF" opacity={0.75} transform={`rotate(-35 ${-r * 0.38} ${-r * 0.34})`} />
  </g>
);
const treeSway = (t: number, k: number) => Math.sin(t * 0.3 + k * 1.4) * 1.3;
/** a round fruit tree with its base at (x, GROUND); apple 0 is the one that drops, drawn by the caller when it is `loose` */
const FruitTree: React.FC<{ x: number; s: number; t: number; k: number; leaf: string; leaf2: string; trunk: string; fruit: string; apple0?: { scale: number; shake: number } | null }> = ({ x, s, t, k, leaf, leaf2, trunk, fruit, apple0 }) => (
  <g transform={`rotate(${treeSway(t, k).toFixed(2)} ${x} ${GROUND})`}>
    <path d={`M${x - 20 * s} ${GROUND + 6} Q${x - 10 * s} ${GROUND - 120 * s} ${x - 8 * s} ${GROUND - 200 * s} L${x + 8 * s} ${GROUND - 200 * s} Q${x + 10 * s} ${GROUND - 120 * s} ${x + 20 * s} ${GROUND + 6} Z`} fill={trunk} />
    <rect x={x - 12 * s} y={GROUND - 200 * s} width={6 * s} height={190 * s} rx={3 * s} fill="#FFFFFF" opacity={0.18} />
    <g transform={`translate(${x} ${GROUND}) scale(${s})`}>
      <circle cx={-88} cy={-248} r={82} fill={leaf2} />
      <circle cx={88} cy={-248} r={82} fill={leaf2} />
      <circle cx={0} cy={-290} r={112} fill={leaf} />
      <circle cx={-10} cy={-232} r={98} fill={leaf} />
      <ellipse cx={-40} cy={-340} rx={56} ry={30} fill="#FFFFFF" opacity={0.22} transform="rotate(-18 -40 -340)" />
      {APPLES.map(([ax, ay], i) => (i === 0 ? null : <Apple key={i} x={ax} y={ay} fill={fruit} />))}
      {apple0 ? <Apple x={APPLES[0][0] + Math.sin(apple0.shake) * 2.5} y={APPLES[0][1]} fill={fruit} scale={apple0.scale} rotate={Math.sin(apple0.shake * 1.3) * 8} /> : null}
    </g>
  </g>
);

const Orchard: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const trunk = mix(c.ground, "#8A6448", 0.5);
  const leaf = c.near;
  const leaf2 = mix(c.near, c.mid, 0.5);
  const fruit = c.accent;
  const rowLeaf = mix(c.mid, c.near, 0.5);
  // the apple drop cycle, 12 beats: regrow, rest, shiver, fall, bounce of the basket
  const u = loop(t + 3, 12);
  const treeX = 1800;
  const treeS = 1;
  const a0 = APPLES[0];
  const sw = treeSway(t, 1);
  const baseX = treeX + a0[0] * treeS;
  const baseY = GROUND + a0[1] * treeS;
  const [ax, ay] = rot(baseX, baseY, treeX, GROUND, sw);
  const basketX = 1690;
  const mouthY = GROUND - 44;
  let apple0: { scale: number; shake: number } | null = null;
  let falling: { x: number; y: number; rotate: number } | null = null;
  if (u < 7.4) apple0 = { scale: u < 1.3 ? backOut(u / 1.3) : 1, shake: u > 6 ? (u - 6) * 22 * smooth((u - 6) / 0.5) : 0 };
  else if (u < 8.5) {
    const f = (u - 7.4) / 1.1;
    falling = { x: ax + (basketX - ax) * smooth(f * 0.9 + 0.05), y: ay + (mouthY + 30 - ay) * f * f, rotate: f * 40 };
  }
  const landed = u - 8.5;
  const squash = landed > 0 ? wobble(landed, 9, 2.4) * 0.16 : 0;
  const rows = Array.from({ length: 11 }, (_, k) => 90 + k * 175);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(660, 120, 330, 0.9 + t * 0.003)} fill={c.far} />
      {rows.map((x, k) => {
        const y = hillY(x, 660, 120, 330, 0.9 + t * 0.003) + 12;
        return (
          <g key={`r${k}`}>
            <rect x={x - 5} y={y - 26} width={10} height={32} rx={4} fill={mix(c.far, "#8A6448", 0.3)} />
            <circle cx={x} cy={y - 50} r={34} fill={rowLeaf} opacity={0.75} />
            <circle cx={x - 14} cy={y - 56} r={5} fill={mix(fruit, c.far, 0.35)} />
            <circle cx={x + 12} cy={y - 42} r={5} fill={mix(fruit, c.far, 0.35)} />
          </g>
        );
      })}
      <path d={hills(750, 90, 260, 2.2 + t * 0.005)} fill={c.mid} />
      {/* left tree, with a wooden ladder leaning on it */}
      <FruitTree x={170} s={1.05} t={t} k={0} leaf={leaf} leaf2={leaf2} trunk={trunk} fruit={fruit} />
      <g strokeLinecap="round">
        <path d={`M392 ${GROUND + 4} L296 ${GROUND - 300}`} stroke={dark(wood(c), 0.15)} strokeWidth={11} />
        <path d={`M446 ${GROUND + 4} L350 ${GROUND - 300}`} stroke={wood(c)} strokeWidth={11} />
        {[0.12, 0.3, 0.48, 0.66, 0.84].map((f, i) => (
          <path key={i} d={`M${392 + 54 * f - 96 * f} ${GROUND + 4 - 304 * f} L${446 - 96 * f} ${GROUND + 4 - 304 * f}`} stroke={wood(c, 0.1)} strokeWidth={9} />
        ))}
        <path d={`M449 ${GROUND - 10} L359 ${GROUND - 290}`} stroke="#FFFFFF" strokeWidth={3} opacity={0.35} />
      </g>
      <FruitTree x={treeX} s={treeS} t={t} k={1} leaf={leaf} leaf2={leaf2} trunk={trunk} fruit={fruit} apple0={apple0} />
      {/* the basket of apples: the falling apple goes behind its front and the basket bounces */}
      <g transform={`translate(${basketX} ${GROUND + 4}) scale(${(1 + squash).toFixed(3)} ${(1 - squash).toFixed(3)})`}>
        <ellipse cx={0} cy={-62} rx={72} ry={16} fill={dark(wood(c), 0.1)} />
        {[
          [-36, -78, 0],
          [4, -86, 1],
          [38, -76, 2],
        ].map(([hx, hy, i]) => (
          <Apple key={i} x={hx} y={hy} fill={fruit} r={16} />
        ))}
        {falling ? <Apple x={falling.x - basketX} y={falling.y - GROUND - 4} fill={fruit} rotate={falling.rotate} /> : null}
        <path d="M-76 -62 Q-82 -8 -52 0 L52 0 Q82 -8 76 -62 Q0 -44 -76 -62 Z" fill={wood(c, 0.15)} />
        {[-50, -25, 0, 25, 50].map((x) => (
          <path key={x} d={`M${x} -52 L${x * 0.85} -2`} stroke="#FFFFFF" strokeWidth={3} opacity={0.35} strokeLinecap="round" />
        ))}
        {[-34, -16].map((y) => (
          <path key={y} d={`M-70 ${y} Q0 ${y + 14} 70 ${y}`} stroke="#FFFFFF" strokeWidth={3} opacity={0.3} fill="none" />
        ))}
        <path d="M-76 -62 Q0 -44 76 -62" stroke="#FFFFFF" strokeWidth={5} opacity={0.4} fill="none" strokeLinecap="round" />
        <path d="M-70 -64 Q0 -150 70 -64" stroke={dark(wood(c), 0.12)} strokeWidth={8} fill="none" strokeLinecap="round" />
      </g>
      {/* a few windfall apples in the grass */}
      {[
        [470, 12],
        [520, 4],
      ].map(([x, dy], k) => (
        <Apple key={`w${k}`} x={x} y={GROUND - 4 + dy * 0.3} r={12} fill={fruit} rotate={k * 40} />
      ))}
      {time === "night" ? <Stars n={18} t={t} color={c.light} bottom={380} seed="orc" /> : null}
    </>
  );
};

/* ---------- pond ---------- */
const Duck: React.FC<{ x: number; y: number; s: number; dir: number; dip: number; body: string; beak: string; water: string }> = ({ x, y, s, dir, dip, body, beak, water }) => (
  <g>
    <g transform={`translate(${x.toFixed(1)} ${(y + dip * 8 * s).toFixed(1)}) scale(${(dir * s).toFixed(3)} ${s})`}>
      <g transform={`rotate(${(dip * 62).toFixed(1)} 8 4)`}>
        <path d="M-32 -2 Q-52 -18 -50 -26 Q-34 -22 -26 -14 Z" fill={mix(body, "#FFFFFF", 0.1)} />
        <ellipse cx={0} cy={0} rx={38} ry={25} fill={body} />
        <ellipse cx={-6} cy={4} rx={21} ry={12} fill={mix(body, "#E8A850", 0.25)} />
        <circle cx={28} cy={-26} r={17} fill={body} />
        <ellipse cx={46} cy={-23} rx={12} ry={6.5} fill={beak} />
        <circle cx={33} cy={-31} r={3.2} fill="#4A3A52" />
        <circle cx={30} cy={-18} r={4.5} fill="#FFB0A8" opacity={0.6} />
        <ellipse cx={20} cy={-34} rx={7} ry={4} fill="#FFFFFF" opacity={0.5} transform="rotate(-30 20 -34)" />
      </g>
    </g>
    <ellipse cx={x} cy={y + 14 * s} rx={46 * s} ry={9 * s} fill={water} opacity={0.92} />
    <path d={`M${x - 40 * s} ${y + 12 * s} q${10 * s} ${-5 * s} ${20 * s} 0 t${20 * s} 0 t${20 * s} 0 t${20 * s} 0`} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.5} strokeLinecap="round" />
  </g>
);
const Reeds: React.FC<{ x: number; h: number; t: number; k: number; blade: string; head: string }> = ({ x, h, t, k, blade, head }) => {
  const a = Math.sin(t * 0.35 + k * 1.6) * 5;
  const tip = (j: number) => x + Math.sin(a * 0.0175) * j * h;
  return (
    <g>
      {[-1, 1].map((o) => (
        <path key={o} d={`M${x + o * 14} ${GROUND + 4} Q${x + o * 30 + a * 3} ${GROUND - h * 0.5} ${x + o * 56 + a * 5} ${GROUND - h * 0.62}`} stroke={blade} strokeWidth={9} strokeLinecap="round" fill="none" />
      ))}
      <path d={`M${x} ${GROUND + 4} Q${x + a * 2} ${GROUND - h * 0.5} ${tip(1)} ${GROUND - h}`} stroke={blade} strokeWidth={8} strokeLinecap="round" fill="none" />
      <rect x={tip(0.92) - 9} y={GROUND - h * 0.98 - 6} width={18} height={54} rx={9} fill={head} transform={`rotate(${a.toFixed(2)} ${tip(0.92)} ${GROUND - h * 0.92})`} />
      <rect x={tip(0.92) - 4} y={GROUND - h * 0.98 - 2} width={4} height={30} rx={2} fill="#FFFFFF" opacity={0.3} transform={`rotate(${a.toFixed(2)} ${tip(0.92)} ${GROUND - h * 0.92})`} />
    </g>
  );
};

const Pond: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const top = 748;
  const water = mix(c.skyBot, "#8CCFE2", 0.55);
  const waterDeep = mix(water, c.mid, 0.3);
  const body = c.accent;
  const beak = mix("#FFAE6A", c.accent, 0.2);
  const lead = (tt: number) => 340 + 220 * Math.sin(tt * 0.1);
  const heading = (tt: number) => (Math.cos(tt * 0.1) >= 0 ? 1 : -1);
  const dipU = loop(t + 4, 10);
  const dip = dipU < 2.2 ? Math.pow(Math.sin((dipU / 2.2) * Math.PI), 2) : 0;
  const ringU = loop(t, 7) / 7;
  const bridge = (u: number) => [1480 + u * 440, 790 - 4 * u * (1 - u) * 96 + 0] as const;
  const bridgeDeck = (() => {
    const pts = Array.from({ length: 17 }, (_, i) => bridge(i / 16));
    return pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  })();
  const plank = wood(c, 0.2);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(650, 110, 320, 1.7 + t * 0.003)} fill={c.far} />
      <path d={hills(725, 70, 250, 0.4)} fill={c.mid} />
      {/* the pond */}
      <path d={`M0 ${top + 6} Q480 ${top - 12} 960 ${top + 4} T1920 ${top} L1920 ${GROUND + 4} L0 ${GROUND + 4} Z`} fill={water} />
      <rect x={0} y={GROUND - 36} width={W} height={40} fill={waterDeep} opacity={0.35} />
      {[0, 1, 2, 3].map((r) => {
        const y = top + 22 + r * 17;
        let d = "";
        for (let x = -40; x <= W + 40; x += 40) d += `${x === -40 ? "M" : "L"}${x} ${(y + Math.sin(x / 80 + t * 0.4 + r * 1.9) * 3.5).toFixed(1)} `;
        return <path key={r} d={d} fill="none" stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" opacity={0.3 - r * 0.045} />;
      })}
      {/* round ripples where the duck dips */}
      {[0, 1].map((i) => {
        const r = loop(ringU + i * 0.5, 1);
        const px = lead(t) + 20;
        return <ellipse key={i} cx={px} cy={796} rx={20 + r * 90} ry={5 + r * 18} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={(1 - r) * 0.5 * (dip > 0 || i === 0 ? 1 : 0.6)} />;
      })}
      {/* lily pads with a flower */}
      {[
        [120, 782, 1],
        [600, 800, 0.8],
        [1380, 792, 0.9],
      ].map(([x, y, s], k) => {
        const bob = Math.sin(t * 0.5 + k * 2) * 2;
        return (
          <g key={`l${k}`} transform={`translate(${x} ${(y + bob).toFixed(1)}) scale(${s})`}>
            <ellipse cx={0} cy={0} rx={46} ry={13} fill={mix(c.near, "#6FBF84", 0.35)} />
            <path d="M0 0 L40 -4 L36 6 Z" fill={water} />
            <ellipse cx={-8} cy={-3} rx={20} ry={4} fill="#FFFFFF" opacity={0.25} />
            {k === 0 ? (
              <g>
                <ellipse cx={-14} cy={-12} rx={8} ry={14} fill="#FFC8D8" transform="rotate(-25 -14 -12)" />
                <ellipse cx={6} cy={-12} rx={8} ry={14} fill="#FFC8D8" transform="rotate(25 6 -12)" />
                <ellipse cx={-4} cy={-14} rx={8} ry={15} fill="#FFDDE6" />
              </g>
            ) : null}
          </g>
        );
      })}
      {/* duck family: the mother leads, the ducklings follow the same path a little later */}
      {[2, 1].map((i) => {
        const tt = t - i * 2.4;
        const d = heading(tt);
        const y = 794 + Math.sin(tt * 0.6 + i) * 2.5;
        return <Duck key={i} x={lead(tt) - d * 0} y={y} s={0.78} dir={d} dip={0} body={mix(body, "#FFFFFF", 0.35)} beak={beak} water={water} />;
      })}
      <Duck x={lead(t)} y={786 + Math.sin(t * 0.6) * 2.5} s={1.25} dir={heading(t)} dip={dip} body={body} beak={beak} water={water} />
      {/* the wooden bridge */}
      <g strokeLinecap="round" strokeLinejoin="round">
        {[0, 0.25, 0.5, 0.75, 1].map((u, i) => {
          const [x, y] = bridge(u);
          return <rect key={`pl${i}`} x={x - 7} y={y} width={14} height={GROUND - y + 4} fill={dark(plank, 0.18)} opacity={0.9} />;
        })}
        <path d={bridgeDeck} stroke={dark(plank, 0.12)} strokeWidth={26} fill="none" />
        <path d={bridgeDeck} stroke={plank} strokeWidth={16} fill="none" />
        {Array.from({ length: 15 }, (_, i) => {
          const [x, y] = bridge((i + 0.5) / 15);
          return <path key={`pk${i}`} d={`M${x} ${y - 7} V${y + 7}`} stroke={dark(plank, 0.2)} strokeWidth={2.5} opacity={0.6} />;
        })}
        {Array.from({ length: 9 }, (_, i) => {
          const [x, y] = bridge(i / 8);
          return <path key={`po${i}`} d={`M${x} ${y - 10} V${y - 52}`} stroke={plank} strokeWidth={8} />;
        })}
        <path d={bridgeDeck} transform="translate(0 -50)" stroke={plank} strokeWidth={9} fill="none" />
        <path d={bridgeDeck} transform="translate(0 -52)" stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.4} />
      </g>
      {/* reeds with cattails */}
      {[
        [60, 360],
        [118, 290],
        [180, 400],
        [1450, 330],
        [1512, 270],
      ].map(([x, h], k) => (
        <Reeds key={k} x={x} h={h} t={t} k={k} blade={mix(c.near, "#5FA876", 0.3)} head={mix("#B98A62", c.mid, 0.25)} />
      ))}
      {[0, 1, 2].map((k) => {
        const x = drift(k * 700 + 150, t, 4, 2400);
        return <path key={`bd${k}`} d={`M${x} ${300 + k * 40} q22 -16 44 0 q22 -16 44 0`} fill="none" stroke={mix(c.skyTop, "#5A6A88", 0.5)} strokeWidth={5} strokeLinecap="round" opacity={time === "day" ? 0.55 : 0} />;
      })}
      {time === "night" ? <Stars n={20} t={t} color={c.light} bottom={400} seed="pnd" /> : null}
    </>
  );
};

/* ---------- autumn ---------- */
const Leaf: React.FC<{ x: number; y: number; s: number; rotate: number; flip: number; fill: string }> = ({ x, y, s, rotate, flip, fill }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rotate.toFixed(1)}) scale(${(s * (0.35 + 0.65 * Math.abs(flip))).toFixed(3)} ${s})`}>
    <path d="M0 -14 Q13 -2 0 14 Q-13 -2 0 -14 Z" fill={fill} />
    <path d="M0 -12 V13" stroke="#FFFFFF" strokeWidth={1.8} opacity={0.5} strokeLinecap="round" />
  </g>
);
const AutumnTree: React.FC<{ x: number; s: number; t: number; k: number; trunk: string; cols: string[] }> = ({ x, s, t, k, trunk, cols }) => (
  <g transform={`rotate(${(Math.sin(t * 0.28 + k * 1.3) * 1.4).toFixed(2)} ${x} ${GROUND})`}>
    <path d={`M${x - 18 * s} ${GROUND + 6} Q${x - 6 * s} ${GROUND - 140 * s} ${x - 6 * s} ${GROUND - 250 * s} L${x + 6 * s} ${GROUND - 250 * s} Q${x + 8 * s} ${GROUND - 140 * s} ${x + 18 * s} ${GROUND + 6} Z`} fill={trunk} />
    <path d={`M${x} ${GROUND - 150 * s} L${x - 56 * s} ${GROUND - 230 * s} M${x} ${GROUND - 180 * s} L${x + 60 * s} ${GROUND - 250 * s}`} stroke={trunk} strokeWidth={9 * s} strokeLinecap="round" />
    <g transform={`translate(${x} ${GROUND}) scale(${s})`}>
      {[
        [-80, -300, 76, 0],
        [82, -296, 80, 1],
        [0, -350, 90, 2],
        [-30, -250, 84, 3],
        [58, -240, 70, 0],
        [-96, -230, 60, 1],
      ].map(([cx, cy, r, ci], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} fill={cols[ci % cols.length]} />
      ))}
      <ellipse cx={-30} cy={-390} rx={50} ry={22} fill="#FFFFFF" opacity={0.24} transform="rotate(-15 -30 -390)" />
    </g>
  </g>
);

const Autumn: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const tone = (col: string, k = 0.3) => mix(col, c.mid, k);
  const cols = [tone("#F8D66C"), tone("#F4A868"), tone("#EE8472"), tone("#F4C27C", 0.25)];
  const trunk = mix(c.ground, "#8A6448", 0.45);
  const leafCols = [cols[0], cols[1], cols[2], cols[3]];
  const hedge = mix("#B8906C", c.mid, 0.28);
  const spike = mix("#8A6A52", c.mid, 0.3);
  // the hedgehog shakes a leaf off its back every 10 beats
  const hu = loop(t, 10);
  const shake = hu < 1.8 ? wobble(hu, 20, 1.6) * 5 : 0;
  const hx = 1530;
  const hy = GROUND + 2;
  return (
    <>
      <SkyM {...p} clouds={3} tint={time === "night" ? undefined : mix("#FFFFFF", "#FFE8D0", 0.4)} />
      <path d={hills(660, 120, 330, 0.5 + t * 0.003)} fill={c.far} />
      {Array.from({ length: 9 }, (_, k) => {
        const x = 60 + k * 230 + (k % 2) * 30;
        const y = hillY(x, 660, 120, 330, 0.5 + t * 0.003) + 6;
        return <circle key={k} cx={x} cy={y - 24} r={54 + (k % 3) * 8} fill={mix(cols[k % 4], c.far, 0.55)} opacity={0.7} />;
      })}
      <path d={hills(750, 90, 260, 1.8 + t * 0.005)} fill={c.mid} />
      <AutumnTree x={150} s={1.15} t={t} k={0} trunk={trunk} cols={cols} />
      <AutumnTree x={400} s={0.8} t={t} k={1} trunk={trunk} cols={[cols[1], cols[2], cols[0]]} />
      <AutumnTree x={1790} s={1.1} t={t} k={2} trunk={trunk} cols={[cols[2], cols[0], cols[1], cols[3]]} />
      <AutumnTree x={1640} s={0.75} t={t} k={3} trunk={trunk} cols={[cols[0], cols[3], cols[1]]} />
      {/* piles of leaves on the floor */}
      {[
        [560, 1],
        [1470, 1.25],
      ].map(([x, s], k) => (
        <g key={`pile${k}`}>
          {Array.from({ length: 9 }, (_, i) => (
            <ellipse key={i} cx={x + (i - 4) * 18 * s} cy={GROUND + 2 - (4 - Math.abs(i - 4)) * 5 * s} rx={26 * s} ry={15 * s} fill={cols[(i + k) % 4]} />
          ))}
        </g>
      ))}
      {/* the hedgehog in the right pile */}
      <g transform={`translate(${hx} ${hy}) rotate(${shake.toFixed(2)})`}>
        <g transform={`translate(0 ${(Math.sin(t * 1.1) * 1.2).toFixed(2)})`}>
          {Array.from({ length: 11 }, (_, i) => {
            const a = -Math.PI * 0.95 + (i / 10) * Math.PI * 0.9;
            return <path key={i} d={`M${Math.cos(a) * 30} ${-34 + Math.sin(a) * 30} L${Math.cos(a) * 52} ${-34 + Math.sin(a) * 50}`} stroke={spike} strokeWidth={9} strokeLinecap="round" />;
          })}
          <ellipse cx={0} cy={-26} rx={52} ry={34} fill={spike} />
          <ellipse cx={34} cy={-20} rx={26} ry={22} fill={hedge} />
          <circle cx={56} cy={-18} r={6} fill="#4A3A52" />
          <circle cx={40} cy={-26} r={3.4} fill="#4A3A52" />
          <path d="M33 -14 Q40 -8 47 -14" fill="none" stroke="#4A3A52" strokeWidth={2.6} strokeLinecap="round" />
          <circle cx={30} cy={-12} r={4} fill="#FFB0A8" opacity={0.6} />
          {/* the leaf riding on its back */}
          {hu < 2 ? <Leaf x={-6 + hu * 14} y={-62 + hu * hu * 18} s={1.1} rotate={-20 + hu * 90} flip={1} fill={cols[2]} /> : <Leaf x={-6} y={-62} s={1.1} rotate={-20} flip={1} fill={cols[2]} />}
        </g>
      </g>
      {/* leaves swirling down */}
      {Array.from({ length: 26 }, (_, k) => {
        const span = GROUND + 120;
        const y = loop(random(`aly${k}`) * span + t * (7 + random(`als${k}`) * 5), span) - 60;
        const x = random(`alx${k}`) * W + Math.sin(t * 0.55 + k * 1.3) * 46;
        return <Leaf key={`f${k}`} x={x} y={y} s={0.8 + random(`alz${k}`) * 0.6} rotate={t * 28 + k * 53 + Math.sin(t * 0.7 + k) * 40} flip={Math.cos(t * 0.8 + k)} fill={leafCols[k % 4]} />;
      })}
      {time === "night" ? <Stars n={22} t={t} color={c.light} bottom={400} seed="aut" /> : null}
    </>
  );
};

/* ---------- bamboo ---------- */
const Stalk: React.FC<{ x: number; w: number; top: number; t: number; k: number; fill: string; node: string; hi: string; leaf?: string; amp?: number; opacity?: number }> = ({ x, w, top, t, k, fill, node, hi, leaf, amp = 22, opacity = 1 }) => {
  const n = 8;
  const base = GROUND + 6;
  const px = (j: number) => x + Math.sin(t * 0.32 + k * 1.7) * amp * Math.pow(j, 1.6);
  const py = (j: number) => base - (base - top) * j;
  let d = "";
  for (let i = 0; i <= n; i++) d += `${i ? "L" : "M"}${px(i / n).toFixed(1)} ${py(i / n).toFixed(1)} `;
  return (
    <g opacity={opacity} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={fill} strokeWidth={w} fill="none" />
      <path d={d} stroke={hi} strokeWidth={w * 0.22} fill="none" transform={`translate(${-w * 0.2} 0)`} opacity={0.7} />
      {Array.from({ length: n - 1 }, (_, i) => {
        const j = (i + 1) / n;
        return <path key={i} d={`M${px(j) - w * 0.62} ${py(j)} L${px(j) + w * 0.62} ${py(j)}`} stroke={node} strokeWidth={w * 0.26} />;
      })}
      {leaf
        ? [2, 4, 6].map((i) => {
            const j = (i + 0.5) / n;
            const dir = (i + k) % 2 ? 1 : -1;
            const sway = Math.sin(t * 0.9 + i + k) * 4;
            return (
              <g key={`lf${i}`} transform={`translate(${px(j)} ${py(j)}) rotate(${dir * (50 + sway)})`} fill={leaf}>
                <path d="M0 0 Q18 -16 70 0 Q18 12 0 0 Z" />
                <path d="M0 0 Q14 -14 56 -26 Q18 -2 0 0 Z" opacity={0.85} />
              </g>
            );
          })
        : null}
    </g>
  );
};

const Bamboo: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const fill = mix(c.near, "#8FD0A0", 0.35);
  const node = mix(fill, "#4E8A60", 0.4);
  const hi = mix(fill, "#FFFFFF", 0.55);
  const leaf = mix(c.near, "#7CC48C", 0.3);
  const back = mix(c.far, c.mid, 0.6);
  const chew = Math.sin(t * 3.2);
  const px = 1690;
  const blk = mix("#4A4458", c.mid, 0.25);
  const white = mix("#FFFFFF", c.near, 0.1);
  return (
    <>
      <SkyM {...p} clouds={2} />
      <path d={hills(640, 100, 340, 1.1 + t * 0.003)} fill={c.far} />
      {/* misty stalks far away */}
      {Array.from({ length: 14 }, (_, k) => (
        <Stalk key={`b${k}`} x={90 + k * 140 + (k % 3) * 20} w={22} top={-20} t={t} k={k + 9} fill={back} node={mix(back, c.mid, 0.4)} hi={mix(back, "#FFFFFF", 0.4)} amp={14} opacity={k > 2 && k < 11 ? 0.28 : 0.65} />
      ))}
      <path d={hills(760, 80, 260, 2.2)} fill={c.mid} opacity={0.9} />
      {/* soft rays through the stalks by day */}
      {time === "day" || time === "sunset"
        ? [0, 1, 2].map((k) => (
            <path key={`ry${k}`} d={`M${1450 + k * 90} 0 L${1530 + k * 90} 0 L${900 + k * 80} ${GROUND} L${760 + k * 80} ${GROUND} Z`} fill="#FFFFFF" opacity={0.07 + 0.04 * Math.sin(t * 0.3 + k * 2)} />
          ))
        : null}
      {[
        [60, 38, 0, 28],
        [150, 30, 1, 22],
        [236, 34, 2, 24],
        [1580, 30, 3, 24],
        [1860, 38, 4, 28],
      ].map(([x, w, k, amp]) => (
        <Stalk key={`s${k}`} x={x} w={w} top={-40} t={t} k={k} fill={fill} node={node} hi={hi} leaf={leaf} amp={amp} />
      ))}
      {/* a panda chewing a bamboo stalk */}
      <g transform={`translate(${px} ${GROUND + 2})`}>
        <ellipse cx={0} cy={-6} rx={92} ry={12} fill={mix(c.ground, "#6A5A7A", 0.2)} opacity={0.35} />
        <ellipse cx={-42} cy={-24} rx={34} ry={26} fill={blk} />
        <ellipse cx={42} cy={-24} rx={34} ry={26} fill={blk} />
        <ellipse cx={0} cy={-82} rx={72} ry={82} fill={white} />
        <ellipse cx={0} cy={-66} rx={46} ry={52} fill={mix(white, "#FFFFFF", 0.6)} />
        <g transform={`translate(0 ${(chew * 1.5).toFixed(2)})`}>
          <path d="M-14 -150 L-14 -80" stroke={fill} strokeWidth={16} strokeLinecap="round" transform="rotate(14 0 -110)" />
          <path d="M-14 -150 L-14 -80" stroke={hi} strokeWidth={4} strokeLinecap="round" transform="rotate(14 0 -110) translate(-4 0)" opacity={0.6} />
          <path d="M-22 -168 Q10 -184 38 -166 Q10 -160 -22 -168 Z" fill={leaf} transform="rotate(14 0 -110)" />
        </g>
        <ellipse cx={-52} cy={-84} rx={20} ry={36} fill={blk} transform="rotate(30 -52 -84)" />
        <ellipse cx={52} cy={-84} rx={20} ry={36} fill={blk} transform="rotate(-30 52 -84)" />
        <g transform={`translate(0 ${(-chew * 1.2).toFixed(2)})`}>
          <circle cx={-44} cy={-230} r={19} fill={blk} />
          <circle cx={44} cy={-230} r={19} fill={blk} />
          <ellipse cx={0} cy={-190} rx={62} ry={54 + chew * 1.2} fill={white} />
          <ellipse cx={-24} cy={-192} rx={14} ry={19} fill={blk} transform="rotate(22 -24 -192)" />
          <ellipse cx={24} cy={-192} rx={14} ry={19} fill={blk} transform="rotate(-22 24 -192)" />
          <circle cx={-22} cy={-194} r={5.5} fill="#FFFFFF" />
          <circle cx={22} cy={-194} r={5.5} fill="#FFFFFF" />
          <circle cx={-21} cy={-193} r={2.6} fill={blk} />
          <circle cx={23} cy={-193} r={2.6} fill={blk} />
          <ellipse cx={0} cy={-174} rx={10} ry={7} fill={blk} />
          <path d={`M-12 ${-166 + chew} Q0 ${-152 + chew * 2} 12 ${-166 + chew}`} stroke={blk} strokeWidth={3.5} fill="none" strokeLinecap="round" />
          <circle cx={-40} cy={-170} r={8} fill="#FFB0A8" opacity={0.5} />
          <circle cx={40} cy={-170} r={8} fill="#FFB0A8" opacity={0.5} />
        </g>
      </g>
      {/* bamboo leaves falling */}
      {Array.from({ length: 16 }, (_, k) => {
        const span = GROUND + 100;
        const y = loop(random(`bly${k}`) * span + t * (8 + random(`bls${k}`) * 4), span) - 50;
        const x = random(`blx${k}`) * W + Math.sin(t * 0.9 + k * 1.6) * 60;
        return (
          <path key={`fl${k}`} d="M-16 0 Q0 -8 18 0 Q0 7 -16 0 Z" fill={leaf} opacity={0.9} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.sin(t * 0.9 + k * 1.6 + 1.5) * 50 + 10).toFixed(1)})`} />
        );
      })}
      {time === "night" ? <Stars n={14} t={t} color={c.light} bottom={300} seed="bam" /> : null}
    </>
  );
};

/* ---------- savanna ---------- */
const Giraffe: React.FC<{ x: number; y: number; s: number; t: number; k: number; fur: string; spot: string; nib?: number; target?: readonly [number, number] }> = ({ x, y, s, t, k, fur, spot, nib = 0, target = [60, -330] }) => {
  const sway = Math.sin(t * 0.35 + k * 1.2);
  const rest: readonly [number, number] = [34 + sway * 10, -240 + Math.sin(t * 0.7 + k) * 3];
  const head: readonly [number, number] = [rest[0] + (target[0] - rest[0]) * nib, rest[1] + (target[1] - rest[1]) * nib + Math.sin(t * 5) * 2.5 * nib];
  const sh: readonly [number, number] = [36, -86];
  const ctrl: readonly [number, number] = [22 + sway * 4 + nib * 6, -170];
  const neck = `M${sh[0]} ${sh[1]} Q${ctrl[0]} ${ctrl[1]} ${head[0]} ${head[1] + 14}`;
  const leg = (lx: number, ph: number) => <rect x={lx} y={-70} width={15} height={76 + Math.sin(t * 0.3 + ph) * 0} rx={7} fill={fur} />;
  const bl = blinkAt(t, k);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {leg(-56, 0)}
      {leg(-32, 1)}
      {leg(22, 2)}
      {leg(46, 3)}
      <path d="M-62 -78 Q-92 -62 -88 -30" stroke={fur} strokeWidth={8} fill="none" strokeLinecap="round" />
      <circle cx={-88} cy={-26} r={7} fill={spot} />
      <ellipse cx={-6} cy={-90} rx={74} ry={44} fill={fur} />
      {[
        [-40, -100, 11],
        [-6, -78, 9],
        [24, -108, 10],
        [-34, -72, 7],
        [48, -86, 7],
      ].map(([sx, sy, r], i) => (
        <ellipse key={i} cx={sx} cy={sy} rx={r} ry={r * 0.8} fill={spot} />
      ))}
      <path d={neck} stroke={fur} strokeWidth={34} fill="none" strokeLinecap="round" />
      <path d={neck} stroke={spot} strokeWidth={5} strokeDasharray="1 34" fill="none" strokeLinecap="round" opacity={0.9} />
      <g transform={`translate(${head[0].toFixed(1)} ${head[1].toFixed(1)}) rotate(${(8 + nib * 20 + sway * 3).toFixed(1)})`}>
        <ellipse cx={4} cy={0} rx={30} ry={21} fill={fur} />
        <ellipse cx={22} cy={8} rx={19} ry={13} fill={mix(fur, "#FFFFFF", 0.4)} />
        <circle cx={-14} cy={-24} r={5} fill={spot} />
        <circle cx={6} cy={-26} r={5} fill={spot} />
        <path d="M-14 -20 V-14 M6 -22 V-14" stroke={fur} strokeWidth={5} />
        <ellipse cx={-22} cy={-4} rx={9} ry={5} fill={spot} transform="rotate(30 -22 -4)" />
        <ellipse cx={-2} cy={-5} rx={3.8} ry={3.8 * (1 - bl * 0.9)} fill="#4A3A52" />
        <circle cx={26} cy={6} r={2.2} fill="#8A6A58" />
        <path d="M14 12 Q22 18 30 12" stroke="#8A6A58" strokeWidth={2.8} fill="none" strokeLinecap="round" />
        <circle cx={10} cy={8} r={4} fill="#FFB0A8" opacity={0.55} />
      </g>
    </g>
  );
};
const Acacia: React.FC<{ x: number; s: number; t: number; k: number; trunk: string; leaf: string; top: string }> = ({ x, s, t, k, trunk, leaf, top }) => {
  const dx = Math.sin(t * 0.25 + k) * 3;
  return (
    <g>
      <path d={`M${x} ${GROUND + 6} Q${x - 14 * s} ${GROUND - 110 * s} ${x - 34 * s} ${GROUND - 230 * s}`} stroke={trunk} strokeWidth={24 * s} strokeLinecap="round" fill="none" />
      <path d={`M${x - 6 * s} ${GROUND - 100 * s} Q${x + 18 * s} ${GROUND - 170 * s} ${x + 56 * s} ${GROUND - 250 * s}`} stroke={trunk} strokeWidth={17 * s} strokeLinecap="round" fill="none" />
      <g transform={`translate(${dx.toFixed(2)} 0)`}>
        <ellipse cx={x + 8 * s} cy={GROUND - 262 * s} rx={200 * s} ry={46 * s} fill={leaf} />
        <ellipse cx={x + 20 * s} cy={GROUND - 288 * s} rx={150 * s} ry={34 * s} fill={top} />
        <ellipse cx={x - 40 * s} cy={GROUND - 296 * s} rx={60 * s} ry={9 * s} fill="#FFFFFF" opacity={0.25} />
      </g>
    </g>
  );
};

const Savanna: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const trunk = mix(c.ground, "#8A6448", 0.55);
  const leaf = mix(c.near, "#8FB46A", 0.3);
  const top = mix(leaf, c.far, 0.45);
  const fur = mix("#F4BE62", c.mid, 0.12);
  const spot = mix("#C97E48", c.mid, 0.15);
  const grass = mix("#EACB72", c.mid, 0.3);
  // the near giraffe nibbles the acacia every 14 beats
  const nu = loop(t + 5, 14);
  const nib = smooth(nu / 1.8) * (1 - smooth((nu - 7) / 1.8));
  const acx = 150;
  return (
    <>
      <SkyM {...p} clouds={2} />
      <path d={hills(670, 90, 360, 0.3 + t * 0.003)} fill={c.far} />
      {/* a far giraffe and tiny far acacias on the horizon */}
      <Giraffe x={1500} y={hillY(1500, 670, 90, 360, 0.3 + t * 0.003) + 14} s={0.5} t={t} k={3} fur={mix(fur, c.far, 0.3)} spot={mix(spot, c.far, 0.3)} />
      {[760, 1060, 1260].map((x, k) => {
        const y = hillY(x, 670, 90, 360, 0.3 + t * 0.003) + 10;
        return <ellipse key={k} cx={x} cy={y - 52} rx={44} ry={11} fill={mix(leaf, c.far, 0.6)} />;
      })}
      <path d={hills(750, 80, 300, 2.0 + t * 0.004)} fill={c.mid} />
      {[800, 1180].map((x, k) => {
        const y = hillY(x, 750, 80, 300, 2.0 + t * 0.004) + 10;
        return <path key={`tr${k}`} d={`M${x} ${y} V${y - 46}`} stroke={mix(trunk, c.mid, 0.4)} strokeWidth={6} strokeLinecap="round" />;
      })}
      <Giraffe x={470} y={GROUND - 40} s={1.05} t={t} k={0} fur={fur} spot={spot} nib={nib} target={[-190, -300]} />
      <Acacia x={acx} s={1.05} t={t} k={0} trunk={trunk} leaf={leaf} top={top} />
      <Acacia x={1800} s={1.0} t={t} k={1} trunk={trunk} leaf={leaf} top={top} />
      <Acacia x={1650} s={0.6} t={t} k={2} trunk={trunk} leaf={mix(leaf, c.mid, 0.2)} top={mix(top, c.mid, 0.2)} />
      {/* tufts of golden grass */}
      {[60, 330, 600, 1380, 1560, 1730, 1880].map((x, k) => (
        <g key={`g${k}`} transform={`translate(${x} ${GROUND + 6})`} strokeLinecap="round" fill="none" stroke={k % 2 ? grass : mix(grass, c.accent, 0.25)} strokeWidth={7}>
          {[-3, -1.5, 0, 1.5, 3].map((o, i) => {
            const sw = Math.sin(t * 0.6 + k + i * 0.7) * 6;
            return <path key={i} d={`M${o * 6} 0 Q${o * 9 + sw * 0.4} ${-34 - i * 2} ${o * 14 + sw} ${-56 + Math.abs(o) * 6}`} />;
          })}
        </g>
      ))}
      {time === "night" ? <Stars n={22} t={t} color={c.light} bottom={420} seed="sav" /> : null}
    </>
  );
};

/* ---------- dino ---------- */
const Fern: React.FC<{ x: number; s: number; t: number; k: number; fill: string; fill2: string; n?: number }> = ({ x, s, t, k, fill, fill2, n = 7 }) => (
  <g transform={`translate(${x} ${GROUND + 6}) scale(${s})`}>
    {Array.from({ length: n }, (_, i) => {
      const a = ((i / (n - 1)) * 2 - 1) * 70 + Math.sin(t * 0.35 + i * 0.9 + k) * 3;
      const L = 330 - Math.abs(i - (n - 1) / 2) * 20;
      const p0 = [0, 0];
      const p1 = [Math.sin((a * Math.PI) / 180) * L * 0.55, -Math.cos((a * Math.PI) / 180) * L * 0.75];
      const p2 = [Math.sin((a * Math.PI) / 180) * L * 0.95 + Math.sign(a || 1) * 40, -Math.cos((a * Math.PI) / 180) * L * 0.6 + 20];
      const at = (u: number) => [(1 - u) * (1 - u) * p0[0] + 2 * u * (1 - u) * p1[0] + u * u * p2[0], (1 - u) * (1 - u) * p0[1] + 2 * u * (1 - u) * p1[1] + u * u * p2[1]];
      const tan = (u: number) => [2 * (1 - u) * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]), 2 * (1 - u) * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1])];
      let d = "";
      for (let j = 1; j <= 13; j++) {
        const u = j / 14;
        const [qx, qy] = at(u);
        const [tx, ty] = tan(u);
        const m = Math.hypot(tx, ty) || 1;
        const nx = -ty / m;
        const ny = tx / m;
        const len = 46 * (1 - u * 0.75);
        d += `M${(qx - nx * len).toFixed(1)} ${(qy - ny * len).toFixed(1)} L${(qx + nx * len).toFixed(1)} ${(qy + ny * len).toFixed(1)} `;
      }
      return (
        <g key={i}>
          <path d={d} stroke={i % 2 ? fill : fill2} strokeWidth={11} strokeLinecap="round" />
          <path d={`M0 0 Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`} stroke={mix(fill, "#4E8A60", 0.3)} strokeWidth={6} fill="none" strokeLinecap="round" />
        </g>
      );
    })}
  </g>
);

const Dino: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const skin = mix(c.near, "#8FD3B0", 0.35);
  const belly = mix(skin, "#FFFFFF", 0.5);
  const spot = mix(skin, c.mid, 0.5);
  const fern = mix(c.near, "#6FBF8C", 0.35);
  const fern2 = mix(fern, c.mid, 0.4);
  const rock = mix(c.far, "#B8A0AC", 0.4);
  // neck of the long-necked dinosaur
  const sw = Math.sin(t * 0.3);
  const base: readonly [number, number] = [460, 690];
  const head: readonly [number, number] = [520 + sw * 34, 462 + Math.sin(t * 0.6) * 6];
  const mid: readonly [number, number] = [455 + sw * 10, 560];
  const neck = `M${base[0]} ${base[1]} Q${mid[0] - 30} ${mid[1] + 40} ${mid[0] + sw * 6} ${mid[1] - 20} T${head[0] - 6} ${head[1] + 14}`;
  const bl = blinkAt(t, 2);
  // volcano smoke puffs on the beat
  const vx = 1230;
  // egg and baby
  const eu = loop(t, 14);
  const eggRock = eu < 2.2 ? wobble(eu, 15, 1.1) * 9 : 0;
  const peek = smooth((eu - 2.4) / 0.7) * (1 - smooth((eu - 8.6) / 0.8));
  const cap = smooth((eu - 2.2) / 0.5) * (1 - smooth((eu - 9.2) / 0.7));
  const ex = 1600;
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(660, 100, 330, 0.9 + t * 0.003)} fill={c.far} />
      {/* the far volcano */}
      <path d={`M${vx - 270} 740 L${vx - 52} 540 Q${vx} 524 ${vx + 52} 540 L${vx + 270} 740 Z`} fill={mix(rock, c.far, 0.3)} stroke={mix(rock, c.far, 0.3)} strokeWidth={16} strokeLinejoin="round" />
      <ellipse cx={vx} cy={540} rx={56} ry={13} fill={mix(rock, "#8A6A78", 0.3)} />
      {time !== "day" ? <ellipse cx={vx} cy={540} rx={46 + Math.sin(t * 0.8) * 3} ry={9} fill="#FFB27A" opacity={0.85} /> : <ellipse cx={vx} cy={541} rx={40} ry={7} fill="#F2B08A" opacity={0.6} />}
      {Array.from({ length: 4 }, (_, k) => {
        const u = loop(t / 4 + k / 4, 1);
        const r = 16 + u * 48;
        return <circle key={k} cx={vx + Math.sin(u * 4 + k) * 16 + u * 50} cy={520 - u * 250} r={r} fill={mix("#FFFFFF", c.skyBot, time === "night" ? 0.45 : 0.2)} opacity={0.75 * (1 - u) * smooth(u * 6)} />;
      })}
      {/* the long-necked dinosaur, standing behind the hill */}
      <g>
        <path d="M330 690 Q240 700 170 760 Q250 730 340 740 Z" fill={skin} stroke={skin} strokeWidth={22} strokeLinejoin="round" transform={`rotate(${(Math.sin(t * 0.5) * 2).toFixed(2)} 330 700)`} />
        <ellipse cx={400} cy={730} rx={150} ry={84} fill={skin} />
        <ellipse cx={420} cy={770} rx={110} ry={44} fill={belly} />
        {[
          [340, 690],
          [400, 670],
          [460, 686],
          [370, 730],
        ].map(([sx, sy], i) => (
          <ellipse key={i} cx={sx} cy={sy} rx={15} ry={10} fill={spot} />
        ))}
        <path d={neck} stroke={skin} strokeWidth={50} fill="none" strokeLinecap="round" />
        <path d={neck} stroke={belly} strokeWidth={16} fill="none" strokeLinecap="round" opacity={0.55} transform="translate(14 0)" />
        <g transform={`translate(${head[0].toFixed(1)} ${head[1].toFixed(1)}) rotate(${(sw * 5).toFixed(1)})`}>
          <ellipse cx={0} cy={0} rx={44} ry={31} fill={skin} />
          <ellipse cx={22} cy={10} rx={26} ry={17} fill={belly} />
          <ellipse cx={-6} cy={-8} rx={3.8} ry={3.8 * (1 - bl * 0.9)} fill="#4A3A52" />
          <path d="M8 12 Q20 22 32 12" stroke="#4A3A52" strokeWidth={3.4} fill="none" strokeLinecap="round" />
          <circle cx={6} cy={4} r={5} fill="#FFB0A8" opacity={0.6} />
          <circle cx={36} cy={-4} r={2.4} fill="#4A3A52" />
        </g>
      </g>
      <path d={hills(765, 70, 280, 2.4)} fill={c.mid} />
      {/* rocks */}
      {[
        [700, 0.9],
        [1020, 0.6],
      ].map(([x, s], k) => (
        <g key={`rk${k}`} fill={mix(rock, c.mid, 0.4)}>
          <ellipse cx={x} cy={GROUND - 8} rx={50 * s} ry={26 * s} />
          <ellipse cx={x + 30 * s} cy={GROUND - 4} rx={30 * s} ry={16 * s} />
        </g>
      ))}
      <Fern x={90} s={1.0} t={t} k={0} fill={fern} fill2={fern2} />
      <Fern x={300} s={0.55} t={t} k={1} fill={fern2} fill2={fern} n={5} />
      <Fern x={1860} s={1.05} t={t} k={2} fill={fern} fill2={fern2} />
      <Fern x={1700} s={0.6} t={t} k={3} fill={fern2} fill2={fern} n={5} />
      {/* the egg and the baby peeking out */}
      <g transform={`translate(${ex} ${GROUND + 4})`}>
        <ellipse cx={0} cy={-6} rx={78} ry={18} fill={mix(c.ground, "#B8946C", 0.5)} />
        {[-60, -34, -8, 20, 48].map((x, i) => (
          <path key={i} d={`M${x} -4 q${14} -22 ${34} -6`} stroke={wood(c, 0.2)} strokeWidth={9} strokeLinecap="round" fill="none" />
        ))}
        <g transform={`rotate(${eggRock.toFixed(2)} 0 -8)`}>
          <path d="M-42 -14 Q-52 -78 -34 -104 L34 -104 Q52 -78 42 -14 Q0 4 -42 -14 Z" fill="#FFF3DC" />
          <circle cx={-18} cy={-34} r={6} fill="#BDE6C8" />
          <circle cx={16} cy={-52} r={7} fill="#F8C8B8" />
          <circle cx={-6} cy={-20} r={4} fill="#F8C8B8" />
          <ellipse cx={-26} cy={-62} rx={6} ry={16} fill="#FFFFFF" opacity={0.55} />
          {/* baby */}
          <g transform={`translate(0 ${(-104 + (1 - peek) * 70).toFixed(1)})`} opacity={peek > 0.02 ? 1 : 0}>
            <ellipse cx={0} cy={-18} rx={40} ry={36} fill={mix(skin, "#FFFFFF", 0.15)} />
            <ellipse cx={-14} cy={-24} rx={4.2} ry={4.2 * (1 - blinkAt(t, 5) * 0.9)} fill="#4A3A52" />
            <ellipse cx={14} cy={-24} rx={4.2} ry={4.2 * (1 - blinkAt(t, 5) * 0.9)} fill="#4A3A52" />
            <path d="M-10 -8 Q0 2 10 -8" stroke="#4A3A52" strokeWidth={3.2} fill="none" strokeLinecap="round" />
            <circle cx={-26} cy={-12} r={6} fill="#FFB0A8" opacity={0.55} />
            <circle cx={26} cy={-12} r={6} fill="#FFB0A8" opacity={0.55} />
          </g>
          {/* the shell cap pops up while the baby looks out, then settles back */}
          <g transform={`translate(${(cap * 6).toFixed(1)} ${(-104 - cap * 44 + (cap > 0.98 ? Math.sin(t * 2) * 2 : 0)).toFixed(1)}) rotate(${(cap * 24).toFixed(1)} 0 0)`}>
            <path d="M-34 0 L-22 -14 L-10 0 L2 -14 L14 0 L26 -14 L34 0 Q40 -24 24 -44 Q0 -62 -24 -44 Q-40 -24 -34 0 Z" fill="#FFF3DC" />
            <path d="M-34 0 L-22 -14 L-10 0 L2 -14 L14 0 L26 -14 L34 0" stroke="#F0DDBC" strokeWidth={3} fill="none" strokeLinejoin="round" />
          </g>
        </g>
      </g>
      {time === "night" ? <Stars n={20} t={t} color={c.light} bottom={440} seed="din" /> : null}
    </>
  );
};

/* ---------- moon ---------- */
const Crater: React.FC<{ x: number; y: number; rx: number; rim: string; inner: string }> = ({ x, y, rx, rim, inner }) => (
  <g>
    <ellipse cx={x} cy={y} rx={rx} ry={rx * 0.3} fill={inner} />
    <path d={`M${x - rx} ${y} A${rx} ${rx * 0.3} 0 0 1 ${x + rx} ${y}`} fill="none" stroke={rim} strokeWidth={Math.max(3, rx * 0.09)} strokeLinecap="round" />
    <ellipse cx={x + rx * 0.2} cy={y + rx * 0.08} rx={rx * 0.55} ry={rx * 0.12} fill={mix(inner, "#FFFFFF", 0.25)} opacity={0.6} />
  </g>
);

const Moon: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const rim = mix(c.near, "#FFFFFF", 0.55);
  const inner = mix(c.mid, c.far, 0.55);
  const shade = time === "day" ? 0 : time === "sunset" ? 130 : 66;
  // Earth: land and clouds slide round inside a circle
  const ER = 88;
  const ex = 1000;
  const ey = 240;
  const ocean = mix("#7EC4F0", c.skyTop, time === "night" ? 0.25 : 0.05);
  const land = mix("#9ADB9C", c.skyTop, time === "night" ? 0.25 : 0.05);
  const slide = (o: number, sp: number) => loop(o + t * sp, 400) - 200;
  // the flag
  const fx = 1680;
  const fy = hillY(fx, 770, 40, 300, 1.5) + 6;
  // the alien: sits in a crater, crouches, hops (low gravity: slow and high) to the next crater, and back later
  const au = loop(t, 16);
  const ax0 = 110;
  const ax1 = 300;
  const hop = au >= 2 && au < 5.2 ? (au - 2) / 3.2 : au >= 10 && au < 13.2 ? (au - 10) / 3.2 : -1;
  const pos = au < 2 ? 0 : au < 5.2 ? hop : au < 10 ? 1 : au < 13.2 ? 1 - hop : 0;
  const airY = hop >= 0 ? Math.sin(hop * Math.PI) * 120 : 0;
  const landDt = au >= 5.2 && au < 8 ? au - 5.2 : au >= 13.2 ? au - 13.2 : -1;
  // positive = taller and thinner, negative = squashed
  const sq = (au >= 1 && au < 2 ? -smooth(au - 1) * 0.14 : au >= 9 && au < 10 ? -smooth(au - 9) * 0.14 : 0) + (hop >= 0 && hop < 0.5 ? Math.sin(hop * Math.PI) * 0.1 : 0) - (landDt >= 0 ? wobble(landDt, 11, 2.2) * 0.2 : 0);
  const axp = ax0 + (ax1 - ax0) * pos;
  const ayg = hillY(axp, 770, 40, 300, 1.5) + 22;
  const alien = mix("#B6EBA6", c.near, 0.1);
  return (
    <>
      <Stars n={time === "night" ? 70 : 46} t={t} color={c.light} bottom={600} seed="mn" />
      {/* the Earth */}
      <circle cx={ex} cy={ey} r={ER + 26} fill="#BFE6FF" opacity={0.14} />
      <defs>
        <clipPath id="n2-earth">
          <circle cx={ex} cy={ey} r={ER} />
        </clipPath>
      </defs>
      <circle cx={ex} cy={ey} r={ER} fill={ocean} />
      <g clipPath="url(#n2-earth)">
        {[-1, 0].map((w) => (
          <g key={w} transform={`translate(${w * 400} 0)`}>
            <g fill={land}>
              <ellipse cx={ex + slide(80, 3)} cy={ey - 30} rx={50} ry={34} />
              <ellipse cx={ex + slide(40, 3) + 10} cy={ey - 8} rx={26} ry={20} />
              <ellipse cx={ex + slide(260, 3)} cy={ey + 36} rx={44} ry={26} />
              <ellipse cx={ex + slide(170, 3)} cy={ey + 66} rx={30} ry={14} />
            </g>
            <g fill="#FFFFFF" opacity={0.75}>
              <ellipse cx={ex + slide(150, 5)} cy={ey - 56} rx={46} ry={11} />
              <ellipse cx={ex + slide(320, 5)} cy={ey + 10} rx={54} ry={12} />
              <ellipse cx={ex + slide(30, 5)} cy={ey + 54} rx={36} ry={9} />
            </g>
          </g>
        ))}
        <ellipse cx={ex - 34} cy={ey - 50} rx={36} ry={16} fill="#FFFFFF" opacity={0.28} transform={`rotate(-30 ${ex - 34} ${ey - 50})`} />
        {shade ? <circle cx={ex + shade} cy={ey} r={ER + 6} fill={c.skyTop} opacity={0.58} /> : null}
      </g>
      {/* layers of grey ground with craters */}
      <path d={hills(700, 80, 360, 0.6 + t * 0.002)} fill={c.far} />
      <path d={hills(770, 40, 300, 1.5)} fill={c.mid} />
      {[
        [110, 770, 56],
        [300, 770, 56],
        [1090, 724, 40],
        [1300, 706, 26],
        [1530, 720, 54],
        [1840, 736, 70],
        [660, 740, 36],
      ].map(([x, y, rx], k) => (
        <Crater key={k} x={x} y={y + 36} rx={rx} rim={rim} inner={inner} />
      ))}
      <path d={hills(GROUND + 6, 24, 260, 3.1)} fill={c.near} />
      {[
        [90, 40],
        [430, 22],
        [1470, 26],
        [1770, 36],
      ].map(([x, rx], k) => (
        <Crater key={`n${k}`} x={x} y={GROUND - 4} rx={rx} rim={mix(c.near, "#FFFFFF", 0.6)} inner={mix(c.near, c.mid, 0.5)} />
      ))}
      {/* the flag on its pole, with a round light for night */}
      <g>
        <rect x={fx - 3} y={fy - 190} width={6} height={196} rx={3} fill={mix("#FFFFFF", c.near, 0.1)} />
        <circle cx={fx} cy={fy - 194} r={7} fill={mix("#FFFFFF", c.near, 0.1)} />
        {time === "night" ? <circle cx={fx} cy={fy - 194} r={22} fill={c.light} opacity={0.3 + 0.1 * Math.sin(t * 1.4)} /> : null}
        <Flag x={fx + 3} y={fy - 182} t={t} fill={c.accent} w={86} k={1} />
        <circle cx={fx + 30} cy={fy - 168} r={7} fill="#FFFFFF" opacity={0.85} />
        <ellipse cx={fx} cy={fy + 6} rx={44} ry={9} fill={mix(c.mid, "#6A5A8A", 0.2)} opacity={0.5} />
      </g>
      {/* the little alien */}
      <g transform={`translate(${axp.toFixed(1)} ${(ayg - airY).toFixed(1)}) scale(${(1 - sq).toFixed(3)} ${(1 + sq).toFixed(3)})`}>
        <path d={`M0 -48 Q${6 + Math.sin(t * 2) * 4} -66 ${10 + Math.sin(t * 2 + 1) * 8} -76`} stroke={alien} strokeWidth={4} fill="none" strokeLinecap="round" />
        <circle cx={10 + Math.sin(t * 2 + 1) * 8} cy={-78} r={7} fill={c.accent} />
        <ellipse cx={0} cy={-22} rx={36} ry={32} fill={alien} />
        <ellipse cx={-12} cy={-38} rx={12} ry={6} fill="#FFFFFF" opacity={0.35} transform="rotate(-25 -12 -38)" />
        <ellipse cx={-13} cy={-26} rx={9} ry={11 * (1 - blinkAt(t, 4) * 0.9)} fill="#FFFFFF" />
        <ellipse cx={13} cy={-26} rx={9} ry={11 * (1 - blinkAt(t, 4) * 0.9)} fill="#FFFFFF" />
        <circle cx={-12} cy={-25} r={4.4} fill="#4A3A52" />
        <circle cx={14} cy={-25} r={4.4} fill="#4A3A52" />
        <path d="M-9 -8 Q0 2 9 -8" stroke="#4A3A52" strokeWidth={3} fill="none" strokeLinecap="round" />
        <circle cx={-26} cy={-14} r={5} fill="#FFB0A8" opacity={0.55} />
        <circle cx={26} cy={-14} r={5} fill="#FFB0A8" opacity={0.55} />
        <path d={`M-34 -20 Q-46 ${-30 - Math.sin(t * 3) * 6} -44 -42`} stroke={alien} strokeWidth={7} fill="none" strokeLinecap="round" />
        <path d="M34 -20 Q46 -26 44 -36" stroke={alien} strokeWidth={7} fill="none" strokeLinecap="round" />
      </g>
    </>
  );
};

export const NATURE2_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  orchard: Orchard,
  pond: Pond,
  autumn: Autumn,
  bamboo: Bamboo,
  savanna: Savanna,
  dino: Dino,
  moon: Moon,
};
