// Group line, "trampoline" style: a wide trampoline springs up from the floor (padded rim, springy bed, sturdy legs) and
// the letters drop onto it side by side. Then they take turns, A first: a letter crouches into the bed, shoots up with a
// somersault, waves at the top and lands again with a squash, and every time the bed dips under the jumper and bounces
// back, a puff of stars at the landing. The ones waiting bob a little on the beat. As the line ends they spring away
// and the trampoline sinks. Up to 9 letters a trampoline, two trampolines (one behind the other) for 10 to 14 letters,
// and a bigger group goes in turns (a short line shows only the first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { still, type Look } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_BED = 9;
const MAX_TURN = 14;
const MIN_TURN = 8;
const DROP_STEP = 0.09;
const HOP = 1.3; // beats a hop lasts (the air time is the middle of it)
const CROUCH = 0.3; // beats the crouch before take-off takes
const RECOIL = 0.55; // beats the bed rebounds after a landing

const Bed: React.FC<{ y: number; wp: number; sag: (x: number) => number; color: string; ink: string; scale: number }> = ({ y, wp, sag, color, ink, scale }) => {
  const x0 = W / 2 - wp / 2;
  const pts: string[] = [];
  for (let x = x0; x <= x0 + wp + 0.1; x += 20) pts.push(`${x.toFixed(1)},${(y + sag(x)).toFixed(1)}`);
  const legs = Math.max(2, Math.round(wp / 520) + 1);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale, transformOrigin: `${W / 2}px ${y + 120}px` }}>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {Array.from({ length: legs }, (_, q) => {
          const x = x0 + 50 + (q / (legs - 1)) * (wp - 100);
          return <path key={q} d={`M ${x - 26} ${y + 120} L ${x - 8} ${y + 22} L ${x + 8} ${y + 22} L ${x + 26} ${y + 120}`} fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" />;
        })}
        <ellipse cx={W / 2} cy={y + 124} rx={wp / 2 + 20} ry={14} fill={rgba(ink, 0.1)} />
        {/* the springs under the bed */}
        {Array.from({ length: Math.floor(wp / 90) }, (_, q) => {
          const x = x0 + 45 + q * 90;
          const top = y + sag(x) + 20;
          return <path key={q} d={`M ${x} ${top} l 8 7 l -16 7 l 16 7 l -16 7 l 8 7`} fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth={4} strokeLinejoin="round" />;
        })}
        {/* the bed: a thick pale strip with a coloured edge */}
        <polyline points={pts.join(" ")} fill="none" stroke={rgba(ink, 0.18)} strokeWidth={48} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 8)" />
        <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth={44} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={pts.join(" ")} fill="none" stroke={lighten(color, 0.6)} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -8)" />
        <circle cx={x0} cy={y} r={26} fill={color} stroke="#FFFFFF" strokeWidth={6} />
        <circle cx={x0 + wp} cy={y} r={26} fill={color} stroke="#FFFFFF" strokeWidth={6} />
      </svg>
    </div>
  );
};

const Jumpers: React.FC<{ ids: number[]; c: number; len: number }> = ({ ids, c, len }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const n = ids.length;
  const sizes = rowSizes(n, PER_BED);
  const places = rowPlaces(n, PER_BED);
  const rows = sizes.length;
  const most = Math.max(...sizes);
  const wp = Math.min(1700, most * 230 + 180);
  const gap = (wp - 180) / Math.max(1, most);
  const h = rows === 1 ? Math.min(250, gap * 1.2) : Math.min(165, gap * 1.2);
  const jumpH = rows === 1 ? 290 : 150;
  const bedY = rows === 1 ? [800] : [610, 930];
  const exitAt = len - 1.5;
  const landed = 0.25 + n * DROP_STEP + DROP_TOTAL;
  const step = Math.min(0.55, 4 / n);
  const period = Math.max(2, Math.ceil((n * step + 1) / 2) * 2);
  const first = Math.ceil(landed / 2) * 2;
  const rise = popIn(c + 0.5, 0.55) * (1 - smooth((c - (len - 0.8)) / 0.6));
  // when has letter k taken off (in beats since the cycle's start); the hop of its latest cycle
  const hopOf = (k: number) => {
    if (c < first - CROUCH) return { u: -1, cyc: 0 };
    const cyc = Math.floor((c - first + CROUCH - k * step) / period);
    const u = (c - first - cyc * period - k * step) / HOP;
    return { u, cyc };
  };
  const cols = places.map((p) => W / 2 + (p.col - (p.per - 1) / 2) * gap);
  // the bed of each row dips under whoever is crouching or has just landed
  const depthOf = (k: number) => {
    if (c >= exitAt - 0.2) return 0;
    const { u } = hopOf(k);
    if (u < 0 && u > -CROUCH / HOP) return 55 * smooth(1 - -u / (CROUCH / HOP)); // pressing down
    if (u >= 1 && u < 1 + RECOIL / HOP) {
      const w = (u - 1) / (RECOIL / HOP);
      return 62 * Math.exp(-w * 3) * Math.cos(w * Math.PI * 1.5);
    }
    return 0;
  };
  const depths = ids.map((_, k) => depthOf(k));
  const sagFn = (row: number) => (x: number) => {
    let s = 0;
    ids.forEach((_, k) => {
      if (places[k].row !== row) return;
      s += depths[k] * Math.exp(-(((x - cols[k]) / (gap * 0.55)) ** 2));
    });
    return s;
  };
  const out: React.ReactNode[] = [];
  sizes.forEach((_, row) => {
    const sag = sagFn(row);
    out.push(<Bed key={`b${row}`} y={bedY[row]} wp={wp} sag={sag} color={letters[ids[Math.floor(n / 2)]].color} ink={ink} scale={rise} />);
    ids.forEach((i, k) => {
      if (places[k].row !== row) return;
      const L = letters[i];
      const x = cols[k];
      const t = c - 0.25 - k * DROP_STEP;
      if (t < 0 || rise < 0.5) return;
      const te = c - exitAt - k * 0.05;
      const base = bedY[row] - 20;
      const { u } = hopOf(k);
      let m: Motion;
      let look: Look;
      let spin = 0;
      let foot = base + sag(x);
      if (te >= 0) {
        m = leave(te, 170);
        look = still("jump");
      } else if (t < DROP_TOTAL) {
        m = drop(t, 750);
        look = still(t < FALL ? "jump" : "stand");
      } else if (u >= 0 && u < 1) {
        // in the air: up with the crouch's push, a somersault on the way up, a wave at the top
        const air = Math.sin(Math.PI * u);
        m = { h: jumpH * air, sx: 1 - 0.08 * air, sy: 1 + 0.12 * air, scale: 1 };
        spin = smooth((u - 0.12) / 0.7) * 360;
        look = still(u > 0.35 && u < 0.7 ? "wave" : "jump");
        foot = base;
      } else if (u < 0 && u > -CROUCH / HOP) {
        const w = smooth(1 - -u / (CROUCH / HOP));
        m = { h: 0, sx: 1 + 0.1 * w, sy: 1 - 0.14 * w, scale: 1 };
        look = still("stand");
      } else if (u >= 1 && u < 1 + 0.3 / HOP) {
        const w = Math.sin((Math.PI * (u - 1)) / (0.3 / HOP));
        m = { h: 0, sx: 1 + 0.16 * w, sy: 1 - 0.2 * w, scale: 1 };
        look = still("stand");
      } else {
        const b = idle(c + k * 0.2, 12);
        m = b;
        look = still("stand");
        foot = base + sag(x);
      }
      out.push(
        <React.Fragment key={L.upper}>
          <Puff x={x} y={base + 12} t={t - FALL} spread={h * 0.5} />
          {u >= 1 && u < 1.4 ? <Sparkle x={x} y={base - 20} t={(u - 1) * HOP} color={L.color} size={h * 0.5} /> : null}
          <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} spin={spin} rot={0} />
          <Sparkle x={x} y={foot - 120 - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />
        </React.Fragment>,
      );
    });
  });
  return <>{out}</>;
};

export const GroupTrampoline: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_TURN), Math.floor(len / MIN_TURN)));
  const per = Math.min(MAX_TURN, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  const k = Math.min(turns - 1, Math.floor(t / turnLen));
  return <Jumpers key={k} ids={ids.slice(k * per, (k + 1) * per)} c={t - k * turnLen} len={turnLen} />;
};
