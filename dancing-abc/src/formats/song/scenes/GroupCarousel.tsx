// Group line, "carousel" style: a little merry-go-round pops up in the middle (round base, striped canopy with a waving
// flag, a golden pole through every horse); each letter hops onto its own wooden horse, then the ring (wide and flat) turns slowly,
// seen from slightly above, so the horses pass in front (bigger) and behind (smaller) and turn their heads as they go
// round. The horses rise and fall on their poles, neighbours the other way round, and the letter on top rises and falls
// with its horse. As the line ends the letters spring away and the carousel sinks. At most 8 ride at once: a bigger
// group rides in turns (a short line shows only the first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";

const MAX_RIDE = 8;
const MIN_TURN = 5;
const CX = W / 2;
const CY = 765; // middle of the base
const RX = 760;
const RY = 175;
const CANOPY_Y = 200;
const TURN_BEATS = 16; // one round

/** A prancing wooden horse facing right; y is where the rider's feet rest (the saddle). face: 1 right, -1 left, between = turning. */
const Horse: React.FC<{ x: number; y: number; size: number; face: number; color: string; nod: number }> = ({ x, y, size, face, color, nod }) => {
  const w = size * 1.15;
  const hv = w * (110 / 140);
  const coat = lighten(color, 0.62);
  const dark = lighten(color, 0.3);
  return (
    <svg viewBox="0 0 140 110" width={w} height={hv} style={{ position: "absolute", left: x - w / 2, top: y - 0.31 * hv, overflow: "visible", transform: `scaleX(${face})` }}>
      {/* tail, flowing */}
      <path d="M 22 46 Q 2 44 4 66 Q 6 80 14 84 Q 10 66 20 58 Z" fill={color} stroke="#FFFFFF" strokeWidth={3.5} strokeLinejoin="round" />
      {/* far legs */}
      <rect x={34} y={64} width={11} height={34} rx={5} fill={dark} stroke="#FFFFFF" strokeWidth={3} />
      <rect x={90} y={64} width={11} height={30} rx={5} fill={dark} stroke="#FFFFFF" strokeWidth={3} transform="rotate(-24 95 66)" />
      {/* body */}
      <ellipse cx={66} cy={54} rx={46} ry={25} fill={coat} stroke="#FFFFFF" strokeWidth={4} />
      <ellipse cx={58} cy={62} rx={30} ry={9} fill="#FFFFFF" opacity={0.35} />
      {/* near legs and hooves */}
      <rect x={24} y={64} width={12} height={34} rx={5.5} fill={coat} stroke="#FFFFFF" strokeWidth={3.5} />
      <rect x={24} y={90} width={12} height={9} rx={4} fill="#7A5A4A" />
      <rect x={78} y={64} width={12} height={34} rx={5.5} fill={coat} stroke="#FFFFFF" strokeWidth={3.5} />
      <rect x={78} y={90} width={12} height={9} rx={4} fill="#7A5A4A" />
      {/* saddle with golden trim */}
      <path d="M 44 34 Q 64 26 86 34 L 84 54 Q 64 60 46 54 Z" fill={color} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
      <path d="M 46 52 Q 64 58 84 52" fill="none" stroke="#F6C445" strokeWidth={4} strokeLinecap="round" />
      <circle cx={64} cy={40} r={4} fill="#F6C445" />
      {/* neck, head, ear, mane, face */}
      <g transform={`rotate(${nod} 96 40)`}>
        <path d="M 84 46 Q 92 14 114 8 L 126 12 Q 140 20 138 34 Q 136 44 124 42 Q 112 42 108 58 Z" fill={coat} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
        <path d="M 112 8 L 114 -6 L 124 10 Z" fill={coat} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
        <path d="M 115 6 L 116 -1 L 120 8 Z" fill="#F7B4C0" />
        <path d="M 86 42 Q 88 12 112 2 Q 100 18 104 30 Q 96 30 94 46 Z" fill={color} stroke="#FFFFFF" strokeWidth={2.5} strokeLinejoin="round" />
        <path d="M 120 10 Q 130 6 132 16 Q 126 14 120 10 Z" fill={color} />
        <circle cx={124} cy={24} r={4.5} fill="#4A3A3A" />
        <circle cx={125.5} cy={22.5} r={1.6} fill="#FFFFFF" />
        <circle cx={134} cy={32} r={1.8} fill="#9A7A7A" />
        <path d="M 126 36 Q 131 39 136 35" fill="none" stroke="#9A6A6A" strokeWidth={2} strokeLinecap="round" />
        <circle cx={120} cy={32} r={4.5} fill="#F7A9B8" opacity={0.7} />
        <path d="M 116 22 L 134 28" stroke="#F6C445" strokeWidth={2.5} strokeLinecap="round" />
      </g>
    </svg>
  );
};

const Ring: React.FC<{ ids: number[]; c: number; len: number }> = ({ ids, c, len }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const n = ids.length;
  const h = n <= 5 ? 215 : 175;
  const exitAt = len - 1.5;
  const rise = popIn(c + 0.3, 0.6) * (1 - smooth((c - (len - 0.8)) / 0.6));
  const boardAt = (k: number) => 0.6 + k * 0.14;
  const spinFrom = boardAt(n - 1) + 0.5;
  // the turn eases in, then runs steadily
  const spin = c < spinFrom ? 0 : ((c - spinFrom) / TURN_BEATS) * 2 * Math.PI * Math.min(1, 0.5 + (c - spinFrom) / 2);
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(spinFrom / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  if (rise <= 0.01) return null;
  const stripes = 12;
  const cw = RX + 90;
  const flagWave = Math.sin(c * Math.PI * 2) * 8;
  const items = ids.map((i, k) => {
    const a = Math.PI / 2 + (k / n) * 2 * Math.PI + spin; // sin(a) = 1 is the front
    return { i, k, a, depth: Math.sin(a) };
  });
  items.sort((p, q) => p.depth - q.depth);
  return (
    <>
      {/* the base, rising from nothing */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: `1 ${rise}`, transformOrigin: `${CX}px ${CY + RY + 70}px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <ellipse cx={CX} cy={CY + 40} rx={RX + 150} ry={RY + 55} fill={rgba(ink, 0.12)} />
          <path d={`M ${CX - RX - 110} ${CY} v 40 a ${RX + 110} ${RY + 40} 0 0 0 ${2 * RX + 220} 0 v -40 Z`} fill="#F0E2CF" stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          <ellipse cx={CX} cy={CY} rx={RX + 110} ry={RY + 40} fill="#FFF6E8" stroke="#FFFFFF" strokeWidth={8} />
          <ellipse cx={CX} cy={CY} rx={RX + 40} ry={RY + 14} fill="none" stroke={letters[ids[0]].color} strokeWidth={10} opacity={0.5} strokeDasharray="30 26" strokeDashoffset={-spin * 120} />
          <rect x={CX - 18} y={CANOPY_Y + 30} width={36} height={CY - CANOPY_Y - 20} rx={14} fill="#F6C445" stroke="#FFFFFF" strokeWidth={6} />
        </svg>
      </div>
      {/* the horses and their riders: back ones first */}
      {items.map(({ i, k, a, depth }) => {
        const L = letters[i];
        const t = c - boardAt(k);
        const te = c - exitAt - k * 0.05;
        const sc = 0.82 + 0.18 * depth;
        const px = CX + RX * Math.cos(a) * (c < spinFrom ? 1 : 1);
        const baseY = CY + RY * depth;
        // up and down on the pole; neighbours the other way round, twice a round of the beat
        const bob = 0.5 - 0.5 * Math.cos(c * Math.PI + k * Math.PI);
        const lift = 55 * bob * clamp01(rise * 1.2);
        const horseSize = h * 1.3 * sc;
        const face = Math.max(-1, Math.min(1, -Math.sin(a) * 2.2 - 0.0));
        const poleTop = CANOPY_Y + 70;
        const pr = clamp01(rise * 1.2);
        const hh = h * sc;
        let m: Motion;
        let look: Look;
        if (te >= 0) {
          m = leave(te, 140);
          look = still("jump");
        } else if (t < 0) {
          m = { ...idle(c, 0), scale: 0 };
          look = still("jump");
        } else {
          m = { ...idle(c + k * 0.25, 0), scale: Math.min(1, popIn(t, 0.45)), h: (t < 0.45 ? 90 * Math.sin((Math.PI * t) / 0.45) : 0) };
          look = t < 0.8 ? still("jump") : poseAt(sched, c);
        }
        if (te > 0.4) return null;
        const footY = baseY - lift - horseSize * 0.16;
        return (
          <React.Fragment key={L.upper}>
            <div style={{ position: "absolute", left: px - 5, top: poleTop, width: 10, height: baseY - poleTop + 20, borderRadius: 5, background: "linear-gradient(90deg, #FFE08A, #E9A92B)", scale: `1 ${pr}`, transformOrigin: "50% 0" }} />
            <div style={{ opacity: te >= 0 ? clamp01(1 - te / 0.3) : clamp01(t / 0.3), scale: pr }}>
              <Horse x={px} y={footY} size={horseSize} face={face === 0 ? 1 : face} color={L.color} nod={-6 + 10 * Math.sin(c * Math.PI + k)} />
            </div>
            <Actor upper={L.upper} look={look} x={px} footY={footY} height={hh} m={m} rot={Math.sin(c * Math.PI + k) * 2} />
            <Sparkle x={px} y={footY - hh * 0.6} t={t - 0.05} color={L.color} size={hh * 0.6} />
            <Sparkle x={px} y={footY - hh * 0.5} t={te - SPARKLE_AT} color={L.color} size={hh * 0.6} />
          </React.Fragment>
        );
      })}
      {/* the canopy and its flag, over everything behind and in front */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: `1 ${rise}`, transformOrigin: `${CX}px ${CY + RY + 70}px`, pointerEvents: "none" }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {Array.from({ length: stripes }, (_, s) => {
            const a0 = ((s + spin * 0.0) / stripes) * 2 * Math.PI;
            const a1 = ((s + 1) / stripes) * 2 * Math.PI;
            const x0 = CX + cw * Math.cos(a0);
            const y0 = CANOPY_Y + 70 + 50 * Math.sin(a0);
            const x1 = CX + cw * Math.cos(a1);
            const y1 = CANOPY_Y + 70 + 50 * Math.sin(a1);
            // only the front half of the cone shows its stripes below the rim; draw the whole cone, the back is hidden by the top
            const on = Math.sin((a0 + a1) / 2 + spin) > -2;
            if (!on) return null;
            const col = s % 2 ? "#FFFFFF" : letters[ids[Math.floor((s / stripes) * n) % n]].color;
            return <path key={s} d={`M ${CX} ${CANOPY_Y - 30} L ${x0} ${y0} Q ${(x0 + x1) / 2} ${Math.max(y0, y1) + 34} ${x1} ${y1} Z`} fill={s % 2 ? "#FFF6E8" : lighten(col, 0.1)} stroke="#FFFFFF" strokeWidth={3} />;
          })}
          <path d={`M ${CX - cw} ${CANOPY_Y + 70} Q ${CX} ${CANOPY_Y + 150} ${CX + cw} ${CANOPY_Y + 70}`} fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
          <line x1={CX} y1={CANOPY_Y - 30} x2={CX} y2={CANOPY_Y - 100} stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" />
          <path d={`M ${CX} ${CANOPY_Y - 100} Q ${CX + 40} ${CANOPY_Y - 110 + flagWave} ${CX + 80} ${CANOPY_Y - 92} Q ${CX + 40} ${CANOPY_Y - 76 - flagWave} ${CX} ${CANOPY_Y - 62} Z`} fill="#F76C6C" stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
          {/* bulbs along the rim, glowing softly in turn */}
          {Array.from({ length: 10 }, (_, s) => {
            const t = s / 10;
            const x = CX - cw + t * 2 * cw;
            const y = CANOPY_Y + 70 + 2 * (1 - (2 * t - 1) ** 2) * 40 + 2;
            const glow = 0.5 + 0.5 * Math.sin(c * Math.PI * 2 - s * 0.9);
            return <circle key={s} cx={x} cy={y} r={9 + glow * 3} fill="#FFE08A" stroke="#FFFFFF" strokeWidth={3} opacity={0.75 + 0.25 * glow} />;
          })}
        </svg>
      </div>
    </>
  );
};

export const GroupCarousel: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_RIDE), Math.floor(len / MIN_TURN)));
  const per = Math.min(MAX_RIDE, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  const k = Math.min(turns - 1, Math.floor(t / turnLen));
  return <Ring key={k} ids={ids.slice(k * per, (k + 1) * per)} c={t - k * turnLen} len={turnLen} />;
};
