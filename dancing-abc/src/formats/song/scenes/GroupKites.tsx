// Group line, "kites" style: the letters stand in a row along the bottom and each one lets a kite of its own colour fly
// up on a string: a smiling diamond kite with a ribbon tail of little bows. The kites sail around in the sky on slow
// swoops, every kite at its own height and its own pace, tilting into the swoop with the tail waving behind it, while
// each letter leans a little the way its kite pulls, waves and hops on the beat. As the line ends the kites float up and
// away and the letters spring off. One row up to 13 letters, two rows (the back one smaller) up to 26.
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
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_ROW = 13;
const TIERS = [330, 470, 390, 520, 300, 440]; // kite heights, picked by letter number

const Kite: React.FC<{ x: number; y: number; w: number; color: string; tilt: number; c: number; k: number; ink: string }> = ({ x, y, w, color, tilt, c, k, ink }) => {
  const hh = w * 1.3;
  // the tail: a wavy ribbon that follows the kite, with bows along it
  const seg = 7;
  const pts: [number, number][] = [];
  for (let s = 0; s <= seg; s++) {
    const d = (s / seg) * w * 1.5;
    pts.push([Math.sin(c * 2.4 * Math.PI * 0.5 - s * 0.9 + k) * (6 + s * 4) - Math.sin((tilt * Math.PI) / 180) * d, hh * 0.5 + d * Math.cos((tilt * Math.PI) / 180)]);
  }
  const d = pts.map((p, i) => `${i ? "L" : "M"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return (
    <svg width={w * 4} height={hh * 3.4} viewBox={`${-w * 2} ${-hh * 0.8} ${w * 4} ${hh * 3.4}`} style={{ position: "absolute", left: x - w * 2, top: y - hh * 0.8, overflow: "visible" }}>
      <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={lighten(color, 0.2)} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      {pts.slice(2).filter((_, i) => i % 2 === 0).map((p, i) => (
        <g key={i} transform={`translate(${p[0]} ${p[1]}) rotate(${i * 25 - 20})`}>
          <path d="M 0 0 L -13 -8 L -13 8 Z M 0 0 L 13 -8 L 13 8 Z" fill={i % 2 ? "#FFFFFF" : color} stroke={i % 2 ? color : "#FFFFFF"} strokeWidth={3} strokeLinejoin="round" />
        </g>
      ))}
      <g transform={`rotate(${tilt})`}>
        <ellipse cx={0} cy={hh * 0.62} rx={w * 0.5} ry={6} fill={rgba(ink, 0.0)} />
        <path d={`M 0 ${-hh * 0.5} L ${w * 0.5} ${-hh * 0.08} L 0 ${hh * 0.5} L ${-w * 0.5} ${-hh * 0.08} Z`} fill={lighten(color, 0.15)} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
        <path d={`M 0 ${-hh * 0.5} L ${w * 0.5} ${-hh * 0.08} L 0 ${hh * 0.5} Z`} fill={color} />
        <path d={`M 0 ${-hh * 0.5} L 0 ${hh * 0.5} M ${-w * 0.5} ${-hh * 0.08} L ${w * 0.5} ${-hh * 0.08}`} stroke="#FFFFFF" strokeWidth={3.5} opacity={0.7} />
        <path d={`M ${-w * 0.18} ${-hh * 0.3} L ${-w * 0.02} ${-hh * 0.12}`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.6} />
        {/* a small smile */}
        <circle cx={-w * 0.12} cy={hh * 0.04} r={4} fill="#4A3A5A" />
        <circle cx={w * 0.12} cy={hh * 0.04} r={4} fill="#4A3A5A" />
        <path d={`M ${-w * 0.1} ${hh * 0.14} Q 0 ${hh * 0.22} ${w * 0.1} ${hh * 0.14}`} fill="none" stroke="#4A3A5A" strokeWidth={3.5} strokeLinecap="round" />
      </g>
    </svg>
  );
};

export const GroupKites: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const { ids, beats: len } = shot;
  const n = ids.length;
  const sizes = rowSizes(n, PER_ROW);
  const places = rowPlaces(n, PER_ROW);
  const two = sizes.length > 1;
  const most = Math.max(...sizes);
  const gap = Math.min(220, 1700 / most);
  const h = two ? Math.min(150, gap * 1.25) : Math.min(235, gap * 1.3);
  const feet = two ? [800, 975] : [960];
  const exitAt = len - 1.5;
  const sched: Sched = [[-9, "wave"]];
  for (let b = 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const kw = two ? Math.min(115, gap * 0.85) : Math.min(150, gap * 0.9);
  const out: React.ReactNode[] = [];
  const order = ids.map((_, k) => k).sort((a, b) => places[a].row - places[b].row);
  order.forEach((k) => {
    const L = letters[ids[k]];
    const p = places[k];
    const x = W / 2 + (p.col - (p.per - 1) / 2) * gap;
    const foot = feet[p.row];
    const t = c - 0.1 - k * 0.07;
    const te = c - exitAt - k * 0.05;
    if (t < 0) return;
    const hand = { x: x + h * 0.22, y: foot - h * 0.72 };
    // the kite's own swoop
    const ph = k * 0.9;
    const sx = Math.min(gap * 0.9, 170);
    const kx = x + sx * Math.sin((c / 8) * 2 * Math.PI + ph) + 40 * Math.sin((c / 3) * 2 * Math.PI + ph * 2);
    const base = TIERS[(k * 5 + p.row * 2) % TIERS.length] - (two && p.row === 1 ? 60 : 0);
    const ky = base + 45 * Math.sin((c / 4) * 2 * Math.PI + ph * 1.3);
    const vx = Math.cos((c / 8) * 2 * Math.PI + ph);
    const tilt = vx * 14 + 4 * Math.sin(c * Math.PI + k);
    const up = smooth((t - 0.1) / 1.4); // the kite lifts from the hand
    const away = smooth(te / 1.2); // and floats off at the end
    const px = hand.x + (kx - hand.x) * up + away * 40;
    const py = hand.y + (ky - hand.y) * up - away * 700;
    const sc = Math.min(1, 0.25 + 0.75 * up) * popIn(t + 0.2, 0.5);
    const lean = clamp01(up) * clamp01(1 - away) * Math.max(-6, Math.min(8, (kx - x) / 25));
    let m: Motion;
    let look: Look;
    if (te >= 0.25) {
      m = leave(te - 0.25, 140);
      look = still("jump");
    } else {
      m = { ...idle(c + k * 0.17, 10), scale: Math.min(1, popIn(t + 0.3, 0.45)) };
      look = poseAt(sched, c);
    }
    const ctrlX = (hand.x + px) / 2 + (up < 1 ? 0 : 0) + 30 * Math.sin(c * Math.PI + k);
    const ctrlY = (hand.y + py) / 2 + (py - hand.y) * 0.1 + 40;
    const stringOp = clamp01(1 - away * 1.2);
    out.push(
      <React.Fragment key={L.upper}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: stringOp }}>
          <path d={`M ${hand.x} ${hand.y} Q ${ctrlX} ${ctrlY} ${px} ${py + kw * 0.65 * sc}`} fill="none" stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" />
        </svg>
        <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} rot={lean} />
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: sc, transformOrigin: `${px}px ${py}px` }}>
          <Kite x={px} y={py} w={kw} color={L.color} tilt={tilt} c={c} k={k} ink={ink} />
        </div>
        <Sparkle x={x} y={foot - h * 0.5} t={te - 0.25 - SPARKLE_AT} color={L.color} size={h * 0.6} />
      </React.Fragment>,
    );
  });
  return <>{out}</>;
};
