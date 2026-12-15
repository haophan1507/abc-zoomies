// Eight more shared places (desert, mountain, candy, castle, playground, rainbowSky, jungleRiver, circus), drawn the same
// way as Scenery.tsx: a sky, soft layers, a few things at the sides, a calm middle and a plain floor. Pure functions of the
// beat. The small helpers are copies of the ones in Scenery.tsx (kept here so that file stays as it was).
import React from "react";
import { random } from "remotion";
import type { TimeOfDay } from "../places";
import { ACT_FOOT, H, W } from "../stage";
import { mix } from "../theme";
import type { Look } from "./colors";
import type { SharedPlace } from "./places";

const GROUND = ACT_FOOT + 22;
const PASTELS = ["#F6C9D6", "#F6E4B4", "#BFE6D0", "#C4DCF4", "#D9CCF2", "#F8D2B8"];
type P = { c: Look; t: number; time: TimeOfDay };

const drift = (x0: number, t: number, speed: number, span: number) => ((((x0 - t * speed) % span) + span) % span) - (span - W) / 2;
const loop = (v: number, span: number) => ((v % span) + span) % span;
const twinkle = (t: number, k: number, pace = 0.7) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * pace + k * 1.9), 2);
const hills = (y: number, amp: number, wave: number, phase: number) => {
  let d = `M0 ${H} L0 ${y}`;
  for (let x = 0; x <= W; x += 40) d += ` L${x} ${(y - amp * (0.5 + 0.5 * Math.sin(x / wave + phase)) - amp * 0.25 * Math.sin(x / (wave * 0.37) + phase * 2.1)).toFixed(1)}`;
  return `${d} L${W} ${H} Z`;
};
const Cloud: React.FC<{ x: number; y: number; s: number; fill: string; opacity?: number }> = ({ x, y, s, fill, opacity = 1 }) => (
  <g transform={`translate(${x.toFixed(1)} ${y}) scale(${s})`} fill={fill} opacity={opacity}>
    <ellipse cx={0} cy={0} rx={90} ry={34} />
    <ellipse cx={-46} cy={-22} rx={46} ry={34} />
    <ellipse cx={22} cy={-34} rx={58} ry={44} />
    <ellipse cx={78} cy={-10} rx={40} ry={26} />
  </g>
);
const Stars: React.FC<{ n: number; t: number; color: string; bottom: number; seed: string }> = ({ n, t, color, bottom, seed }) => (
  <>
    {Array.from({ length: n }, (_, k) => (
      <circle key={k} cx={random(`${seed}x${k}`) * W} cy={random(`${seed}y${k}`) * bottom} r={2 + random(`${seed}r${k}`) * 3.5} fill={color} opacity={twinkle(t, k)} />
    ))}
  </>
);
const Glow: React.FC<{ t: number; color: string; n: number; top: number; bottom: number }> = ({ t, color, n, top, bottom }) => (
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
const SkyM: React.FC<P & { clouds?: number; tint?: string }> = ({ c, t, time, clouds = 4, tint }) => {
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
const Peak: React.FC<{ x: number; y: number; w: number; h: number; fill: string; snow?: string }> = ({ x, y, w, h, fill, snow }) => (
  <g strokeLinejoin="round">
    <path d={`M${x - w / 2} ${y} L${x} ${y - h} L${x + w / 2} ${y} Z`} fill={fill} stroke={fill} strokeWidth={24} />
    {snow ? <path d={`M${x - w * 0.14} ${y - h * 0.72} L${x} ${y - h} L${x + w * 0.14} ${y - h * 0.72} L${x + w * 0.05} ${y - h * 0.78} L${x} ${y - h * 0.7} L${x - w * 0.06} ${y - h * 0.79} Z`} fill={snow} stroke={snow} strokeWidth={10} /> : null}
  </g>
);

const Flag: React.FC<{ x: number; y: number; t: number; fill: string; w?: number; k?: number }> = ({ x, y, t, fill, w = 80, k = 0 }) => {
  const a = Math.sin(t * 1.1 + k) * 7;
  const h = w * 0.38;
  return <path transform={`translate(${x} ${y})`} d={`M0 0 Q${w / 4} ${a} ${w / 2} 0 Q${(w * 3) / 4} ${-a} ${w} 0 L${w} ${h} Q${(w * 3) / 4} ${h - a} ${w / 2} ${h} Q${w / 4} ${h + a} 0 ${h} Z`} fill={fill} />;
};

/* ---------- desert ---------- */
const Cactus: React.FC<{ x: number; y: number; h: number; fill: string; flower: string; sway: number }> = ({ x, y, h, fill, flower, sway }) => {
  const w = h * 0.2;
  return (
    <g transform={`rotate(${sway.toFixed(2)} ${x} ${y})`}>
      <g fill="none" stroke={fill} strokeWidth={w * 0.7} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${x - w / 2} ${y - h * 0.42} H${x - w * 1.5} V${y - h * 0.7}`} />
        <path d={`M${x + w / 2} ${y - h * 0.3} H${x + w * 1.6} V${y - h * 0.58}`} />
      </g>
      <rect x={x - w / 2} y={y - h} width={w} height={h} rx={w / 2} fill={fill} />
      <circle cx={x} cy={y - h - 4} r={w * 0.38} fill={flower} />
      <path d={`M${x - w * 0.15} ${y - h * 0.9} V${y - h * 0.1} M${x + w * 0.15} ${y - h * 0.9} V${y - h * 0.1}`} stroke={mix(fill, "#FFFFFF", 0.3)} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
};

const Desert: React.FC<P> = (p) => {
  const { c, t, time } = p;
  return (
    <>
      <SkyM {...p} clouds={2} />
      <path d={hills(690, 90, 430, 0.8 + t * 0.003)} fill={c.far} />
      <path d={hills(765, 70, 340, 2.9)} fill={c.mid} />
      {/* a little pyramid far away */}
      <path d={`M1180 700 L1250 610 L1320 700 Z`} fill={mix(c.far, c.mid, 0.5)} />
      {[0, 1, 2].map((k) => {
        const x = drift(k * 800 + 200, t, 5, 2400);
        return <path key={k} d={`M${x} ${520 + k * 40} q60 -16 120 0 t120 0`} fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.3} />;
      })}
      {[
        [140, 1.0],
        [330, 0.65],
        [1600, 0.75],
        [1790, 1.1],
      ].map(([x, s], k) => (
        <Cactus key={k} x={x} y={GROUND + 6} h={330 * s} fill={c.near} flower={c.accent} sway={Math.sin(t * 0.3 + k * 1.3) * 1} />
      ))}
      {[470, 1470].map((x, k) => (
        <g key={`r${k}`} fill={mix(c.mid, "#9A7650", 0.3)}>
          <ellipse cx={x} cy={GROUND - 4} rx={44} ry={20} />
          <ellipse cx={x + 36} cy={GROUND - 10} rx={26} ry={14} />
        </g>
      ))}
      {time === "night" ? <Stars n={20} t={t} color={c.light} bottom={420} seed="dsx" /> : null}
    </>
  );
};

/* ---------- mountain ---------- */
const Mountain: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const snow = time === "night" ? mix("#FFFFFF", c.skyTop, 0.35) : "#FFFFFF";
  const water = mix(c.skyBot, "#8FD0D8", 0.5);
  return (
    <>
      <SkyM {...p} clouds={3} />
      {[
        [260, 460, 330],
        [700, 560, 400],
        [1280, 600, 380],
        [1700, 500, 350],
      ].map(([x, w, h], k) => (
        <Peak key={`f${k}`} x={x} y={730} w={w} h={h} fill={c.far} snow={snow} />
      ))}
      {[
        [90, 520, 240],
        [520, 440, 210],
        [1500, 560, 250],
        [1850, 440, 230],
      ].map(([x, w, h], k) => (
        <Peak key={`m${k}`} x={x} y={760} w={w} h={h} fill={c.mid} snow={k % 2 ? undefined : snow} />
      ))}
      <rect x={0} y={735} width={W} height={GROUND - 735 + 4} fill={water} />
      <rect x={0} y={735} width={W} height={10} fill={mix(water, "#FFFFFF", 0.3)} />
      {[0, 1, 2].map((r) => {
        const y = 770 + r * 22;
        let d = "";
        for (let x = -40; x <= W + 40; x += 40) d += `${x === -40 ? "M" : "L"}${x} ${(y + Math.sin(x / 90 + t * 0.4 + r * 1.7) * 4).toFixed(1)} `;
        return <path key={r} d={d} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.35 - r * 0.07} />;
      })}
      {[
        [90, 440],
        [330, 340],
        [1620, 380],
        [1830, 470],
      ].map(([x, h], k) => (
        <g key={`p${k}`} transform={`rotate(${(Math.sin(t * 0.3 + k * 1.6) * 1.2).toFixed(2)} ${x} ${GROUND})`}>
          <rect x={x - 10} y={GROUND - 60} width={20} height={60} fill={mix(c.near, "#7A5A48", 0.5)} />
          {[0, 1, 2].map((j) => (
            <path key={j} d={`M${x} ${GROUND - h + j * h * 0.22} L${x + 70 - j * 6 + j * 22} ${GROUND - 40 - (2 - j) * h * 0.2} L${x - 70 + j * 6 - j * 22} ${GROUND - 40 - (2 - j) * h * 0.2} Z`} fill={mix(c.near, "#3E6A58", 0.25 + j * 0.05)} stroke={mix(c.near, "#3E6A58", 0.25)} strokeWidth={10} strokeLinejoin="round" />
          ))}
        </g>
      ))}
      {time === "day"
        ? [0, 1].map((k) => {
            const x = drift(k * 900 + 300, t, 3, 2000);
            const y = 330 + k * 50 + Math.sin(t * 0.7 + k) * 8;
            const f = 9 + Math.sin(t * 2 + k) * 5;
            return <path key={`b${k}`} d={`M${x - 24} ${y - f} Q${x - 10} ${y - 4} ${x} ${y} Q${x + 10} ${y - 4} ${x + 24} ${y - f}`} fill="none" stroke={mix(c.skyTop, "#5A6A88", 0.5)} strokeWidth={5} strokeLinecap="round" />;
          })
        : null}
      {time === "night" ? <Glow t={t} color={c.light} n={10} top={400} bottom={GROUND - 60} /> : null}
    </>
  );
};

/* ---------- candy ---------- */
const Lollipop: React.FC<{ x: number; y: number; h: number; r: number; fill: string; stripe: string; sway: number }> = ({ x, y, h, r, fill, stripe, sway }) => {
  let d = "";
  for (let a = 0; a <= Math.PI * 6; a += 0.3) d += `${a === 0 ? "M" : "L"}${(x + Math.cos(a) * (a / (Math.PI * 6)) * (r - 6)).toFixed(1)} ${(y - h + Math.sin(a) * (a / (Math.PI * 6)) * (r - 6)).toFixed(1)} `;
  return (
    <g transform={`rotate(${sway.toFixed(2)} ${x} ${y})`}>
      <rect x={x - 8} y={y - h} width={16} height={h} rx={8} fill="#FFFFFF" />
      <circle cx={x} cy={y - h} r={r} fill={fill} />
      <path d={d} fill="none" stroke={stripe} strokeWidth={r * 0.17} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
};

const Candy: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const cotton = time === "night" ? mix(c.skyBot, "#FFFFFF", 0.25) : mix("#FFFFFF", c.far, 0.5);
  const stripe = mix("#FFFFFF", c.accent, 0.3);
  return (
    <>
      <SkyM {...p} clouds={4} tint={cotton} />
      <path d={hills(660, 140, 300, 0.7 + t * 0.004)} fill={c.far} />
      <path d={hills(750, 90, 250, 2.6 + t * 0.006)} fill={c.mid} />
      {[
        [110, 470, 100, PASTELS[0]],
        [300, 330, 70, PASTELS[2]],
        [1620, 360, 76, PASTELS[4]],
        [1810, 500, 108, PASTELS[1]],
      ].map(([x, h, r, f], k) => (
        <Lollipop key={k} x={x as number} y={GROUND + 6} h={h as number} r={r as number} fill={f as string} stripe={stripe} sway={Math.sin(t * 0.3 + k * 1.5) * 1.4} />
      ))}
      {[
        [470, 50, c.accent],
        [530, 34, PASTELS[3]],
        [1420, 44, PASTELS[2]],
        [1480, 56, PASTELS[0]],
      ].map(([x, r, f], k) => (
        <g key={`g${k}`}>
          <path d={`M${(x as number) - (r as number)} ${GROUND} A${r} ${r} 0 0 1 ${(x as number) + (r as number)} ${GROUND} Z`} fill={f as string} />
          {[-0.4, 0, 0.4].map((o) => (
            <circle key={o} cx={(x as number) + o * (r as number)} cy={GROUND - (r as number) * (0.5 + 0.15 * (1 - Math.abs(o)))} r={3} fill="#FFFFFF" opacity={0.7} />
          ))}
        </g>
      ))}
      {Array.from({ length: 22 }, (_, k) => {
        const span = GROUND + 80;
        const y = loop(random(`spy${k}`) * span + t * (3 + random(`sps${k}`) * 2), span) - 40;
        const x = random(`spx${k}`) * W + Math.sin(t * 0.35 + k) * 24;
        return <rect key={`s${k}`} x={x - 9} y={y - 3.5} width={18} height={7} rx={3.5} fill={PASTELS[k % PASTELS.length]} opacity={0.9} transform={`rotate(${(t * 10 + k * 47) % 360} ${x} ${y})`} />;
      })}
      {time === "night" ? <Stars n={30} t={t} color={c.light} bottom={460} seed="cdy" /> : null}
    </>
  );
};

/* ---------- castle ---------- */
const Tower: React.FC<{ x: number; base: number; w: number; h: number; wall: string; roof: string; t: number; k: number; flag: string; win: string }> = ({ x, base, w, h, wall, roof, t, k, flag, win }) => (
  <g>
    <rect x={x - w / 2} y={base - h} width={w} height={h} fill={wall} />
    <path d={`M${x - w * 0.62} ${base - h + 4} L${x} ${base - h - w * 1.1} L${x + w * 0.62} ${base - h + 4} Z`} fill={roof} stroke={roof} strokeWidth={10} strokeLinejoin="round" />
    <rect x={x - 2} y={base - h - w * 1.1 - 70} width={4} height={72} fill={mix(wall, "#7A6A88", 0.5)} />
    <Flag x={x + 2} y={base - h - w * 1.1 - 70} t={t} k={k} fill={flag} w={54} />
    <rect x={x - 11} y={base - h + h * 0.25} width={22} height={38} rx={11} fill={win} />
  </g>
);

const Castle: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const wall = mix(c.near, "#C9B4E6", 0.55);
  const roof = mix(c.accent, "#8A6AA8", 0.3);
  const win = time === "night" ? c.light : mix(wall, "#6A5A90", 0.45);
  const base = GROUND - 90;
  return (
    <>
      <SkyM {...p} clouds={4} />
      <path d={hills(690, 100, 330, 1.0 + t * 0.003)} fill={c.far} />
      <ellipse cx={1520} cy={GROUND + 60} rx={470} ry={230} fill={c.mid} />
      <rect x={1400} y={base - 230} width={240} height={240} fill={wall} />
      {[0, 1, 2, 3, 4].map((k) => (
        <rect key={k} x={1400 + k * 50} y={base - 252} width={30} height={26} rx={4} fill={wall} />
      ))}
      <path d={`M1480 ${base + 10} V${base - 70} a40 40 0 0 1 80 0 V${base + 10} Z`} fill={mix(wall, "#6A5A90", 0.5)} />
      <Tower x={1390} base={base + 10} w={90} h={330} wall={wall} roof={roof} t={t} k={0} flag={c.accent} win={win} />
      <Tower x={1650} base={base + 10} w={90} h={300} wall={wall} roof={roof} t={t} k={2} flag={PASTELS[3]} win={win} />
      <Tower x={1520} base={base - 220} w={80} h={120} wall={wall} roof={roof} t={t} k={4} flag={PASTELS[1]} win={win} />
      <path d={hills(GROUND - 4, 24, 280, 0.4)} fill={c.mid} />
      {[160, 340].map((x, k) => (
        <g key={`t${k}`} transform={`rotate(${(Math.sin(t * 0.3 + k * 1.4) * 1.4).toFixed(2)} ${x} ${GROUND})`}>
          <rect x={x - 12} y={GROUND - 180} width={24} height={180} rx={10} fill={mix(c.mid, "#8A6448", 0.45)} />
          <circle cx={x} cy={GROUND - 240} r={92 - k * 14} fill={mix(c.mid, "#3E6A58", 0.15)} />
        </g>
      ))}
      {/* bunting of little flags along the left hill */}
      {Array.from({ length: 6 }, (_, k) => (
        <Flag key={`b${k}`} x={560 + k * 80} y={GROUND - 210} t={t} k={k * 0.7} fill={PASTELS[k % PASTELS.length]} w={56} />
      ))}
      <path d={`M555 ${GROUND - 214} L1000 ${GROUND - 214}`} stroke={mix(c.mid, "#7A6A88", 0.5)} strokeWidth={4} />
      {time === "night" ? <Stars n={24} t={t} color={c.light} bottom={420} seed="cst" /> : null}
    </>
  );
};

/* ---------- playground ---------- */
const Playground: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const bar = mix(c.near, "#B0705F", 0.15);
  const blue = mix("#9ED3F0", c.skyTop, time === "day" ? 0 : 0.25);
  const sw = (k: number) => Math.sin(t * 0.55 + k * 1.1) * 14;
  return (
    <>
      <SkyM {...p} clouds={4} />
      <path d={hills(670, 110, 300, 1.4 + t * 0.003)} fill={c.far} />
      <path d={hills(760, 80, 250, 0.5)} fill={c.mid} />
      {/* swings */}
      <g>
        <path d={`M120 ${GROUND} L210 ${GROUND - 320} L300 ${GROUND}`} fill="none" stroke={bar} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
        <path d={`M300 ${GROUND} L390 ${GROUND - 320} L480 ${GROUND}`} fill="none" stroke={bar} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
        <rect x={200} y={GROUND - 332} width={200} height={20} rx={10} fill={bar} />
        {[250, 350].map((x, k) => (
          <g key={k} transform={`rotate(${sw(k)} ${x} ${GROUND - 322})`}>
            <path d={`M${x - 20} ${GROUND - 322} V${GROUND - 120} M${x + 20} ${GROUND - 322} V${GROUND - 120}`} stroke={mix(c.far, "#8A7A98", 0.4)} strokeWidth={4} />
            <rect x={x - 30} y={GROUND - 124} width={60} height={14} rx={7} fill={k ? c.accent : PASTELS[0]} />
          </g>
        ))}
      </g>
      {/* slide */}
      <g>
        <path d={`M1560 ${GROUND} V${GROUND - 280} M1640 ${GROUND} V${GROUND - 280}`} stroke={bar} strokeWidth={14} strokeLinecap="round" />
        {[1, 2, 3, 4].map((k) => (
          <path key={k} d={`M1560 ${GROUND - k * 60} H1640`} stroke={bar} strokeWidth={8} strokeLinecap="round" />
        ))}
        <rect x={1550} y={GROUND - 292} width={100} height={16} rx={8} fill={c.accent} />
        <path d={`M1650 ${GROUND - 270} Q1780 ${GROUND - 240} 1850 ${GROUND - 24}`} fill="none" stroke={blue} strokeWidth={44} strokeLinecap="round" />
        <path d={`M1650 ${GROUND - 292} Q1790 ${GROUND - 260} 1862 ${GROUND - 40}`} fill="none" stroke={mix(blue, "#FFFFFF", 0.4)} strokeWidth={8} strokeLinecap="round" />
      </g>
      {/* a ball bouncing gently in the corner of the yard */}
      <g transform={`translate(1380 ${GROUND - 40 - Math.abs(Math.sin(t * 0.5)) * 40})`}>
        <circle r={32} fill="#FFFFFF" />
        <path d="M-32 0 A32 32 0 0 1 0 -32 L0 0Z" fill={c.accent} />
        <path d="M32 0 A32 32 0 0 1 0 32 L0 0Z" fill={blue} />
      </g>
      {time === "night" ? <Glow t={t} color={c.light} n={12} top={320} bottom={GROUND - 60} /> : null}
    </>
  );
};

/* ---------- rainbowSky ---------- */
const RainbowSky: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const cols = ["#F7A8B8", "#F9C79C", "#FBEAA0", "#B8E3B4", "#A9D4F2", "#C9B4EA"];
  const op = (time === "night" ? 0.4 : 0.78) * (0.92 + 0.08 * Math.sin(t * 0.3));
  const cloud = time === "night" ? mix(c.skyBot, "#FFFFFF", 0.3) : time === "sunset" ? mix("#FFFFFF", "#F6C4C0", 0.35) : "#FFFFFF";
  return (
    <>
      <SkyM {...p} clouds={3} />
      {time === "night" ? <Stars n={30} t={t} color={c.light} bottom={520} seed="rbn" /> : null}
      <g opacity={op}>
        {cols.map((f, k) => (
          <circle key={k} cx={1330} cy={830} r={500 - k * 26} fill="none" stroke={f} strokeWidth={30} />
        ))}
      </g>
      <Cloud x={1830} y={800} s={1.5} fill={cloud} />
      <Cloud x={830} y={810} s={1.7} fill={cloud} />
      {[0, 1, 2].map((k) => (
        <Cloud key={`c${k}`} x={drift(k * 900 + 100, t, 2.2, 2700)} y={300 + k * 70} s={1.1 + (k % 2) * 0.4} fill={cloud} opacity={time === "night" ? 0.5 : 0.9} />
      ))}
      {/* a balloon drifting up and down on the left */}
      <g transform={`translate(${260 + Math.sin(t * 0.12) * 40} ${410 + Math.sin(t * 0.22) * 22})`}>
        <ellipse rx={64} ry={78} fill={c.accent} />
        <path d="M-64 0 Q0 -90 64 0" fill="none" stroke={PASTELS[1]} strokeWidth={14} />
        <path d="M-34 70 L-22 112 H22 L34 70" fill="#E6C9A0" />
        <path d="M-30 74 L-22 112 M30 74 L22 112" stroke="#FFFFFF" strokeWidth={3} />
      </g>
      {Array.from({ length: 16 }, (_, k) => {
        const x = random(`rsx${k}`) * W;
        const y = 180 + random(`rsy${k}`) * 520;
        return <path key={`s${k}`} d={`M${x} ${y - 11} L${x + 3} ${y - 3} L${x + 11} ${y} L${x + 3} ${y + 3} L${x} ${y + 11} L${x - 3} ${y + 3} L${x - 11} ${y} L${x - 3} ${y - 3} Z`} fill="#FFFFFF" opacity={twinkle(t, k) * 0.8} />;
      })}
      {/* the cloud floor */}
      {Array.from({ length: 14 }, (_, k) => (
        <circle key={`f${k}`} cx={k * 150 + 20 + Math.sin(t * 0.25 + k) * 6} cy={GROUND + 6 - (k % 3) * 10} r={70 + (k % 4) * 12} fill={c.ground} />
      ))}
    </>
  );
};

/* ---------- jungleRiver ---------- */
const Reed: React.FC<{ x: number; h: number; t: number; k: number; fill: string; head: string }> = ({ x, h, t, k, fill, head }) => (
  <g transform={`rotate(${(Math.sin(t * 0.35 + k * 1.2) * 2.4).toFixed(2)} ${x} ${GROUND})`}>
    <path d={`M${x} ${GROUND} Q${x + 8} ${GROUND - h * 0.5} ${x} ${GROUND - h}`} fill="none" stroke={fill} strokeWidth={8} strokeLinecap="round" />
    <rect x={x - 9} y={GROUND - h - 22} width={18} height={56} rx={9} fill={head} />
  </g>
);

const JungleRiver: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const water = mix(c.skyBot, "#7FCFC4", 0.55);
  const trunk = mix(c.mid, "#8A6448", 0.5);
  return (
    <>
      <SkyM {...p} clouds={3} />
      <path d={hills(650, 120, 290, 0.2 + t * 0.003)} fill={c.far} />
      <path d={hills(735, 70, 230, 2.0)} fill={c.mid} />
      {[110, 280, 1650, 1820].map((x, k) => (
        <g key={`t${k}`} transform={`rotate(${(Math.sin(t * 0.3 + k * 1.5) * 1).toFixed(2)} ${x} ${GROUND})`}>
          <rect x={x - 14} y={GROUND - 420 + (k % 2) * 50} width={28} height={420} rx={12} fill={trunk} />
          <ellipse cx={x} cy={GROUND - 440 + (k % 2) * 50} rx={130} ry={70} fill={c.near} />
          <ellipse cx={x - 70} cy={GROUND - 400 + (k % 2) * 50} rx={80} ry={46} fill={mix(c.near, "#FFFFFF", 0.15)} />
          {[-60, 0, 60].map((o) => (
            <path key={o} d={`M${x + o} ${GROUND - 400 + (k % 2) * 50} q${Math.sin(t * 0.4 + o) * 6} 60 0 120`} stroke={c.near} strokeWidth={5} fill="none" strokeLinecap="round" />
          ))}
        </g>
      ))}
      <rect x={0} y={745} width={W} height={GROUND - 745 + 4} fill={water} />
      <rect x={0} y={745} width={W} height={8} fill={mix(water, "#FFFFFF", 0.35)} />
      {[0, 1, 2].map((r) => {
        const y = 780 + r * 18;
        let d = "";
        for (let x = -40; x <= W + 40; x += 40) d += `${x === -40 ? "M" : "L"}${x} ${(y + Math.sin(x / 80 - t * 0.5 + r * 1.9) * 4).toFixed(1)} `;
        return <path key={r} d={d} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.35 - r * 0.08} />;
      })}
      {[
        [420, 790, 0],
        [560, 765, 1],
        [1370, 770, 2],
        [1520, 795, 3],
      ].map(([x, y, k]) => {
        const by = y + Math.sin(t * 0.5 + k) * 3;
        return (
          <g key={`l${k}`}>
            <ellipse cx={x} cy={by} rx={48} ry={14} fill={mix(c.near, "#B8E6A8", 0.3)} />
            <path d={`M${x} ${by} L${x + 40} ${by - 8} L${x + 40} ${by + 2} Z`} fill={water} />
            {k % 2 ? (
              <g fill={c.accent}>
                {[-14, 0, 14].map((o) => (
                  <ellipse key={o} cx={x - 8 + o} cy={by - 14} rx={8} ry={14} />
                ))}
                <circle cx={x - 8} cy={by - 8} r={5} fill={c.light} />
              </g>
            ) : null}
          </g>
        );
      })}
      {[60, 130, 200, 340, 1560, 1640, 1730, 1860].map((x, k) => (
        <Reed key={`r${k}`} x={x} h={170 + (k % 3) * 50} t={t} k={k} fill={mix(c.near, "#8A9A60", 0.3)} head={mix(c.ground, "#8A6448", 0.5)} />
      ))}
      {time === "night" ? <Glow t={t} color={c.light} n={14} top={320} bottom={GROUND - 80} /> : null}
    </>
  );
};

/* ---------- circus ---------- */
const Tent: React.FC<{ x: number; base: number; w: number; h: number; a: string; b: string; door: string; t: number; k: number }> = ({ x, base, w, h, a, b, door, t, k }) => {
  const n = 8;
  const bh = h * 0.42;
  const eave = base - bh;
  const px = (i: number) => x - w * 0.56 + (i * w * 1.12) / n;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <rect key={`w${i}`} x={x - w / 2 + (i * w) / n} y={eave} width={w / n + 0.5} height={bh} fill={i % 2 ? b : a} />
      ))}
      {Array.from({ length: n }, (_, i) => (
        <path key={`r${i}`} d={`M${x} ${base - h} L${px(i)} ${eave + 4} L${px(i + 1)} ${eave + 4} Z`} fill={i % 2 ? b : a} stroke={i % 2 ? b : a} strokeWidth={3} strokeLinejoin="round" />
      ))}
      <path d={`M${x - w * 0.12} ${base} V${base - bh * 0.55} Q${x} ${base - bh * 0.95} ${x + w * 0.12} ${base - bh * 0.55} V${base} Z`} fill={door} />
      <rect x={x - 2} y={base - h - 66} width={4} height={68} fill={mix(a, "#7A6A88", 0.5)} />
      <Flag x={x + 2} y={base - h - 66} t={t} k={k} fill={a} w={52} />
    </g>
  );
};

const Circus: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const white = mix("#FFFFFF", c.mid, 0.25);
  const door = mix(c.near, "#6A4A70", 0.45);
  return (
    <>
      <SkyM {...p} clouds={3} />
      {time === "night"
        ? [0, 1].map((k) => <path key={`sp${k}`} d={`M${k ? W - 120 : 120} 0 L${k ? 1150 : 770} ${GROUND} L${k ? 1350 : 570} ${GROUND} Z`} fill={c.light} opacity={0.08 + 0.03 * Math.sin(t * 0.4 + k)} />)
        : null}
      <path d={hills(700, 90, 320, 1.7 + t * 0.003)} fill={c.far} />
      <path d={hills(770, 60, 240, 0.6)} fill={mix(c.mid, c.far, 0.3)} />
      <Tent x={330} base={GROUND + 6} w={420} h={400} a={c.near} b={white} door={door} t={t} k={0} />
      <Tent x={1590} base={GROUND + 6} w={300} h={290} a={c.accent} b={white} door={door} t={t} k={2} />
      {/* bunting in two swags */}
      {[0, 1].map((s) => {
        const x0 = s * 960;
        const pts = Array.from({ length: 13 }, (_, i) => [x0 + i * 80, 172 + 56 * Math.sin((i / 12) * Math.PI)]);
        return (
          <g key={`bn${s}`}>
            <path d={`M${pts.map(([x, y]) => `${x} ${y}`).join(" L")}`} fill="none" stroke={mix(c.far, "#7A6A88", 0.5)} strokeWidth={4} />
            {pts.slice(0, 12).map(([x, y], i) => (
              <path key={i} transform={`rotate(${(Math.sin(t * 0.7 + i * 0.8 + s) * 5).toFixed(1)} ${x + 40} ${y + 10})`} d={`M${x + 8} ${y + 2} L${x + 72} ${y + 2 + 6} L${x + 40} ${y + 62} Z`} fill={PASTELS[(i + s) % PASTELS.length]} />
            ))}
          </g>
        );
      })}
      {/* balloons tied beside the big tent and the small one */}
      {[
        [560, 540, PASTELS[0]],
        [610, 500, PASTELS[3]],
        [1400, 560, PASTELS[1]],
        [1450, 510, PASTELS[4]],
      ].map(([x, y, f], k) => {
        const sx = (x as number) + Math.sin(t * 0.3 + k) * 8;
        const sy = (y as number) + Math.sin(t * 0.4 + k * 1.3) * 8;
        return (
          <g key={`bl${k}`}>
            <path d={`M${sx} ${sy + 52} Q${sx + 10} ${sy + 160} ${x} ${GROUND}`} stroke={mix(c.far, "#7A6A88", 0.4)} strokeWidth={3} fill="none" />
            <ellipse cx={sx} cy={sy} rx={36} ry={46} fill={f as string} />
            <ellipse cx={sx - 12} cy={sy - 16} rx={7} ry={12} fill="#FFFFFF" opacity={0.55} />
          </g>
        );
      })}
      {time === "night" ? <Stars n={26} t={t} color={c.light} bottom={380} seed="crc" /> : null}
    </>
  );
};

export const MORE_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  desert: Desert,
  mountain: Mountain,
  candy: Candy,
  castle: Castle,
  playground: Playground,
  rainbowSky: RainbowSky,
  jungleRiver: JungleRiver,
  circus: Circus,
};
