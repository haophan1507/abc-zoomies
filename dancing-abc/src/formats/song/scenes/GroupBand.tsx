// Group line, "band" style: a curved stage of colourful podium blocks (the middle ones the highest) rises, and the letters
// drop onto it, each with a little drum in front of it. Then the band plays: the drums are hit in turn, the letter
// that has just hit bounces and sways, and from every drum a musical note floats up in the letter's colour, swaying
// as it rises and fading near the top. As the line ends the band springs away and the podiums sink. One row up to 9
// letters, two rows (the back one on higher blocks) up to 18, a bigger group goes in turns (a short line shows only the
// first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, drop, DROP_TOTAL, FALL, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_ROW = 9;
const MAX_TURN = 18;
const MIN_TURN = 6;
const DROP_STEP = 0.08;

const Note: React.FC<{ x: number; y: number; size: number; color: string; tilt: number; op: number }> = ({ x, y, size, color, tilt, op }) => (
  <svg viewBox="0 0 60 80" width={size} height={size * (80 / 60)} style={{ position: "absolute", left: x - size / 2, top: y - size * 0.66, opacity: op, rotate: `${tilt}deg`, overflow: "visible" }}>
    <path d="M 26 56 L 26 10 Q 26 6 30 7 L 48 14 Q 52 16 52 22 L 52 28 Q 52 30 48 28 L 34 22 L 34 56 Z" fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
    <ellipse cx={20} cy={58} rx={14} ry={11} fill={color} stroke="#FFFFFF" strokeWidth={5} transform="rotate(-18 20 58)" />
    <ellipse cx={16} cy={54} rx={5} ry={3} fill="#FFFFFF" opacity={0.6} />
  </svg>
);

const Drum: React.FC<{ x: number; y: number; w: number; color: string; hit: number; ink: string }> = ({ x, y, w, color, hit, ink }) => {
  const hh = w * 0.62;
  const sq = 1 - 0.1 * hit;
  return (
    <svg width={w} height={hh} viewBox="0 0 100 62" style={{ position: "absolute", left: x - w / 2, top: y - hh, overflow: "visible", scale: `${1 + 0.05 * hit} ${sq}`, transformOrigin: "50% 100%" }}>
      <path d="M 4 18 L 4 48 Q 4 60 50 60 Q 96 60 96 48 L 96 18 Z" fill={color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      <path d="M 14 24 L 24 52 M 40 26 L 50 56 M 62 26 L 52 56 M 86 24 L 76 52" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.75} />
      <ellipse cx={50} cy={18} rx={46} ry={14} fill="#FFFFFF" stroke={color} strokeWidth={5} />
      <ellipse cx={42} cy={15} rx={20} ry={4} fill={lighten(color, 0.7)} opacity={0.8} />
      <ellipse cx={50} cy={62} rx={40} ry={4} fill={rgba(ink, 0.15)} />
    </svg>
  );
};

const Band: React.FC<{ ids: number[]; c: number; len: number }> = ({ ids, c, len }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const n = ids.length;
  const sizes = rowSizes(n, PER_ROW);
  const places = rowPlaces(n, PER_ROW);
  const rows = sizes.length;
  const most = Math.max(...sizes);
  const gap = Math.min(220, 1700 / most);
  const h = rows === 1 ? Math.min(240, gap * 1.25) : Math.min(165, gap * 1.2);
  const base = rows === 1 ? [880] : [660, 925];
  const arc = rows === 1 ? 120 : 60;
  const exitAt = len - 1.5;
  const landed = 0.25 + n * DROP_STEP + DROP_TOTAL;
  const rise = popIn(c + 0.5, 0.5) * (1 - smooth((c - (len - 0.8)) / 0.6));
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(landed / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const info = ids.map((_, k) => {
    const p = places[k];
    const x = W / 2 + (p.col - (p.per - 1) / 2) * gap;
    const mid = (p.per - 1) / 2;
    const hb = 30 + arc * (1 - Math.abs(p.col - mid) / Math.max(1, mid)) ** 1.2;
    return { x, foot: base[p.row] - hb, hb, row: p.row };
  });
  const out: React.ReactNode[] = [];
  for (let row = 0; row < rows; row++) {
    out.push(
      <div key={`p${row}`} style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: `1 ${rise}`, transformOrigin: `${W / 2}px ${base[row] + 60}px` }}>
        {ids.map((i, k) => {
          if (info[k].row !== row) return null;
          const { x, foot } = info[k];
          const col = letters[i].color;
          const bw = gap * 0.96;
          return (
            <div key={k} style={{ position: "absolute", left: x - bw / 2, top: foot, width: bw, height: base[row] + 70 - foot, borderRadius: "14px 14px 0 0", background: `linear-gradient(180deg, ${lighten(col, 0.5)}, ${lighten(col, 0.15)})`, border: "6px solid #FFFFFF", borderBottom: "none", boxSizing: "border-box", boxShadow: `0 -4px 0 ${rgba(ink, 0.06)}` }}>
              <div style={{ position: "absolute", left: 10, top: 8, width: bw * 0.4, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.7)" }} />
            </div>
          );
        })}
      </div>,
    );
    ids.forEach((i, k) => {
      if (info[k].row !== row) return;
      const L = letters[i];
      const { x, foot } = info[k];
      const t = c - 0.25 - k * DROP_STEP;
      const te = c - exitAt - k * 0.05;
      if (t < 0 || rise < 0.6) return;
      // the drums are hit in turn: a hit lands every half beat, alternately
      const ph = (((c + (k % 2) * 0.5) % 1) + 1) % 1;
      const playing = t > DROP_TOTAL && te < 0;
      const hit = playing ? Math.exp(-7 * ph) : 0;
      let m: Motion;
      let look: Look;
      if (te >= 0) {
        m = leave(te, 160);
        look = still("jump");
      } else if (t < DROP_TOTAL) {
        m = drop(t, 750);
        look = still(t < FALL ? "jump" : "stand");
      } else {
        const b = idle(c + k * 0.13, 0);
        m = { ...b, h: 18 * hit, sy: b.sy + 0.04 * hit, sx: b.sx - 0.03 * hit };
        look = poseAt(sched, c);
      }
      out.push(
        <React.Fragment key={L.upper}>
          <Puff x={x} y={foot} t={t - FALL} spread={h * 0.5} />
          <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} rot={playing ? Math.sin(c * Math.PI + k * 0.9) * 3 : 0} />
          {t > DROP_TOTAL * 0.8 && te < 0.3 ? <Drum x={x} y={foot + h * 0.02 - m.h * 0.5} w={h * 0.55} color={L.color} hit={hit} ink={ink} /> : null}
          <Sparkle x={x} y={foot - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />
        </React.Fragment>,
      );
    });
  }
  // the notes float up from the drums, in front of everything
  ids.forEach((i, k) => {
    if (c < landed || c > exitAt + 0.3) return;
    const L = letters[i];
    const { x, foot } = info[k];
    const p = ((((c + k * 0.37 - landed) / 2) % 1) + 1) % 1;
    const rise2 = 120 + h * 1.4;
    const y = foot - h * 0.7 - p * rise2;
    const op = clamp01(p / 0.12) * clamp01((1 - p) / 0.3);
    out.push(<Note key={`n${k}`} x={x + (k % 2 ? 1 : -1) * (h * 0.3 + 30 * Math.sin(p * Math.PI * 2 + k)) } y={y} size={h * 0.3 + 14} color={L.color} tilt={Math.sin(p * Math.PI * 3 + k) * 18} op={op * 0.95} />);
  });
  return <>{out}</>;
};

export const GroupBand: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_TURN), Math.floor(len / MIN_TURN)));
  const per = Math.min(MAX_TURN, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  const k = Math.min(turns - 1, Math.floor(t / turnLen));
  return <Band key={k} ids={ids.slice(k * per, (k + 1) * per)} c={t - k * turnLen} len={turnLen} />;
};
