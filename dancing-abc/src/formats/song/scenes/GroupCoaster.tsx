// Group line, "coaster" style: a rolling roller-coaster track of hills and dips (white rail on thin supports) scrolls past
// while a train of little colourful cars, one per letter, rolls in from the left and stays in the middle of the screen:
// the train rises over every hill and dips down every valley, each car tilting with the track. Going down, the letters
// throw their arms up ("wheee") and little speed lines trail behind; going up they sit still and hold on. The track
// pattern moves a quarter of a hill a beat, so the cars reach a crest on the beat. As the line ends the train rolls off
// to the right. Up to 7 cars a track, two tracks (one above the other) for 8 to 14 letters, and a bigger group rides in
// turns (a short line shows only the first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { idle, smooth, type Motion } from "../../../kit/motion";
import { still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_TRACK = 7;
const MAX_TURN = 14;
const MIN_TURN = 8;
const PERIOD = 1040; // px of one hill and one valley
const IN_T = 1.8;
const OUT_T = 1.6;

const Train: React.FC<{ ids: number[]; c: number; len: number }> = ({ ids, c, len }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const n = ids.length;
  const sizes = rowSizes(n, PER_TRACK);
  const places = rowPlaces(n, PER_TRACK);
  const two = sizes.length > 1;
  const most = Math.max(...sizes);
  const gap = Math.min(250, 1560 / most);
  const h = two ? Math.min(165, gap * 1.15) : Math.min(235, gap * 1.15);
  const bases = two ? [520, 860] : [700];
  const amp = two ? 60 : 105;
  const exitAt = len - OUT_T - 0.2;
  const inU = smooth((c + 0.3) / IN_T);
  const outU = smooth((c - exitAt) / OUT_T);
  const shift = -(W * 0.6) * (1 - inU) + (W * 0.7) * outU;
  const scroll = c * (PERIOD / 4);
  const trackY = (row: number, x: number) => bases[row] + amp * Math.sin((2 * Math.PI * (x + scroll)) / PERIOD + row * 1.7);
  const slopeAt = (row: number, x: number) => amp * ((2 * Math.PI) / PERIOD) * Math.cos((2 * Math.PI * (x + scroll)) / PERIOD + row * 1.7);
  const carW = Math.min(gap * 0.96, h * 1.0);
  const carH = h * 0.3;
  const out: React.ReactNode[] = [];
  sizes.forEach((_, row) => {
    // the track: supports first, then the rail
    const pts: string[] = [];
    for (let x = -60; x <= W + 60; x += 20) pts.push(`${x},${trackY(row, x).toFixed(1)}`);
    const sp = 150;
    const off = scroll % sp;
    out.push(
      <svg key={`tr${row}`} width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: smooth((c + 0.3) / 0.8) * (1 - outU * 0.0) }}>
        {Array.from({ length: Math.ceil(W / sp) + 2 }, (_, s) => {
          const x = s * sp - off;
          return <line key={s} x1={x} y1={trackY(row, x) + 8} x2={x} y2={1040} stroke={rgba(ink, row === 0 && two ? 0.12 : 0.16)} strokeWidth={14} strokeLinecap="round" />;
        })}
        <polyline points={pts.join(" ")} fill="none" stroke={rgba(ink, 0.15)} strokeWidth={26} strokeLinejoin="round" transform="translate(0 9)" />
        <polyline points={pts.join(" ")} fill="none" stroke="#FFFFFF" strokeWidth={22} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={pts.join(" ")} fill="none" stroke="#F6C445" strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="26 22" />
      </svg>,
    );
    ids.forEach((i, k) => {
      const p = places[k];
      if (p.row !== row) return;
      const L = letters[i];
      const x = W / 2 + (p.col - (p.per - 1) / 2) * gap + shift;
      if (x < -250 || x > W + 250) return;
      const y = trackY(row, x);
      const slope = slopeAt(row, x);
      const tilt = (Math.atan(slope) * 180) / Math.PI * 0.6;
      const th = (tilt * Math.PI) / 180;
      const down = slope > 0.12;
      const m: Motion = idle(c + k * 0.15, 0);
      const d = carH * 0.62;
      const fx = x + Math.sin(th) * d;
      const fy = y - Math.cos(th) * d;
      out.push(
        <React.Fragment key={L.upper}>
          {down
            ? [0, 1, 2].map((s) => <div key={s} style={{ position: "absolute", left: x - carW * 0.75 - s * 14, top: y - h * (0.5 + s * 0.16), width: 38 - s * 6, height: 6, borderRadius: 3, background: "rgba(255,255,255,0.85)" }} />)
            : null}
          <Actor upper={L.upper} look={still(down ? "jump" : "stand")} x={fx} footY={fy} height={h} m={m} rot={tilt} />
          <div style={{ position: "absolute", left: x - carW / 2, top: y - carH * 1.05, width: carW, height: carH, rotate: `${tilt}deg`, transformOrigin: `50% ${carH * 1.05}px` }}>
            <div style={{ position: "absolute", inset: 0, borderRadius: `${carH * 0.25}px ${carH * 0.25}px ${carH * 0.5}px ${carH * 0.5}px`, background: `linear-gradient(180deg, ${lighten(L.color, 0.3)}, ${L.color})`, border: "6px solid #FFFFFF", boxSizing: "border-box", boxShadow: `0 6px 0 ${rgba(ink, 0.14)}` }} />
            <div style={{ position: "absolute", left: carW * 0.12, top: carH * 0.14, width: carW * 0.5, height: carH * 0.16, borderRadius: 8, background: "rgba(255,255,255,0.6)" }} />
            <div style={{ position: "absolute", left: carW * 0.2, top: carH * 0.92, width: carH * 0.34, height: carH * 0.34, borderRadius: "50%", background: "#FFFFFF", border: `4px solid ${rgba(ink, 0.45)}`, boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: carW * 0.8 - carH * 0.34, top: carH * 0.92, width: carH * 0.34, height: carH * 0.34, borderRadius: "50%", background: "#FFFFFF", border: `4px solid ${rgba(ink, 0.45)}`, boxSizing: "border-box" }} />
          </div>
        </React.Fragment>,
      );
    });
  });
  return <>{out}</>;
};

export const GroupCoaster: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_TURN), Math.floor(len / MIN_TURN)));
  const per = Math.min(MAX_TURN, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  const k = Math.min(turns - 1, Math.floor(t / turnLen));
  return <Train key={k} ids={ids.slice(k * per, (k + 1) * per)} c={t - k * turnLen} len={turnLen} />;
};
