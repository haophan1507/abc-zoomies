// Recite, "conveyor" style: a belt runs right to left along each row, its stripes sliding, from a little machine at the
// right edge. As a name is sung its letter pops out of the machine (a puff of steam), rides the belt trotting, and
// bumps to a stop against the last letter (or the stopper post) exactly on the beat, with a squash and a ding sparkle.
// Letters therefore queue up in order, A first at the left. Once all are in they dance, then spring away. The ride
// speed is the same for all, so letters sung together do not overlap. More than 9 letters: two or three belts.
import React from "react";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, popIn, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const HATCH_X = 1868;
const SPEED = 700; // px per beat

export const ReciteConveyor: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [300, 190, 130], pitch: [300, 200], width: 1650 });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const show = popIn(c + 0.5, 0.45) * out;
  const rowsOf = Array.from(new Set(cs.map((x) => x.row)));
  const first = (r: number) => cs.find((x) => x.row === r) as (typeof cs)[number];
  const belt = (cell: (typeof cs)[number]) => (cell.rows === 1 ? 88 : cell.rows === 2 ? 64 : 48);
  const startOf = (k: number) => {
    const dist = HATCH_X - cs[k].x;
    const v = Math.max(SPEED, dist / (calls[k].at + 0.4));
    return calls[k].at - dist / v;
  };
  const tread = (c * 420) % 120;
  return (
    <>
      {show > 0.01
        ? rowsOf.map((r) => {
            const f = first(r);
            const bh = belt(f);
            const top = f.floor - 4;
            const firstAt = calls[cs.findIndex((x) => x.row === r)].at;
            const ts = c - firstAt;
            const hit = ts >= 0 ? Math.exp(-ts * 7) * Math.abs(Math.cos(ts * 15)) : 0;
            const bw = Math.max(34, f.h * 0.16);
            const bhh = f.h * 0.5;
            const bx = f.x - f.pitch * 0.5 - bw * 0.5;
            const rr = bh * 0.2;
            return (
              <svg key={r} width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, scale: show, transformOrigin: `50% ${top}px`, overflow: "visible" }}>
                <defs>
                  <clipPath id={`bt${r}`}>
                    <rect x={40} y={top} width={1780} height={bh} rx={bh * 0.3} />
                  </clipPath>
                  <linearGradient id={`bg${r}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#7C88B8" />
                    <stop offset="1" stopColor="#5A6696" />
                  </linearGradient>
                </defs>
                <rect x={50} y={top + 8} width={1770} height={bh} rx={bh * 0.3} fill={rgba(ink, 0.18)} />
                <rect x={40} y={top} width={1780} height={bh} rx={bh * 0.3} fill={`url(#bg${r})`} stroke="#FFFFFF" strokeWidth={6} />
                <g clipPath={`url(#bt${r})`}>
                  {/* tread marks, sliding with the belt */}
                  {Array.from({ length: 16 }, (_, j) => {
                    const x = 20 + j * 120 - tread;
                    return <polygon key={j} points={`${x},${top + bh * 0.42} ${x + 34},${top + bh * 0.42} ${x + 20},${top + 4} ${x - 14},${top + 4}`} fill="#FFFFFF" opacity={0.2} />;
                  })}
                  <rect x={40} y={top} width={1780} height={bh * 0.12} fill="#FFFFFF" opacity={0.35} />
                  {/* a row of rollers that turn */}
                  {Array.from({ length: 12 }, (_, j) => {
                    const x = 110 + j * 150;
                    const y = top + bh * 0.72;
                    return (
                      <g key={j} transform={`translate(${x} ${y}) rotate(${-c * 360})`}>
                        <circle r={rr} fill="#FFD65C" stroke="#FFFFFF" strokeWidth={3} />
                        {[0, 60, 120].map((a) => (
                          <line key={a} x1={-rr * 0.8} y1={0} x2={rr * 0.8} y2={0} stroke="#E9A93A" strokeWidth={3} strokeLinecap="round" transform={`rotate(${a})`} />
                        ))}
                        <circle r={rr * 0.25} fill="#FFFFFF" />
                      </g>
                    );
                  })}
                </g>
                {/* the big end roller at the left */}
                <g transform={`translate(${50 + bh * 0.1} ${top + bh * 0.5}) rotate(${-c * 300})`}>
                  <circle r={bh * 0.5} fill="#FFD65C" stroke="#FFFFFF" strokeWidth={5} />
                  {[0, 60, 120].map((a) => (
                    <line key={a} x1={-bh * 0.38} y1={0} x2={bh * 0.38} y2={0} stroke="#E9A93A" strokeWidth={6} strokeLinecap="round" transform={`rotate(${a})`} />
                  ))}
                  <circle r={bh * 0.14} fill="#FFFFFF" />
                </g>
                {/* the soft bumper at the left end of the queue: squashes when the first letter hits it */}
                <g transform={`translate(${bx + bw / 2} ${top + 4}) scale(${1 + hit * 0.3} ${1 - hit * 0.12})`}>
                  <rect x={-bw * 0.2} y={-bhh * 0.15} width={bw * 0.4} height={bhh * 0.2} fill="#C9684F" />
                  <rect x={-bw / 2 + hit * 4} y={-bhh} width={bw - hit * 8} height={bhh} rx={bw * 0.5} fill="#FF7F6E" stroke="#FFFFFF" strokeWidth={5} />
                  <rect x={-bw * 0.28 + hit * 3} y={-bhh * 0.9} width={bw * 0.14} height={bhh * 0.55} rx={bw * 0.07} fill="#FFFFFF" opacity={0.6} />
                </g>
              </svg>
            );
          })
        : null}
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cell = cs[k];
        const dist = HATCH_X - cell.x;
        const v = Math.max(SPEED, dist / (at + 0.4));
        const s = at - dist / v;
        if (c < s) return null;
        const ts = c - at;
        let x = cell.x;
        let m: Motion | undefined;
        let rot = 0;
        if (ts < 0) {
          x = HATCH_X - v * (c - s);
          const emerge = clamp01((c - s) / 0.12);
          m = { h: 9 * Math.abs(Math.sin(c * 9 + k)), sx: 1, sy: 1, scale: 0.4 + 0.6 * emerge };
          rot = -5;
        } else if (ts < 0.7) {
          const w = 0.2 * Math.exp(-ts * 6.5) * Math.cos(ts * 16);
          m = { h: 0, sx: 1 - w, sy: 1 + w, scale: 1 };
          x = cell.x - 14 * Math.exp(-ts * 9) * Math.sin(ts * 10);
          rot = 5 * Math.exp(-ts * 6) * Math.cos(ts * 14);
        }
        return (
          <React.Fragment key={L.upper}>
            <Performer i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} x={x} y={cell.floor} h={cell.h} m={m} rot={rot} bob={5} hop={ts > 2} />
            <Sparkle x={cell.x} y={cell.floor - cell.h * 0.5} t={ts - 0.05} color="#FFE45E" size={cell.h * 0.7} />
          </React.Fragment>
        );
      })}
      {/* the machine at the right: letters come out of its hatch, in front of the letters in transit */}
      {show > 0.01
        ? rowsOf.map((r) => {
            const f = first(r);
            const bh = belt(f);
            const mh = Math.min(f.h * 1.05 + 20, 340);
            const mw = Math.min(140, Math.max(96, mh * 0.55));
            const mx0 = W - mw - 16;
            const my0 = f.floor + bh - mh - 4;
            const starts = calls.map((x, k) => ({ s: startOf(k), row: cs[k].row })).filter((x) => x.row === r);
            // a chug on every letter that comes out
            const chug = starts.reduce((a, p) => (c >= p.s && c < p.s + 0.35 ? Math.max(a, Math.sin(Math.PI * ((c - p.s) / 0.35))) : a), 0);
            const blink = c % 5 < 0.14;
            const lamp = Math.floor(c * 2) % 2 === 0;
            const rise = f.rows >= 3 ? 55 : 100;
            return (
              <React.Fragment key={`m${r}`}>
                <svg width={mw + 40} height={mh + 90} viewBox={`-20 -90 ${mw + 40} ${mh + 90}`} style={{ position: "absolute", left: mx0 - 20, top: my0 - 90, overflow: "visible", scale: `${1 + chug * 0.03} ${(show * (1 - chug * 0.04))}`, transformOrigin: "50% 100%" }}>
                  <rect x={4} y={10} width={mw} height={mh} rx={24} fill={rgba(ink, 0.18)} />
                  {/* chimney */}
                  <rect x={mw * 0.16} y={-40} width={mw * 0.2} height={60} rx={6} fill="#E9564A" stroke="#FFFFFF" strokeWidth={5} />
                  <rect x={mw * 0.12} y={-52} width={mw * 0.28} height={20} rx={8} fill="#FF7F6E" stroke="#FFFFFF" strokeWidth={5} />
                  {/* body */}
                  <rect x={0} y={0} width={mw} height={mh} rx={24} fill="#FFB86B" stroke="#FFFFFF" strokeWidth={6} />
                  <rect x={mw * 0.07} y={mh * 0.05} width={mw * 0.12} height={mh * 0.4} rx={mw * 0.06} fill="#FFFFFF" opacity={0.4} />
                  {/* the hatch on its left side */}
                  <rect x={-4} y={mh - bh - f.h * 0.62 - 10} width={mw * 0.24} height={f.h * 0.62 + 10} rx={10} fill="#4A3F6B" stroke="#FFFFFF" strokeWidth={5} />
                  {/* a friendly face */}
                  <g transform={`translate(${mw * 0.58} ${mh * 0.3})`}>
                    {[-1, 1].map((e) => (
                      <g key={e}>
                        <ellipse cx={e * mw * 0.2} cy={0} rx={mw * 0.11} ry={blink ? 2 : mw * 0.13} fill="#FFFFFF" stroke="#2B2350" strokeWidth={3} />
                        {!blink ? <circle cx={e * mw * 0.2 - mw * 0.03} cy={mw * 0.01} r={mw * 0.055} fill="#2B2350" /> : null}
                      </g>
                    ))}
                    <path d={`M${-mw * 0.16} ${mw * 0.22} Q0 ${mw * (0.36 + chug * 0.08)} ${mw * 0.16} ${mw * 0.22}`} fill="none" stroke="#2B2350" strokeWidth={5} strokeLinecap="round" />
                    <ellipse cx={-mw * 0.32} cy={mw * 0.2} rx={mw * 0.06} ry={mw * 0.04} fill="#FF8FB1" opacity={0.8} />
                    <ellipse cx={mw * 0.32} cy={mw * 0.2} rx={mw * 0.06} ry={mw * 0.04} fill="#FF8FB1" opacity={0.8} />
                  </g>
                  {/* the blinking lamp */}
                  <circle cx={mw * 0.82} cy={-4} r={mw * 0.07} fill={lamp ? "#FF6B6B" : "#7BE08F"} stroke="#FFFFFF" strokeWidth={4} />
                  <circle cx={mw * 0.82} cy={-4} r={mw * 0.16} fill={lamp ? "#FF6B6B" : "#7BE08F"} opacity={0.25} />
                  {/* a dial and a belt line near the foot */}
                  <circle cx={mw * 0.4} cy={mh * 0.66} r={mw * 0.1} fill="#FFF3C9" stroke="#FFFFFF" strokeWidth={4} />
                  <line x1={mw * 0.4} y1={mh * 0.66} x2={mw * 0.4 + Math.cos(c * 3) * mw * 0.07} y2={mh * 0.66 + Math.sin(c * 3) * mw * 0.07} stroke="#E9564A" strokeWidth={3} strokeLinecap="round" />
                </svg>
                {/* steam from the chimney on every letter */}
                {starts.map((p, j) => {
                  const u = (c - p.s) / 1.4;
                  if (u < 0 || u > 1) return null;
                  return Array.from({ length: 3 }, (_, d) => (
                    <div key={`${j}-${d}`} style={{ position: "absolute", left: mx0 + mw * 0.26 - (20 + u * 40) / 2 - u * 30 - d * 10, top: my0 - 56 - u * rise - d * 24, width: 22 + u * 40, height: 22 + u * 40, borderRadius: "50%", background: "#FFFFFF", opacity: (1 - u) * 0.85, boxShadow: `0 4px 0 ${rgba(ink, 0.08)}` }} />
                  ));
                })}
              </React.Fragment>
            );
          })
        : null}
    </>
  );
};
