// Recite, "clothesline" style: a rope is strung between two wooden posts (one rope per row of letters), with a coloured
// clothes peg waiting on it for every letter. As a name is sung its letter drops from above and is clipped on by its
// peg, then swings like a pendulum that settles; a little bird on the rope hops at every clip. Once all hang they sway
// and dance, then spring away and the ropes lower out of sight. More than 9 letters: two or three ropes.
// This file also holds the small helpers the other newer recite scenes share (cells, Performer, outAt).
import React from "react";
import { Actor, Character } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { rowPlaces, rowSizes } from "./rowSplit";

export const PER_ROW = 9;
/** bottom of each row of letters, by how many rows there are */
export const FLOORS: Record<number, number[]> = { 1: [985], 2: [660, 985], 3: [500, 745, 990] };

export type Cell = { x: number; row: number; rows: number; pitch: number; h: number; floor: number };

/**
 * Where n letters go: rows of at most `per`, centred. caps = tallest letter for 1, 2 and 3 rows; `pitch` = widest spacing
 * for 1 and 2+ rows; `stagger` shifts every second row by that share of the spacing.
 */
export const cells = (n: number, o: { per?: number; floors?: Record<number, number[]>; caps?: [number, number, number]; pitch?: [number, number]; stagger?: number; width?: number } = {}): Cell[] => {
  const per = o.per ?? PER_ROW;
  const sizes = rowSizes(n, per);
  const rows = Math.min(3, sizes.length);
  const floors = (o.floors ?? FLOORS)[rows] ?? FLOORS[3];
  const places = rowPlaces(n, per);
  const most = Math.max(...sizes);
  const pitch = Math.min(rows === 1 ? (o.pitch ?? [330, 205])[0] : (o.pitch ?? [330, 205])[1], (o.width ?? 1800) / (most + (o.stagger ?? 0)));
  const caps = o.caps ?? [330, 200, 140];
  const h = rows === 1 ? Math.min(caps[0], pitch * 1.15) : rows === 2 ? Math.min(caps[1], pitch) : Math.min(caps[2], pitch);
  return places.map((p) => ({
    x: W / 2 + (p.col - (p.per - 1) / 2) * pitch + (p.row % 2 ? (o.stagger ?? 0) * pitch : 0) - ((o.stagger ?? 0) * pitch) / 2,
    row: p.row,
    rows: sizes.length,
    pitch,
    h,
    floor: floors[Math.min(p.row, floors.length - 1)],
  }));
};

/** 1 until the props go away at the end of the line (the letters leave 0.6 beat earlier) */
export const outAt = (c: number, len: number) => 1 - smooth((c - (len - 0.9)) / 0.6);

/** The letter of one call: waves as its name is sung, stands, dances with the others, springs away at exitAt. */
export const Performer: React.FC<{
  i: number;
  k: number;
  at: number;
  c: number;
  exitAt: number;
  dance: Sched;
  x: number;
  y: number;
  h: number;
  /** special motion (arrival); absent = breathing in place */
  m?: Motion;
  rot?: number;
  bob?: number;
  hop?: boolean;
  /** false = no shadow on the floor (the letter floats or hangs) */
  shadow?: boolean;
  look?: Look;
  /** sideways squash on top of the motion (a card turning) */
  flip?: number;
}> = ({ i, k, at, c, exitAt, dance, x, y, h, m, rot = 0, bob = 6, hop = false, shadow = true, look: lk, flip = 1 }) => {
  const { letters } = useSet();
  const L = letters[i];
  const own: Sched = [[-9, "jump"], [at - 0.05, "wave"], [at + 1.5, "stand"], ...dance.slice(1)];
  let look = lk ?? poseAt(own, c);
  let mo: Motion = m ?? idle(c + k * 0.2, bob);
  if (!m && hop && look.pose === "jump") mo = { ...mo, h: 30 * Math.abs(Math.sin(Math.PI * c)) };
  const te = c - exitAt - k * 0.03;
  if (te >= 0) {
    mo = leave(te, 160);
    look = poseAt([[-(poseAt(own, c - te).since ?? 9), look.pose], [0.1, "jump"]], te);
  }
  mo = { ...mo, sx: mo.sx * flip };
  const sparkle = <Sparkle x={x} y={y - 120 - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />;
  if (shadow) {
    return (
      <>
        <Actor upper={L.upper} look={look} x={x} footY={y} height={h} m={mo} rot={rot} />
        {sparkle}
      </>
    );
  }
  if (mo.scale > 0.01) {
    const fy = y - mo.h - (1 - mo.scale) * h * 0.5;
    return (
      <>
        <Character upper={L.upper} look={look} x={x} footY={fy} height={h} rot={rot} sx={mo.sx * mo.scale} sy={mo.sy * mo.scale} />
        {sparkle}
      </>
    );
  }
  return sparkle;
};

const ROPES: Record<number, number[]> = { 1: [250], 2: [200, 580], 3: [170, 440, 720] };
const SAG = 34;
const POST_X = [70, W - 70];
const FALL_T = 0.45; // beats a letter takes to drop onto its peg

const ropeY = (base: number, x: number) => {
  const u = (x - POST_X[0]) / (POST_X[1] - POST_X[0]);
  return base + SAG * 4 * u * (1 - u);
};

export const ReciteClothesline: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [330, 200, 140], pitch: [330, 205] });
  const rows = cs[0].rows;
  const ropes = ROPES[rows] ?? ROPES[3];
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const show = popIn(c + 0.5, 0.45) * out;
  // the bird sits at the right end of the top rope and hops each time a letter is clipped
  const hits = calls.map((x) => x.at);
  const bird = Math.max(0, ...hits.map((a) => (c >= a && c < a + 0.5 ? Math.sin(Math.PI * ((c - a) / 0.5)) : 0)));
  const birdX = POST_X[1] - 170;
  const birdBase = ropeY(ropes[0], birdX);
  const lastRope = ropes[ropes.length - 1];
  return (
    <>
      {show > 0.01 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: clamp01(show * 2), translate: `0 ${(1 - show) * 60}px` }}>
          {/* posts */}
          {POST_X.map((px, j) => (
            <g key={j}>
              <rect x={px - 22} y={ropes[0] - 60} width={44} height={1080 - ropes[0] + 80} rx={14} fill="#C79A6A" stroke="#FFFFFF" strokeWidth={6} />
              <rect x={px - 10} y={ropes[0] - 50} width={9} height={lastRope + 600} rx={4} fill="#E3BE92" opacity={0.7} />
              <circle cx={px} cy={ropes[0] - 62} r={20} fill="#E85D75" stroke="#FFFFFF" strokeWidth={5} />
              <circle cx={px - 6} cy={ropes[0] - 68} r={6} fill="#FFFFFF" opacity={0.7} />
            </g>
          ))}
          {/* ropes, each with a soft shadow */}
          {ropes.slice(0, rows).map((ry, r) => (
            <g key={r}>
              <path d={`M${POST_X[0]},${ry + 12} Q${W / 2},${ry + 12 + SAG * 2} ${POST_X[1]},${ry + 12}`} fill="none" stroke={rgba(ink, 0.12)} strokeWidth={8} strokeLinecap="round" />
              <path d={`M${POST_X[0]},${ry} Q${W / 2},${ry + SAG * 2} ${POST_X[1]},${ry}`} fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
              <path d={`M${POST_X[0]},${ry} Q${W / 2},${ry + SAG * 2} ${POST_X[1]},${ry}`} fill="none" stroke="#B98A5C" strokeWidth={7} strokeLinecap="round" strokeDasharray="14 4" />
            </g>
          ))}
        </svg>
      ) : null}
      {/* waiting pegs */}
      {show > 0.01
        ? calls.map(({ i, at }, k) => {
            const cell = cs[k];
            const base = ropes[cell.row];
            const y = ropeY(base, cell.x);
            const L = letters[i];
            const clip = c >= at ? 1 + 0.3 * Math.sin(Math.PI * clamp01((c - at) / 0.3)) : 1;
            return <Peg key={`p${L.upper}`} x={cell.x} y={y} color={L.color} s={show * clip} />;
          })
        : null}
      {calls.map(({ i, at }, k) => {
        const cell = cs[k];
        const t = c - (at - FALL_T);
        if (t < 0) return null;
        const base = ropes[cell.row];
        const topY = ropeY(base, cell.x) + 8;
        const h = cell.h;
        // falls from above with an overshoot, then swings about its peg
        const u = clamp01(t / FALL_T);
        const drop = -(topY + h + 40) * (1 - u * u);
        const ts = Math.max(0, t - FALL_T);
        const swing = 16 * Math.exp(-ts * 1.9) * Math.cos(ts * 6.5) + 1.6 * Math.sin(c * 1.5 + k) * smooth(ts / 2);
        const rad = (swing * Math.PI) / 180;
        const sag = u >= 1 ? 10 * Math.exp(-ts * 8) * Math.abs(Math.cos(ts * 14)) : 0;
        return (
          <React.Fragment key={letters[i].upper}>
            <Performer
              i={i}
              k={k}
              at={at}
              c={c}
              exitAt={exitAt}
              dance={dance}
              x={cell.x - h * Math.sin(rad) * 0.9}
              y={topY + h * Math.cos(rad) + drop + sag}
              h={h}
              rot={swing}
              bob={0}
              shadow={false}
              m={u < 1 ? { h: 0, sx: 1 - 0.04 * u, sy: 1 + 0.08 * u, scale: 1 } : undefined}
            />
            {c < exitAt + k * 0.03 ? <Peg x={cell.x} y={ropeY(base, cell.x)} color={letters[i].color} s={out} front /> : null}
          </React.Fragment>
        );
      })}
      {/* the little bird on the top rope */}
      {show > 0.01 ? <Bird x={birdX} y={birdBase - 4 - bird * 26} s={show} wing={bird} /> : null}
    </>
  );
};

/** a clothes peg sitting on the rope: two wooden legs and a coloured top */
const Peg: React.FC<{ x: number; y: number; color: string; s: number; front?: boolean }> = ({ x, y, color, s, front }) => (
  <svg width={60} height={90} viewBox="0 0 60 90" style={{ position: "absolute", left: x - 30, top: y - 28, scale: s, transformOrigin: "50% 30%", overflow: "visible", zIndex: front ? 1 : 0 }}>
    <rect x={14} y={4} width={32} height={78} rx={12} fill={lighten("#D9A867", 0.2)} stroke="#FFFFFF" strokeWidth={4} />
    <rect x={14} y={4} width={32} height={34} rx={12} fill={color} stroke="#FFFFFF" strokeWidth={4} />
    <rect x={20} y={10} width={7} height={18} rx={3.5} fill="#FFFFFF" opacity={0.55} />
    <rect x={28} y={36} width={4} height={46} rx={2} fill={mix("#D9A867", "#000000", 0.25)} opacity={0.5} />
  </svg>
);

/** a plump little bird; wing = 0..1 flutter */
const Bird: React.FC<{ x: number; y: number; s: number; wing: number }> = ({ x, y, s, wing }) => (
  <svg width={110} height={100} viewBox="0 0 110 100" style={{ position: "absolute", left: x - 55, top: y - 92, scale: s, transformOrigin: "50% 100%", overflow: "visible" }}>
    <path d="M18 56 L-6 44 L2 68 Z" fill="#4FB6E8" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
    <ellipse cx={52} cy={58} rx={38} ry={32} fill="#6FCBFF" stroke="#FFFFFF" strokeWidth={5} />
    <ellipse cx={52} cy={72} rx={24} ry={16} fill="#E6F6FF" />
    <ellipse cx={40} cy={62} rx={20} ry={13} fill="#4FB6E8" stroke="#FFFFFF" strokeWidth={3} style={{ transformOrigin: "30px 60px", rotate: `${-wing * 40}deg` }} />
    <path d="M86 50 L106 56 L86 62 Z" fill="#FFB347" stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
    <circle cx={74} cy={46} r={7} fill="#2B2350" />
    <circle cx={76} cy={43} r={2.6} fill="#FFFFFF" />
    <ellipse cx={64} cy={56} rx={6} ry={4} fill="#FF8FB1" opacity={0.7} />
    <rect x={42} y={86} width={4} height={12} rx={2} fill="#FFB347" />
    <rect x={58} y={86} width={4} height={12} rx={2} fill="#FFB347" />
  </svg>
);
