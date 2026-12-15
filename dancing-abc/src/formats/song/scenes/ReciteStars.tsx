// Recite, "stars" style: a night-sky card (so it reads over any backdrop) with faint twinkles and a sleepy moon, and
// a dim dot waiting where every letter will be. As a name is sung a shooting star streaks in from a corner, hits its
// dot exactly on the beat, bursts, and turns into the letter, which floats there in a soft glow of its own colour
// with a little twinkle. Once all shine they dance, then spring away and the sky fades. The letters float in a gentle
// zigzag; more than 9 letters: two or three rows.
import React from "react";
import { random } from "remotion";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, popIn, smooth, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const STAR = (() => {
  const p: string[] = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = k % 2 === 0 ? 50 : 23;
    p.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return p.join(" ");
})();
const FLOORS = { 1: [800], 2: [560, 930], 3: [430, 710, 985] };
const FLY_T = 0.6;
const DOTS = Array.from({ length: 46 }, (_, j) => ({ x: 90 + random(`s${j}x`) * 1740, y: 80 + random(`s${j}y`) * 920, r: 3 + random(`s${j}r`) * 5, ph: random(`s${j}p`) * 6 }));

const Star: React.FC<{ x: number; y: number; r: number; fill?: string; rot?: number; op?: number }> = ({ x, y, r, fill = "#FFE45E", rot = 0, op = 1 }) => (
  <svg width={r * 2.4} height={r * 2.4} viewBox="-60 -60 120 120" style={{ position: "absolute", left: x - r * 1.2, top: y - r * 1.2, rotate: `${rot}deg`, opacity: op, overflow: "visible" }}>
    <polygon points={STAR} fill={fill} stroke="#FFFFFF" strokeWidth={9} strokeLinejoin="round" />
    <circle cx={-10} cy={-12} r={7} fill="#FFFFFF" opacity={0.75} />
  </svg>
);

export const ReciteStars: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { floors: FLOORS, caps: [300, 200, 140], pitch: [300, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const show = popIn(c + 0.5, 0.45) * out;
  const blink = (c % 6) / 6 > 0.9;
  const lastHit = Math.max(-1, ...calls.map((x) => (x.at <= c ? x.at : -1)));
  const happy = lastHit >= 0 && c - lastHit < 1.2;
  const centre = (k: number) => {
    const cell = cs[k];
    return { x: cell.x, y: cell.floor - cell.h * 0.52 + (cell.rows === 1 ? (k % 2 ? 1 : -1) * 42 : (k % 2 ? 1 : -1) * 14) };
  };
  return (
    <>
      {show > 0.01 ? (
        <div style={{ position: "absolute", left: 50, top: 40, width: 1820, height: 1000, borderRadius: 56, background: "linear-gradient(180deg,#27307A,#5B49A6 70%,#8466BE)", border: "8px solid #FFFFFF", boxShadow: `0 12px 0 ${rgba("#2B2350", 0.18)}`, scale: show, opacity: clamp01(show * 1.4) * 0.94, overflow: "hidden" }}>
          {DOTS.map((d, j) => (
            <div key={j} style={{ position: "absolute", left: d.x - 50 - d.r, top: d.y - 40 - d.r, width: d.r * 2, height: d.r * 2, borderRadius: "50%", background: "#FFFFFF", opacity: 0.35 + 0.3 * Math.sin(c * 1.4 + d.ph) }} />
          ))}
          {/* the moon, dozing, with one eye open on each name */}
          <div style={{ position: "absolute", left: 1640 - 50, top: 70 - 40, width: 110, height: 110, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%,#FFFBE0,#FFE9A0)", boxShadow: "0 0 50px rgba(255,240,170,0.5)", border: "5px solid #FFFFFF" }}>
            <div style={{ position: "absolute", left: 24, top: 46, width: 20, height: happy && !blink ? 14 : 5, borderRadius: 10, background: "#5A4A7A" }} />
            <div style={{ position: "absolute", left: 66, top: 46, width: 20, height: happy && !blink ? 14 : 5, borderRadius: 10, background: "#5A4A7A" }} />
            <div style={{ position: "absolute", left: 44, top: 66, width: 22, height: happy ? 14 : 8, borderRadius: "0 0 14px 14px", background: "#E8738F" }} />
            <div style={{ position: "absolute", left: 14, top: 62, width: 16, height: 10, borderRadius: "50%", background: "#FF9FB8", opacity: 0.8 }} />
            <div style={{ position: "absolute", left: 80, top: 62, width: 16, height: 10, borderRadius: "50%", background: "#FF9FB8", opacity: 0.8 }} />
          </div>
        </div>
      ) : null}
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const { x, y } = centre(k);
        const cell = cs[k];
        const lh = cell.h;
        const t = c - at;
        const dir = k % 2 ? 1 : -1;
        const fly = clamp01((c - (at - FLY_T)) / FLY_T);
        const sx = x + dir * 520;
        const sy = y - 430;
        const px = (u: number) => sx + (x - sx) * (1 - Math.pow(1 - u, 3));
        const py = (u: number) => sy + (y - sy) * (1 - Math.pow(1 - u, 3));
        const m: Motion = { h: 0, sx: 1, sy: 1, scale: t < 0.12 ? 0 : Math.min(1, popIn(t - 0.12, 0.5)) };
        const burst = t >= 0 ? Math.sin(Math.PI * clamp01(t / 0.55)) : 0;
        const float = Math.sin(c * 1.9 + k * 1.3) * 9;
        return (
          <React.Fragment key={L.upper}>
            {/* the waiting dot */}
            {t < 0 && show > 0.01 ? <Star x={x} y={y} r={11 * show} fill="#C9C3F2" op={(0.35 + 0.25 * Math.sin(c * 3 + k)) * clamp01(-t * 2)} /> : null}
            {/* the glow it leaves */}
            {t >= 0 && out > 0.01 ? <div style={{ position: "absolute", left: x - lh * 0.8, top: y - lh * 0.8 + float, width: lh * 1.6, height: lh * 1.6, borderRadius: "50%", background: `radial-gradient(closest-side, ${rgba(lighten(L.color, 0.4), 0.55)}, ${rgba(lighten(L.color, 0.4), 0)})`, opacity: out * smooth(t / 0.4), scale: 0.9 + 0.1 * Math.sin(c * 2 + k) }} /> : null}
            {/* the shooting star with its tail */}
            {fly > 0 && t < 0.5 ? (
              <>
                {Array.from({ length: 9 }, (_, j) => {
                  const u = Math.max(0, fly - (j + 1) * 0.045);
                  return <div key={j} style={{ position: "absolute", left: px(u) - 14 * (1 - j / 10), top: py(u) - 14 * (1 - j / 10), width: 28 * (1 - j / 10), height: 28 * (1 - j / 10), borderRadius: "50%", background: "#FFF3A8", opacity: (1 - j / 9) * 0.7 * (t < 0 ? 1 : 1 - t * 2) }} />;
                })}
                <Star x={px(fly)} y={py(fly)} r={(t < 0 ? 26 : 26 + 40 * burst - 40 * smooth(t / 0.5))} rot={fly * 260 + t * 200} />
              </>
            ) : null}
            <Sparkle x={x} y={y} t={t} color="#FFE45E" size={lh * 0.9} />
            {t >= 0.12 ? <Performer i={i} k={k} at={at + 0.12} c={c} exitAt={exitAt} dance={dance} x={x} y={y + lh * 0.5 + float} h={lh} m={m} bob={0} shadow={false} /> : null}
            {/* a tiny twinkle above its head */}
            {t >= 0.6 && c < exitAt ? <Star x={x + lh * 0.42} y={y - lh * 0.55 + float} r={9 + 3 * Math.sin(c * 4 + k)} rot={c * 40} op={out} /> : null}
          </React.Fragment>
        );
      })}
    </>
  );
};
