// The shared places (places.ts), drawn in code for any letter set: a sky (or water), two or three soft layers that
// drift or sway slowly with the beat, a few things at the sides (the middle stays calm for the characters), and a
// floor with a light band below it for the words. Colours in colors.ts.
import React from "react";
import { AbsoluteFill, random } from "remotion";
import type { TimeOfDay } from "../places";
import { ACT_FOOT, H, W } from "../stage";
import { mix } from "../theme";
import { lookOf, type Look } from "./colors";
import type { SharedPlace } from "./places";
import { MORE_DRAW } from "./More";
import { NATURE1_DRAW } from "./Nature1";
import { NATURE2_DRAW } from "./Nature2";
import { TOWN1_DRAW } from "./Town1";
import { TOWN2_DRAW } from "./Town2";
import { INDOOR_DRAW } from "./Indoor";

const GROUND = ACT_FOOT + 22;
const PASTELS = ["#F6C9D6", "#F6E4B4", "#BFE6D0", "#C4DCF4", "#D9CCF2", "#F8D2B8"];

type P = { c: Look; t: number; time: TimeOfDay };

/** x of a thing that drifts left at `speed` px per beat and comes round again; span = how far apart repeats are */
const drift = (x0: number, t: number, speed: number, span: number) => ((((x0 - t * speed) % span) + span) % span) - (span - W) / 2;
/** a value that runs 0..span over and over (for things that fall or rise) */
const loop = (v: number, span: number) => ((v % span) + span) % span;
/** 0..1, soft twinkle */
const twinkle = (t: number, k: number, pace = 0.7) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * pace + k * 1.9), 2);

/** a rolling line of hills from y down to the bottom of the frame */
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

/** little glowing dots that wander and twinkle: fireflies, or glowing plankton under the sea */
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

/** sun, sunset sun or moon and stars, and the drifting clouds of the places under an open sky */
const Sky: React.FC<P & { clouds?: number }> = ({ c, t, time, clouds = 5 }) => {
  const cloud = time === "night" ? mix(c.skyBot, "#FFFFFF", 0.25) : time === "sunset" ? mix("#FFFFFF", "#F6B4B0", 0.35) : "#FFFFFF";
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

/** a rounded pine of three tiers, base at (x, y) */
const Pine: React.FC<{ x: number; y: number; h: number; fill: string; snow?: string; sway?: number }> = ({ x, y, h, fill, snow, sway = 0 }) => {
  const w = h * 0.62;
  const tier = (top: number, bot: number, half: number) => `M${x} ${y - top} L${x + half} ${y - bot} L${x - half} ${y - bot} Z`;
  return (
    <g transform={`rotate(${sway.toFixed(2)} ${x} ${y})`}>
      <rect x={x - h * 0.05} y={y - h * 0.18} width={h * 0.1} height={h * 0.18} fill={mix(fill, "#7A5A48", 0.45)} rx={h * 0.03} />
      <g fill={fill} stroke={fill} strokeWidth={h * 0.05} strokeLinejoin="round">
        <path d={tier(h * 0.55, h * 0.15, w / 2)} />
        <path d={tier(h * 0.78, h * 0.4, w * 0.4)} />
        <path d={tier(h, h * 0.62, w * 0.3)} />
      </g>
      {snow ? (
        <g fill={snow} stroke={snow} strokeWidth={h * 0.03} strokeLinejoin="round">
          <path d={tier(h, h * 0.86, w * 0.12)} />
          <path d={`M${x - w * 0.28} ${y - h * 0.62} Q${x} ${y - h * 0.68} ${x + w * 0.28} ${y - h * 0.62} L${x + w * 0.2} ${y - h * 0.66} L${x - w * 0.2} ${y - h * 0.66} Z`} />
          <path d={`M${x - w * 0.38} ${y - h * 0.4} Q${x} ${y - h * 0.47} ${x + w * 0.38} ${y - h * 0.4} L${x + w * 0.28} ${y - h * 0.45} L${x - w * 0.28} ${y - h * 0.45} Z`} />
        </g>
      ) : null}
    </g>
  );
};

const Garden: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const trunk = mix(c.ground, "#8A6448", 0.45);
  return (
    <>
      <Sky {...p} />
      <path d={hills(640, 150, 310, 0.6 + t * 0.004)} fill={c.far} />
      <path d={hills(735, 100, 240, 2.4 + t * 0.008)} fill={c.mid} />
      {[
        [150, 1.1],
        [370, 0.8],
        [1560, 0.85],
        [1790, 1.15],
      ].map(([x, s], k) => (
        <g key={k} transform={`rotate(${(Math.sin(t * 0.3 + k * 1.4) * 1.6).toFixed(2)} ${x} ${GROUND})`}>
          <rect x={x - 16 * s} y={GROUND - 200 * s} width={32 * s} height={200 * s} rx={12 * s} fill={trunk} />
          <circle cx={x} cy={GROUND - 270 * s} r={110 * s} fill={c.near} />
          <circle cx={x - 80 * s} cy={GROUND - 210 * s} r={70 * s} fill={c.near} />
          <circle cx={x + 82 * s} cy={GROUND - 215 * s} r={74 * s} fill={c.near} />
          <circle cx={x - 30 * s} cy={GROUND - 310 * s} r={36 * s} fill={mix(c.near, "#FFFFFF", 0.25)} />
        </g>
      ))}
      {Array.from({ length: 22 }, (_, k) => {
        const x = 40 + k * 88 + random(`gfx${k}`) * 30;
        const y = GROUND - 8 - random(`gfy${k}`) * 20 + Math.sin(t * 0.5 + k) * 3;
        const col = PASTELS[k % PASTELS.length];
        return (
          <g key={k} opacity={time === "night" ? 0.6 : 1}>
            <path d={`M${x} ${GROUND} L${x} ${y}`} stroke={c.mid} strokeWidth={4} />
            {[0, 1, 2, 3, 4].map((j) => (
              <circle key={j} cx={x + Math.cos((j / 5) * Math.PI * 2) * 8} cy={y + Math.sin((j / 5) * Math.PI * 2) * 8} r={6} fill={col} />
            ))}
            <circle cx={x} cy={y} r={5} fill={c.light} />
          </g>
        );
      })}
      {time === "night" ? <Glow t={t} color={c.light} n={16} top={300} bottom={GROUND - 40} /> : null}
    </>
  );
};

const Palm: React.FC<{ x: number; dir: number; t: number; trunk: string; leaf: string }> = ({ x, dir, t, trunk, leaf }) => {
  const topX = x + dir * 70;
  const topY = GROUND - 430;
  const sway = Math.sin(t * 0.35 + x) * 4;
  return (
    <g>
      <path d={`M${x} ${GROUND} Q${x + dir * 10} ${GROUND - 240} ${topX} ${topY}`} fill="none" stroke={trunk} strokeWidth={30} strokeLinecap="round" />
      <g transform={`rotate(${sway.toFixed(2)} ${topX} ${topY})`} fill={leaf}>
        {[-150, -110, -70, -30, 10, 200].map((a, k) => (
          <path key={k} transform={`translate(${topX} ${topY}) rotate(${a})`} d="M0 0 C60 -40 150 -30 200 20 C140 0 70 10 0 0Z" />
        ))}
        <circle cx={topX} cy={topY + 8} r={18} fill={mix(trunk, "#6A4A30", 0.3)} />
      </g>
    </g>
  );
};

const Beach: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const sea = 600;
  return (
    <>
      <Sky {...p} />
      <rect x={0} y={sea} width={W} height={GROUND - sea} fill={c.mid} />
      <rect x={0} y={sea} width={W} height={34} fill={c.far} />
      {time === "sunset"
        ? [0, 1, 2, 3, 4].map((k) => <rect key={k} x={1480 - 130 + k * 14 + Math.sin(t * 0.6 + k) * 10} y={sea + 50 + k * 34} width={260 - k * 28} height={8} rx={4} fill="#FFD3A0" opacity={0.7} />)
        : null}
      {[0, 1, 2, 3].map((r) => {
        const y = sea + 60 + r * 48;
        let d = "";
        for (let x = -40; x <= W + 40; x += 30) d += `${x === -40 ? "M" : "L"}${x} ${(y + Math.sin(x / 70 + t * 0.5 + r * 1.3) * 6).toFixed(1)} `;
        return <path key={r} d={d} fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.45 - r * 0.06} />;
      })}
      <path d={hills(GROUND + 6, 26, 260, 1.2)} fill={c.ground} />
      <Palm x={150} dir={1} t={t} trunk={mix(c.ground, "#9A7650", 0.5)} leaf={c.near} />
      <Palm x={1770} dir={-1} t={t + 3} trunk={mix(c.ground, "#9A7650", 0.5)} leaf={c.near} />
      {time === "day"
        ? [0, 1, 2].map((k) => {
            const x = drift(k * 700 + 300, t, 3, 2100);
            const y = 290 + k * 40 + Math.sin(t * 0.8 + k) * 10;
            const flap = 10 + Math.sin(t * 2 + k) * 6;
            return <path key={k} d={`M${x - 26} ${y - flap} Q${x - 12} ${y - 4} ${x} ${y} Q${x + 12} ${y - 4} ${x + 26} ${y - flap}`} fill="none" stroke={mix(c.skyTop, "#5A6A88", 0.5)} strokeWidth={5} strokeLinecap="round" />;
          })
        : null}
      {/* a striped ball resting at the edge of the sand */}
      <g transform={`translate(420 ${GROUND - 34}) rotate(${(Math.sin(t * 0.4) * 6).toFixed(2)})`}>
        <circle r={34} fill="#FFFFFF" />
        <path d="M-34 0 A34 34 0 0 1 0 -34 L0 0Z" fill={c.accent} />
        <path d="M34 0 A34 34 0 0 1 0 34 L0 0Z" fill={PASTELS[3]} />
      </g>
    </>
  );
};

const Forest: React.FC<P> = (p) => {
  const { c, t, time } = p;
  return (
    <>
      <Sky {...p} clouds={4} />
      <path d={hills(660, 110, 300, 1.1 + t * 0.004)} fill={c.far} />
      {Array.from({ length: 18 }, (_, k) => (
        <Pine key={`f${k}`} x={drift(k * 120, t, 1, 18 * 120)} y={700 + (k % 3) * 8} h={150 + (k % 4) * 24} fill={mix(c.far, c.mid, 0.6)} />
      ))}
      <path d={hills(760, 70, 230, 3.0 + t * 0.006)} fill={c.mid} />
      {[60, 210, 1710, 1870].map((x, k) => (
        <Pine key={`n${k}`} x={x} y={GROUND + 10} h={k % 2 ? 420 : 520} fill={c.near} sway={Math.sin(t * 0.3 + k * 1.7) * 1.2} />
      ))}
      {[340, 1580].map((x, k) => (
        <g key={`m${k}`}>
          <rect x={x - 12} y={GROUND - 52} width={24} height={52} rx={10} fill="#FBF3E6" />
          <path d={`M${x - 48} ${GROUND - 46} Q${x} ${GROUND - 120} ${x + 48} ${GROUND - 46} Z`} fill={c.accent} stroke={c.accent} strokeWidth={8} strokeLinejoin="round" />
          <circle cx={x - 16} cy={GROUND - 72} r={7} fill="#FFFFFF" />
          <circle cx={x + 14} cy={GROUND - 82} r={6} fill="#FFFFFF" />
        </g>
      ))}
      {Array.from({ length: 10 }, (_, k) => {
        const span = GROUND + 100;
        const y = loop(random(`lfy${k}`) * span + t * (3 + random(`lfs${k}`) * 2), span) - 60;
        const x = random(`lfx${k}`) * W + Math.sin(t * 0.4 + k) * 50;
        return <ellipse key={`l${k}`} cx={x} cy={y} rx={14} ry={7} fill={k % 2 ? c.accent : PASTELS[1]} opacity={0.75} transform={`rotate(${(t * 8 + k * 40) % 360} ${x} ${y})`} />;
      })}
      {time === "night" ? <Glow t={t} color={c.light} n={18} top={300} bottom={GROUND - 40} /> : null}
    </>
  );
};

const Snow: React.FC<P> = (p) => {
  const { c, t } = p;
  const white = "#FFFFFF";
  return (
    <>
      <Sky {...p} clouds={4} />
      <path d={hills(650, 140, 320, 0.4 + t * 0.003)} fill={c.far} />
      <path d={hills(750, 90, 240, 2.2 + t * 0.006)} fill={c.mid} />
      {[70, 220, 1690, 1850].map((x, k) => (
        <Pine key={k} x={x} y={GROUND + 10} h={k % 2 ? 380 : 470} fill={c.near} snow={white} sway={Math.sin(t * 0.3 + k) * 1} />
      ))}
      {/* a snowman */}
      <g transform={`translate(420 ${GROUND}) rotate(${(Math.sin(t * 0.3) * 1.5).toFixed(2)})`}>
        <circle cx={0} cy={-62} r={64} fill={white} />
        <circle cx={0} cy={-160} r={46} fill={white} />
        <circle cx={0} cy={-236} r={36} fill={white} />
        <rect x={-40} y={-206} width={80} height={16} rx={8} fill={c.accent} />
        <rect x={14} y={-198} width={16} height={46} rx={8} fill={c.accent} />
        <circle cx={-12} cy={-244} r={5} fill="#5A4E66" />
        <circle cx={12} cy={-244} r={5} fill="#5A4E66" />
        <path d="M0 -234 L30 -228 L0 -222 Z" fill="#FFB27A" />
        {[-150, -120].map((y) => (
          <circle key={y} cx={0} cy={y} r={5} fill="#5A4E66" />
        ))}
      </g>
      {Array.from({ length: 60 }, (_, k) => {
        const span = H + 40;
        const y = loop(random(`sny${k}`) * span + t * (4 + random(`sns${k}`) * 4), span) - 20;
        const x = random(`snx${k}`) * W + Math.sin(t * 0.35 + k * 1.3) * 30;
        return <circle key={`s${k}`} cx={x} cy={y} r={3 + random(`snr${k}`) * 4} fill={white} opacity={0.85} />;
      })}
    </>
  );
};

const Space: React.FC<P> = ({ c, t }) => (
  <>
    {[
      [420, 360, 420],
      [1380, 520, 520],
      [900, 180, 300],
    ].map(([x, y, r], k) => (
      <circle key={`n${k}`} cx={x + Math.sin(t * 0.03 + k) * 60} cy={y} r={r} fill={k % 2 ? c.accent : c.mid} opacity={0.14} />
    ))}
    <Stars n={90} t={t} color={c.light} bottom={760} seed="sp" />
    {/* a shooting star every 16 beats */}
    {(() => {
      const p = loop(t, 16) / 16;
      if (p > 0.18) return null;
      const q = p / 0.18;
      const x = 300 + q * 900;
      const y = 120 + q * 260;
      return <line x1={x} y1={y} x2={x - 150} y2={y - 44} stroke={c.light} strokeWidth={5} strokeLinecap="round" opacity={1 - q} />;
    })()}
    <g transform={`translate(1580 ${250 + Math.sin(t * 0.2) * 10})`}>
      <circle r={96} fill={c.near} />
      <circle cx={-30} cy={-26} r={18} fill={mix(c.near, c.far, 0.35)} />
      <circle cx={28} cy={30} r={12} fill={mix(c.near, c.far, 0.35)} />
      <ellipse rx={170} ry={34} fill="none" stroke={c.accent} strokeWidth={14} transform="rotate(-16)" />
    </g>
    <circle cx={300} cy={190 + Math.sin(t * 0.25 + 2) * 8} r={46} fill={c.accent} />
    <circle cx={284} cy={176 + Math.sin(t * 0.25 + 2) * 8} r={12} fill={mix(c.accent, "#FFFFFF", 0.4)} />
    <path d={hills(720, 60, 380, 0.3)} fill={c.far} />
    <path d={hills(790, 40, 300, 2.5)} fill={c.mid} />
    {[
      [260, 760, 60],
      [700, 790, 36],
      [1240, 785, 44],
      [1700, 770, 56],
    ].map(([x, y, r], k) => (
      <ellipse key={`c${k}`} cx={x} cy={y} rx={r} ry={r * 0.32} fill={mix(c.mid, "#3A3466", 0.18)} />
    ))}
  </>
);

const Building: React.FC<{ x: number; w: number; h: number; base: number; fill: string; win: string; lit: number; seed: string }> = ({ x, w, h, base, fill, win, lit, seed }) => {
  const cols = Math.max(2, Math.floor((w - 20) / 44));
  const rows = Math.max(2, Math.floor((h - 40) / 60));
  return (
    <g>
      <rect x={x} y={base - h} width={w} height={h + 20} rx={14} fill={fill} />
      {Array.from({ length: rows * cols }, (_, k) => {
        const on = random(`${seed}${k}`) < 0.6;
        return (
          <rect
            key={k}
            x={x + 16 + (k % cols) * ((w - 32) / cols) + 4}
            y={base - h + 24 + Math.floor(k / cols) * 60}
            width={(w - 32) / cols - 10}
            height={34}
            rx={7}
            fill={win}
            opacity={on ? lit : lit * 0.35}
          />
        );
      })}
    </g>
  );
};

const City: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const win = time === "night" ? c.light : time === "sunset" ? "#FFE3B8" : c.skyBot;
  const lit = time === "night" ? 0.9 : 0.75;
  return (
    <>
      <Sky {...p} clouds={4} />
      {Array.from({ length: 13 }, (_, k) => (
        <Building key={`f${k}`} x={drift(k * 200, t, 1.2, 13 * 200)} w={170} h={200 + ((k * 53) % 200)} base={GROUND - 40} fill={c.far} win={win} lit={lit * 0.7} seed={`cf${k}`} />
      ))}
      {[
        [-20, 230, 470],
        [230, 180, 360],
        [1520, 190, 380],
        [1730, 230, 500],
      ].map(([x, w, h], k) => (
        <Building key={`m${k}`} x={x} w={w} h={h} base={GROUND} fill={c.mid} win={win} lit={lit} seed={`cm${k}`} />
      ))}
      {[470, 1450].map((x, k) => (
        <g key={`lamp${k}`}>
          <rect x={x - 6} y={GROUND - 300} width={12} height={300} rx={6} fill={mix(c.mid, "#5A5A78", 0.35)} />
          <circle cx={x} cy={GROUND - 306} r={22} fill={c.light} opacity={time === "night" ? 1 : 0.7} />
          {time === "night" ? <circle cx={x} cy={GROUND - 306} r={90} fill={c.light} opacity={0.18} /> : null}
        </g>
      ))}
    </>
  );
};

const Farm: React.FC<P> = (p) => {
  const { c, t, time } = p;
  const white = mix("#FFFFFF", c.ground, 0.15);
  const roof = mix(c.near, "#7A4A50", 0.25);
  return (
    <>
      <Sky {...p} clouds={4} />
      <path d={hills(650, 130, 320, 0.9 + t * 0.003)} fill={c.far} />
      <path d={hills(745, 80, 260, 2.6)} fill={c.mid} />
      {[0, 1, 2, 3].map((k) => (
        <path key={k} d={`M0 ${770 + k * 14} Q960 ${700 + k * 22} ${W} ${770 + k * 14}`} fill="none" stroke={mix(c.mid, c.far, 0.6)} strokeWidth={5} opacity={0.7} />
      ))}
      {/* a windmill turning slowly */}
      <g>
        <path d={`M${300} ${GROUND} L${330} ${GROUND - 330} L${370} ${GROUND - 330} L${400} ${GROUND} Z`} fill={white} />
        <g transform={`translate(350 ${GROUND - 330}) rotate(${(t * 4) % 360})`}>
          {[0, 90, 180, 270].map((a) => (
            <rect key={a} x={-14} y={-170} width={28} height={160} rx={10} fill={mix(white, c.far, 0.25)} transform={`rotate(${a})`} />
          ))}
          <circle r={16} fill={c.accent} />
        </g>
      </g>
      {/* the barn */}
      <g>
        <rect x={1490} y={GROUND - 260} width={280} height={260} rx={10} fill={c.near} />
        <path d={`M1470 ${GROUND - 250} L1630 ${GROUND - 370} L1790 ${GROUND - 250} Z`} fill={roof} stroke={roof} strokeWidth={14} strokeLinejoin="round" />
        <rect x={1580} y={GROUND - 150} width={100} height={150} fill={white} />
        <path d={`M1590 ${GROUND - 140} L1670 ${GROUND - 10} M1670 ${GROUND - 140} L1590 ${GROUND - 10}`} stroke={c.near} strokeWidth={12} strokeLinecap="round" />
        <circle cx={1630} cy={GROUND - 290} r={26} fill={time === "night" ? c.light : white} />
      </g>
      {/* a fence along the field */}
      <g fill={white} opacity={0.85}>
        {Array.from({ length: 30 }, (_, k) => (
          <rect key={k} x={k * 68 + 10} y={GROUND - 70} width={16} height={70} rx={6} />
        ))}
        <rect x={0} y={GROUND - 56} width={W} height={10} rx={5} />
        <rect x={0} y={GROUND - 28} width={W} height={10} rx={5} />
      </g>
      {time === "night" ? <Glow t={t} color={c.light} n={14} top={300} bottom={GROUND - 80} /> : null}
    </>
  );
};

const Fish: React.FC<{ x: number; y: number; s: number; dir: number; fill: string }> = ({ x, y, s, dir, fill }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${dir * s} ${s})`}>
    <path d="M40 0 L70 -24 L70 24 Z" fill={fill} />
    <ellipse cx={0} cy={0} rx={50} ry={30} fill={fill} />
    <circle cx={-26} cy={-6} r={6} fill="#4A4060" />
  </g>
);

const Undersea: React.FC<P> = ({ c, t, time }) => {
  const ray = time === "night" ? 0.05 : time === "sunset" ? 0.16 : 0.22;
  return (
    <>
      {Array.from({ length: 6 }, (_, k) => {
        const x = 160 + k * 330 + Math.sin(t * 0.15 + k) * 40;
        return <path key={`r${k}`} d={`M${x - 50} -20 L${x + 50} -20 L${x + 230} ${GROUND} L${x + 30} ${GROUND} Z`} fill={c.light} opacity={ray * (0.6 + 0.4 * Math.sin(t * 0.25 + k * 2))} />;
      })}
      <path d={hills(700, 110, 280, 1.6)} fill={c.far} />
      {Array.from({ length: 6 }, (_, k) => {
        const dir = k % 2 ? 1 : -1;
        const x = dir < 0 ? drift(k * 420, t, 4, 2400) : W - drift(k * 420, t, 4, 2400);
        const y = 220 + ((k * 97) % 360) + Math.sin(t * 0.6 + k) * 14;
        return <Fish key={`f${k}`} x={x} y={y} s={0.7 + (k % 3) * 0.2} dir={dir} fill={PASTELS[k % PASTELS.length]} />;
      })}
      {[70, 160, 250, 1670, 1760, 1860].map((x, k) => {
        const h = 300 + (k % 3) * 90;
        let d = `M${x} ${GROUND}`;
        for (let j = 1; j <= 8; j++) d += ` L${(x + Math.sin(t * 0.4 + j * 0.7 + k) * j * 3).toFixed(1)} ${GROUND - (h * j) / 8}`;
        return <path key={`w${k}`} d={d} fill="none" stroke={k % 2 ? c.mid : mix(c.mid, c.far, 0.4)} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />;
      })}
      {[380, 1540].map((x, k) => (
        <g key={`co${k}`} fill={k ? c.near : c.accent}>
          <circle cx={x} cy={GROUND - 40} r={46} />
          <circle cx={x - 44} cy={GROUND - 20} r={30} />
          <circle cx={x + 46} cy={GROUND - 24} r={34} />
          <circle cx={x + 6} cy={GROUND - 92} r={26} />
        </g>
      ))}
      {Array.from({ length: 24 }, (_, k) => {
        const span = GROUND + 60;
        const y = GROUND - loop(random(`buy${k}`) * span + t * (6 + random(`bus${k}`) * 5), span);
        const x = random(`bux${k}`) * W + Math.sin(t * 0.5 + k) * 16;
        return <circle key={`b${k}`} cx={x} cy={y} r={5 + random(`bur${k}`) * 9} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.6} />;
      })}
      {time === "night" ? <Glow t={t} color={c.light} n={22} top={120} bottom={GROUND - 40} /> : null}
    </>
  );
};

const DRAW: Record<SharedPlace, React.FC<P>> = { garden: Garden, beach: Beach, forest: Forest, snow: Snow, space: Space, city: City, farm: Farm, undersea: Undersea, ...MORE_DRAW, ...NATURE1_DRAW, ...NATURE2_DRAW, ...TOWN1_DRAW, ...TOWN2_DRAW, ...INDOOR_DRAW } as Record<SharedPlace, React.FC<P>>;

/** One shared place at one time of day, full frame. beat moves its layers; color (the letter on stage) tints the floor a little. */
export const SharedScenery: React.FC<{ place: SharedPlace; time: TimeOfDay; beat: number; color: string }> = ({ place, time, beat, color }) => {
  const c = lookOf(place, time);
  const Draw = DRAW[place];
  const ground = mix(c.ground, color, 0.08);
  const band = mix(c.band, color, 0.06);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: `linear-gradient(180deg, ${c.skyTop} 0%, ${c.skyBot} 72%)` }}>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <Draw c={c} t={beat} time={time} />
        {/* the floor, and below it a calm light band for the words */}
        <rect x={0} y={GROUND} width={W} height={H - GROUND} fill={ground} />
        <rect x={0} y={GROUND + 34} width={W} height={H - GROUND - 34} fill={band} />
        {place === "city" ? Array.from({ length: 9 }, (_, k) => <rect key={k} x={drift(k * 260, beat, 3, 9 * 260)} y={GROUND + 12} width={120} height={10} rx={5} fill="#FFFFFF" opacity={0.6} />) : null}
      </svg>
    </AbsoluteFill>
  );
};
