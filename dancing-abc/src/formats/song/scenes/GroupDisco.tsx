// Group line, "disco" style: a floor of soft pastel tiles, seen at a slant, fades in from the back to the front and a
// shiny mirror ball lowers on its string from the top. The letters drop onto the floor in rows and dance: they hop on the
// beat, change pose every two beats, and a little ring of light pulses under their feet. The tiles change colour with the
// beat in a wave that rolls across the floor, each colour melting smoothly into the next (never a hard flash), and the
// mirror ball turns, swells a little on every beat and throws twinkles around it. As the line ends the letters spring away
// and the floor and ball fade out. One row up to 7 letters, two rows up to 14, three rows up to 27.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, drop, DROP_TOTAL, FALL, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PALETTE = ["#FF9DBB", "#FFD679", "#8FDCF8", "#B9F0A8", "#CDAEFF", "#FFB98A"];
const TILE_ROWS = 5;
const TILE_COLS = 9;
const Y_TOP = 520;
const Y_BOT = 1090;
const HALF_TOP = 520;
const HALF_BOT = 1250;
const DROP_STEP = 0.07;

const hexRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** two palette colours melted by u (0..1) */
const melt = (a: string, b: string, u: number) => {
  const [r1, g1, b1] = hexRgb(a);
  const [r2, g2, b2] = hexRgb(b);
  return `rgb(${Math.round(r1 + (r2 - r1) * u)},${Math.round(g1 + (g2 - g1) * u)},${Math.round(b1 + (b2 - b1) * u)})`;
};
const rowY = (r: number) => Y_TOP + (Y_BOT - Y_TOP) * Math.pow(r / TILE_ROWS, 1.3);
const halfAt = (y: number) => HALF_TOP + ((y - Y_TOP) / (Y_BOT - Y_TOP)) * (HALF_BOT - HALF_TOP);

const Ball: React.FC<{ x: number; y: number; r: number; c: number; ink: string }> = ({ x, y, r, c, ink }) => {
  const turn = (c * 22) % 360;
  const pulse = 1 + 0.05 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * c), 2);
  const bands = [-0.6, -0.2, 0.2, 0.6];
  return (
    <svg width={r * 6} height={r * 6} viewBox={`${-r * 3} ${-r * 3} ${r * 6} ${r * 6}`} style={{ position: "absolute", left: x - r * 3, top: y - r * 3, overflow: "visible" }}>
      <defs>
        <radialGradient id="mirrorBall" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.45" stopColor="#D9D4F2" />
          <stop offset="1" stopColor="#9C95CC" />
        </radialGradient>
        <clipPath id="ballClip">
          <circle cx={0} cy={0} r={r} />
        </clipPath>
      </defs>
      <line x1={0} y1={-y} x2={0} y2={-r} stroke="#FFFFFF" strokeWidth={5} />
      <g transform={`scale(${pulse})`}>
        <circle cx={0} cy={0} r={r} fill="url(#mirrorBall)" stroke="#FFFFFF" strokeWidth={6} />
        <g clipPath="url(#ballClip)" stroke="#FFFFFF" strokeWidth={2.5} opacity={0.75} fill="none">
          {bands.map((b, i) => (
            <ellipse key={i} cx={0} cy={0} rx={r} ry={r * Math.abs(b) + 0.1} transform={`translate(0 ${b * r * 0.9})`} />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = ((i / 6) * 180 + turn) % 180;
            return <ellipse key={i} cx={0} cy={0} rx={Math.abs(Math.cos((a * Math.PI) / 180)) * r} ry={r} />;
          })}
        </g>
        <ellipse cx={-r * 0.32} cy={-r * 0.4} rx={r * 0.22} ry={r * 0.12} fill="#FFFFFF" opacity={0.85} transform={`rotate(-30 ${-r * 0.32} ${-r * 0.4})`} />
      </g>
      <circle cx={0} cy={-r - 6} r={7} fill="#F6C445" stroke="#FFFFFF" strokeWidth={3} />
      {/* soft twinkles round the ball, turning on and off in turn */}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        const ph = (c * 0.5 + i / 6) % 1;
        const tw = Math.sin(Math.PI * ph);
        const d = r * (1.45 + 0.35 * ((i * 7) % 3) / 2);
        const s = (10 + (i % 3) * 5) * tw;
        return (
          <path key={i} transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d}) rotate(${ph * 90})`} d={`M 0 ${-s} L ${s * 0.28} ${-s * 0.28} L ${s} 0 L ${s * 0.28} ${s * 0.28} L 0 ${s} L ${-s * 0.28} ${s * 0.28} L ${-s} 0 L ${-s * 0.28} ${-s * 0.28} Z`} fill="#FFFFFF" opacity={0.9 * tw} />
        );
      })}
      <ellipse cx={0} cy={0} rx={0} ry={0} fill={ink} />
    </svg>
  );
};

export const GroupDisco: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const { ids, beats: len } = shot;
  const n = ids.length;
  const per = n <= 7 ? 7 : n <= 14 ? 7 : 9;
  const sizes = rowSizes(n, per);
  const places = rowPlaces(n, per);
  const rows = sizes.length;
  const feet = rows === 1 ? [900] : rows === 2 ? [760, 975] : [680, 830, 985];
  const exitAt = len - 1.5;
  const landed = 0.2 + n * DROP_STEP + DROP_TOTAL;
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(landed / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const outF = 1 - smooth((c - exitAt - 0.2) / 0.7);
  const floorOp = smooth((c + 0.3) / 0.8) * outF;
  const cx = W / 2;
  const tiles: React.ReactNode[] = [];
  const beatNo = Math.floor(c);
  const fr = smooth(((c % 1) + 1) % 1 / 0.4);
  for (let r = 0; r < TILE_ROWS; r++) {
    const y0 = rowY(r);
    const y1 = rowY(r + 1);
    const h0 = halfAt(y0);
    const h1 = halfAt(y1);
    const show = smooth((c + 0.3 - r * 0.12) / 0.5) * outF * 0.92;
    for (let q = 0; q < TILE_COLS; q++) {
      const xa0 = cx - h0 + (q / TILE_COLS) * 2 * h0;
      const xb0 = cx - h0 + ((q + 1) / TILE_COLS) * 2 * h0;
      const xa1 = cx - h1 + (q / TILE_COLS) * 2 * h1;
      const xb1 = cx - h1 + ((q + 1) / TILE_COLS) * 2 * h1;
      const idx = beatNo + q + r * 2 + 600;
      const col = melt(PALETTE[idx % PALETTE.length], PALETTE[(idx + 1) % PALETTE.length], fr);
      tiles.push(<polygon key={`${r}-${q}`} points={`${xa0},${y0} ${xb0},${y0} ${xb1},${y1} ${xa1},${y1}`} fill={col} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" opacity={show} />);
      // a soft sheen on the far edge of the tile
      tiles.push(<polygon key={`s${r}-${q}`} points={`${xa0 + 6},${y0 + 3} ${xb0 - 6},${y0 + 3} ${xb0 - 6 - (h1 - h0) * 0.01},${y0 + (y1 - y0) * 0.22} ${xa0 + 6},${y0 + (y1 - y0) * 0.22}`} fill="#FFFFFF" opacity={0.28 * show} />);
    }
  }
  const out: React.ReactNode[] = [];
  const ballIn = popIn(c, 0.9);
  const order = ids.map((_, k) => k).sort((a, b) => places[a].row - places[b].row);
  order.forEach((k) => {
    const L = letters[ids[k]];
    const p = places[k];
    const foot = feet[p.row];
    const hw = halfAt(foot - 20);
    const gap = Math.min(250, (hw * 1.7) / p.per);
    const h = Math.min(rows === 1 ? 250 : rows === 2 ? 200 : 150, gap * 1.25);
    const x = cx + (p.col - (p.per - 1) / 2) * gap;
    const t = c - 0.2 - k * DROP_STEP;
    const te = c - exitAt - k * 0.05;
    if (t < 0) return;
    // a ring of light under the feet that swells on the beat
    const beatP = (((c + (k % 2) * 0.5) % 1) + 1) % 1;
    const glow = t > DROP_TOTAL && te < 0 ? Math.exp(-5 * beatP) : 0;
    let m: Motion;
    let look: Look;
    if (te >= 0) {
      m = leave(te, 170);
      look = still("jump");
    } else if (t < DROP_TOTAL) {
      m = drop(t, 750);
      look = still(t < FALL ? "jump" : "stand");
    } else {
      // hop on the beat, alternately with the neighbour
      const hop = Math.abs(Math.sin(Math.PI * (c + (k % 2) * 0.5)));
      const b = idle(c + k * 0.15, 0);
      m = { ...b, h: 26 * hop };
      look = poseAt(sched, c);
    }
    out.push(
      <React.Fragment key={L.upper}>
        <div style={{ position: "absolute", left: x - h * 0.45, top: foot - h * 0.07, width: h * 0.9, height: h * 0.14, borderRadius: "50%", background: "#FFFFFF", opacity: 0.55 * glow, scale: 1 + 0.3 * (1 - glow) }} />
        <Puff x={x} y={foot} t={t - FALL} spread={h * 0.5} />
        <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} rot={Math.sin(c * Math.PI + k) * 2.5} />
        <Sparkle x={x} y={foot - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />
      </React.Fragment>,
    );
  });
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <polygon points={`${cx - HALF_TOP - 14},${Y_TOP - 6} ${cx + HALF_TOP + 14},${Y_TOP - 6} ${cx + HALF_BOT},${Y_BOT} ${cx - HALF_BOT},${Y_BOT}`} fill={rgba(ink, 0.12)} opacity={floorOp} transform="translate(0 10)" />
        {tiles}
      </svg>
      {out}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, opacity: clamp01(floorOp * 1.5) }}>
        <Ball x={cx} y={-260 + 440 * ballIn} r={58} c={c} ink={ink} />
      </div>
    </>
  );
};
