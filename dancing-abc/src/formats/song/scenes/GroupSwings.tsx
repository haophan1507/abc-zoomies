// Group line, "swings" style: a sturdy swing frame (a long top bar on two A-shaped legs, with a little bird perched on it
// who nods on the beat) pops up; a row of swings hangs from the bar, one coloured seat per letter, and the letters pop
// onto them one after another. Then they swing, staggered: each swing goes through its arc a quarter of a cycle behind
// its neighbour, so the row ripples. Seen from a slant, a swing coming forward gets a little bigger and goes a little to
// the side, going back it shrinks; the letter on it tilts with the chains and waves at the top of every arc. As the line
// ends they spring off and the frame sinks. Up to 9 swings a row, two rows (the back one smaller, the front one half a
// swing to the side) up to 14 letters, a bigger group swings in turns (a short line shows only the first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { still, type Look } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_ROW = 9;
const MAX_TURN = 14;
const MIN_TURN = 6;
const ARC = 30; // degrees of the swing at the extreme
const PERIOD = 4; // beats of one full swing there and back
const POP_STEP = 0.1;

const Bird: React.FC<{ x: number; y: number; c: number }> = ({ x, y, c }) => {
  const nod = Math.max(0, Math.sin(Math.PI * 2 * c)) * 12;
  const note = (c % 4) / 4;
  return (
    <svg width={90} height={90} viewBox="0 0 90 90" style={{ position: "absolute", left: x - 45, top: y - 80, overflow: "visible" }}>
      <path d="M 14 58 L 2 66 L 18 64 Z" fill="#6CB6E8" stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
      <g transform={`rotate(${nod * 0.5} 45 70)`}>
        <ellipse cx={44} cy={48} rx={28} ry={24} fill="#8ACBF2" stroke="#FFFFFF" strokeWidth={4} />
        <ellipse cx={44} cy={58} rx={18} ry={12} fill="#FFFFFF" opacity={0.85} />
        <path d="M 30 48 Q 40 36 52 50 Q 40 58 30 48 Z" fill="#6CB6E8" />
        <circle cx={56} cy={38} r={5} fill="#FFFFFF" />
        <circle cx={57} cy={38} r={2.8} fill="#4A3A5A" />
        <path d="M 66 42 L 80 46 L 66 50 Z" fill="#FFB84D" stroke="#FFFFFF" strokeWidth={2.5} strokeLinejoin="round" />
        <circle cx={50} cy={46} r={4} fill="#F7A9B8" opacity={0.7} />
      </g>
      <line x1={38} y1={70} x2={38} y2={78} stroke="#FFB84D" strokeWidth={3.5} strokeLinecap="round" />
      <line x1={50} y1={70} x2={50} y2={78} stroke="#FFB84D" strokeWidth={3.5} strokeLinecap="round" />
      {note < 0.5 && note > 0.0 ? (
        <text x={72} y={20 - note * 40} fontSize={26} fill="#E85D9A" opacity={1 - note * 2} fontWeight={700} stroke="#FFFFFF" strokeWidth={4} paintOrder="stroke">
          ♪
        </text>
      ) : null}
    </svg>
  );
};

const Frame: React.FC<{ y: number; width: number; scale: number; ink: string; dim: number }> = ({ y, width, scale, ink, dim }) => {
  const x0 = W / 2 - width / 2;
  const x1 = W / 2 + width / 2;
  return (
    <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", scale, transformOrigin: `${W / 2}px 1030px`, opacity: dim }}>
      <path d={`M ${x0 - 70} 1010 L ${x0} ${y} L ${x0 + 70} 1010 M ${x1 - 70} 1010 L ${x1} ${y} L ${x1 + 70} 1010`} fill="none" stroke={rgba(ink, 0.12)} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 8)" />
      <path d={`M ${x0 - 70} 1010 L ${x0} ${y} L ${x0 + 70} 1010 M ${x1 - 70} 1010 L ${x1} ${y} L ${x1 + 70} 1010`} fill="none" stroke="#FFFFFF" strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M ${x0 - 40} ${y} L ${x1 + 40} ${y}`} stroke={rgba(ink, 0.12)} strokeWidth={42} strokeLinecap="round" transform="translate(0 8)" />
      <path d={`M ${x0 - 40} ${y} L ${x1 + 40} ${y}`} stroke="#FFFFFF" strokeWidth={38} strokeLinecap="round" />
      <path d={`M ${x0 - 20} ${y - 8} L ${x1 + 20} ${y - 8}`} stroke="#F2EEFF" strokeWidth={9} strokeLinecap="round" />
    </svg>
  );
};

const Row: React.FC<{ ids: number[]; c: number; len: number }> = ({ ids, c, len }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const n = ids.length;
  const sizes = rowSizes(n, PER_ROW);
  const places = rowPlaces(n, PER_ROW);
  const rows = sizes.length;
  const most = Math.max(...sizes);
  const gap = Math.min(240, 1560 / (most + (rows === 2 ? 0.5 : 0)));
  const beam = rows === 1 ? [230] : [190, 580];
  const drop = rows === 1 ? [545] : [340, 300]; // chain lengths
  const h = rows === 1 ? Math.min(240, gap * 1.0) : [Math.min(140, gap * 0.9), Math.min(185, gap * 1.0)];
  const exitAt = len - 1.5;
  const landed = 0.25 + (n - 1) * POP_STEP + 0.6;
  const rise = popIn(c + 0.5, 0.55) * (1 - smooth((c - (len - 0.8)) / 0.6));
  const swingOn = smooth((c - landed) / 1.2) * (1 - smooth((c - exitAt + 0.2) / 0.4));
  const out: React.ReactNode[] = [];
  for (let row = 0; row < rows; row++) {
    const hh = typeof h === "number" ? h : h[row];
    const L0 = drop[row];
    const width = (sizes[row] - 1) * gap + 150;
    const off = rows === 2 && row === 1 ? gap / 2 : 0;
    out.push(<Frame key={`f${row}`} y={beam[row]} width={width + (rows === 2 ? gap : 0)} scale={rise} ink={ink} dim={rows === 2 && row === 0 ? 0.85 : 1} />);
    if (row === 0) out.push(<Bird key="bird" x={W / 2 + (width + (rows === 2 ? gap : 0)) / 2 - 20} y={beam[0] - 18} c={c} />);
    const lat = Math.min(gap * 0.2, 100);
    ids.forEach((i, k) => {
      const p = places[k];
      if (p.row !== row) return;
      const L = letters[i];
      const x0 = W / 2 + (p.col - (p.per - 1) / 2) * gap + off;
      const t = c - 0.25 - k * POP_STEP;
      const te = c - exitAt - k * 0.05;
      if (t < -0.2 || rise < 0.5) return;
      // each swing a quarter of a cycle behind its neighbour
      const ph = (2 * Math.PI * c) / PERIOD - (p.col + (rows === 2 ? row * 1.5 : 0)) * (Math.PI / 2);
      const s = Math.sin(ph) * swingOn;
      const th = (ARC * Math.PI) / 180;
      const x = x0 + lat * s;
      const seatY = beam[row] + L0 * Math.cos(th * s * 0.9) + 0;
      const rot = s * 11;
      const near = 1 + 0.1 * s; // coming forward: a little bigger
      const sw = Math.min(gap * 0.85, hh * 0.85) * near;
      const seatTop = seatY - 4;
      const foot = seatTop + hh * 0.2 * near;
      let m: Motion;
      let look: Look;
      if (te >= 0) {
        m = leave(te, 160);
        look = still("jump");
      } else if (t < 0) {
        m = { ...idle(c, 0), scale: 0 };
        look = still("jump");
      } else {
        m = { ...idle(c + k * 0.1, 0), scale: Math.min(1, popIn(t, 0.45)) * near, h: t < 0.45 ? 80 * Math.sin((Math.PI * t) / 0.45) : 0 };
        look = still(Math.abs(s) > 0.85 || t < 0.5 ? "wave" : "stand");
      }
      if (te > 0.5) return;
      const seatOp = clamp01(1 - te / 0.2);
      out.push(
        <React.Fragment key={L.upper}>
          <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: seatOp * clamp01(t / 0.2 + 0.4) }}>
            {[-1, 1].map((sd) => (
              <line key={sd} x1={x0 + sd * sw * 0.42 * 0.7} y1={beam[row]} x2={x + sd * sw * 0.42} y2={seatTop + 12} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
            ))}
          </svg>
          <Actor upper={L.upper} look={look} x={x} footY={foot} height={hh} m={m} rot={rot} />
          <div style={{ position: "absolute", left: x - sw / 2, top: seatTop, width: sw, height: 24, borderRadius: 12, background: `linear-gradient(180deg, ${lighten(L.color, 0.4)}, ${L.color})`, border: "5px solid #FFFFFF", boxSizing: "border-box", boxShadow: `0 6px 0 ${rgba(ink, 0.14)}`, rotate: `${rot}deg`, opacity: seatOp * clamp01(t / 0.2 + 0.4), scale: m.scale === 0 ? 0 : 1 }} />
          <Sparkle x={x} y={foot - hh * 0.5} t={te - SPARKLE_AT} color={L.color} size={hh * 0.6} />
        </React.Fragment>,
      );
    });
  }
  return <>{out}</>;
};

export const GroupSwings: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_TURN), Math.floor(len / MIN_TURN)));
  const per = Math.min(MAX_TURN, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  const k = Math.min(turns - 1, Math.floor(t / turnLen));
  return <Row key={k} ids={ids.slice(k * per, (k + 1) * per)} c={t - k * turnLen} len={turnLen} />;
};
