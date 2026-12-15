// Recite, "boats" style: a sea of rolling waves with a row of paper boats, each in its letter's colour with a little
// flag, rocking on the swell. As a name is sung its letter leaps out of the sea beside the boat in a high arc, doing a
// somersault, and lands in the boat exactly on the beat: the boat dips and rocks, a splash flies up. Now and then a
// small fish jumps between the boats. Once all are aboard they dance, then spring away and the boats sail off.
// More than 9 letters: two or three rows of smaller boats, each row on its own waves.
import React from "react";
import { clamp01, popIn, smooth, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const JUMP_T = 0.62;
const WAVE_L = 190;

export const ReciteBoats: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [290, 180, 125], pitch: [320, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const show = popIn(c + 0.5, 0.45) * out;
  const sail = smooth((c - (len - 1.0)) / 0.9) * 900; // the boats sail off at the end
  const rows = Array.from(new Set(cs.map((x) => x.row)));
  const amp = (cell: (typeof cs)[number]) => (cell.rows === 1 ? 16 : 10);
  const waveAt = (cell: (typeof cs)[number], x: number, phase: number) => cell.floor + amp(cell) * Math.sin(x / WAVE_L * Math.PI * 2 + c * 1.6 + phase);
  const bw = (cell: (typeof cs)[number]) => Math.min(cell.pitch * 0.94, 290);
  const wavePath = (cell: (typeof cs)[number], phase: number, dy: number, bottom: number) => {
    let d = `M0,${bottom}`;
    for (let x = 0; x <= 1920; x += 40) d += ` L${x},${waveAt(cell, x, phase) + dy}`;
    return d + ` L1920,${bottom} Z`;
  };
  // a fish jumps in the top row every 7 beats, between two boats
  const fp = (c % 7) / 7;
  const fish = fp < 0.14 ? fp / 0.14 : -1;
  const fc = cs[0];
  const fx0 = 260 + ((Math.floor(c / 7) * 0.618) % 1) * 1300;
  return (
    <>
      {show > 0.01
        ? rows.map((r) => {
            const f = cs.find((x) => x.row === r) as (typeof cs)[number];
            return (
              <svg key={`b${r}`} width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: show, zIndex: r * 10 }}>
                <path d={wavePath(f, 1.6, -22, f.floor + 120)} fill="#8FDCF2" stroke="#FFFFFF" strokeWidth={5} opacity={0.95} />
              </svg>
            );
          })
        : null}
      {fish >= 0 && show > 0.01 ? (
        <svg width={80} height={50} viewBox="-40 -25 80 50" style={{ position: "absolute", left: fx0 + fish * 190 - 40, top: waveAt(fc, fx0, 0) - 10 - 150 * 4 * fish * (1 - fish) - 25, rotate: `${(fish - 0.5) * 140}deg`, overflow: "visible" }}>
          <path d="M-34,0 L-52,-14 L-52,14 Z" fill="#FF9F43" stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
          <ellipse cx={0} cy={0} rx={32} ry={18} fill="#FFB562" stroke="#FFFFFF" strokeWidth={4} />
          <circle cx={16} cy={-4} r={4.5} fill="#2B2350" />
          <circle cx={17.5} cy={-5.5} r={1.6} fill="#FFFFFF" />
          <path d="M-4,-16 Q6,-26 14,-14" fill="#FF9F43" stroke="#FFFFFF" strokeWidth={3} />
        </svg>
      ) : null}
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cell = cs[k];
        const w = bw(cell);
        const hh = w * 0.24;
        const ts = Math.max(0, c - at);
        const drift = Math.sin(c * 0.7 + k * 1.3) * 10 + sail;
        const bx = cell.x + drift;
        const slope = (waveAt(cell, bx + 20, 0) - waveAt(cell, bx - 20, 0)) / 40;
        const dip = c >= at ? 14 * Math.exp(-ts * 5) * Math.cos(ts * 11) : 0;
        const rock = Math.atan(slope) * 14 + (c >= at ? 7 * Math.exp(-ts * 4) * Math.cos(ts * 9) : 0);
        const by = waveAt(cell, bx, 0) - hh * 0.75 + dip;
        const grow = Math.min(1, popIn(c + 0.5 - k * 0.04, 0.45)) * out;
        const p = (c - (at - JUMP_T)) / JUMP_T;
        // the letter: out of the sea on the right of the boat, a somersault, into the boat
        const sx0 = cell.x + cell.pitch * 0.7;
        const sy0 = waveAt(cell, sx0, 0) + 30;
        const deckY = by + hh * 0.35;
        let x = bx;
        let y = deckY;
        let m: Motion | undefined;
        let rot = 0;
        if (p >= 0 && p < 1) {
          x = sx0 + (bx - sx0) * p;
          y = sy0 + (deckY - sy0) * p;
          m = { h: 4 * (cell.h * 0.8 + 70) * p * (1 - p), sx: 1, sy: 1, scale: Math.min(1, 0.4 + p * 4) };
          rot = -360 * smooth((p - 0.15) / 0.75);
        } else if (p >= 1 && ts < 0.7) {
          const sq = 0.15 * Math.exp(-ts * 7) * Math.abs(Math.cos(ts * 17));
          m = { h: 0, sx: 1 + sq, sy: 1 - sq, scale: 1 };
        }
        const splash = p >= 0 ? clamp01(p / 0.5) : 2;
        const land = c >= at ? clamp01(ts / 0.6) : 2;
        const sx2 = sx0 + 0;
        return (
          <div key={L.upper} style={{ position: "absolute", inset: 0, zIndex: cell.row * 10 + 1 }}>
            {/* the boat: back half, then the letter, then the front of the hull */}
            {grow > 0.01 ? (
              <svg width={w + 80} height={w * 0.9} viewBox={`${-w / 2 - 40} ${-w * 0.8} ${w + 80} ${w * 0.9}`} style={{ position: "absolute", left: bx - w / 2 - 40, top: by - w * 0.8, rotate: `${rock}deg`, transformOrigin: `50% ${w * 0.8}px`, scale: grow, overflow: "visible" }}>
                <path d={`M${-w * 0.5},${-hh} L${w * 0.5},${-hh} L${w * 0.36},${hh * 0.7} L${-w * 0.36},${hh * 0.7} Z`} fill={mix(L.color, "#000000", 0.15)} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
                <line x1={w * 0.3} y1={-hh} x2={w * 0.3} y2={-hh - w * 0.4} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
                <path d={`M${w * 0.3},${-hh - w * 0.4} L${w * 0.3 + w * 0.2},${-hh - w * 0.32} L${w * 0.3},${-hh - w * 0.24} Z`} fill="#FFE45E" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
              </svg>
            ) : null}
            {p >= 0 ? <Performer i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} x={x} y={y} h={cell.h} m={m} rot={rot} bob={4} shadow={false} /> : null}
            {grow > 0.01 ? (
              <svg width={w + 80} height={w * 0.9} viewBox={`${-w / 2 - 40} ${-w * 0.8} ${w + 80} ${w * 0.9}`} style={{ position: "absolute", left: bx - w / 2 - 40, top: by - w * 0.8, rotate: `${rock}deg`, transformOrigin: `50% ${w * 0.8}px`, scale: grow, overflow: "visible" }}>
                <path d={`M${-w * 0.5},${-hh * 0.35} L${w * 0.5},${-hh * 0.35} L${w * 0.36},${hh * 0.7} L${-w * 0.36},${hh * 0.7} Z`} fill={L.color} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
                <path d={`M${-w * 0.5},${-hh * 0.35} L${-w * 0.2},${-hh * 0.35} L${-w * 0.06},${hh * 0.7} L${-w * 0.36},${hh * 0.7} Z`} fill={lighten(L.color, 0.45)} opacity={0.85} />
                <path d={`M${-w * 0.4},${-hh * 0.2} L${w * 0.44},${-hh * 0.2}`} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.7} />
              </svg>
            ) : null}
            {splash < 1
              ? Array.from({ length: 6 }, (_, d) => {
                  const a = ((d + 0.5) / 6) * Math.PI;
                  return <div key={d} style={{ position: "absolute", left: sx2 + Math.cos(a) * 60 * splash - 7, top: sy0 - Math.sin(a) * 100 * splash + 50 * splash * splash - 7, width: 15 * (1 - splash), height: 15 * (1 - splash), borderRadius: "50%", background: "#FFFFFF" }} />;
                })
              : null}
            {land < 1
              ? Array.from({ length: 5 }, (_, d) => {
                  const a = ((d + 0.5) / 5) * Math.PI;
                  return <div key={`l${d}`} style={{ position: "absolute", left: bx + Math.cos(a) * w * 0.55 * land - 6, top: waveAt(cell, bx, 0) - Math.sin(a) * 70 * land + 30 * land * land - 6, width: 12 * (1 - land), height: 12 * (1 - land), borderRadius: "50%", background: "#FFFFFF" }} />;
                })
              : null}
          </div>
        );
      })}
      {show > 0.01
        ? rows.map((r) => {
            const f = cs.find((x) => x.row === r) as (typeof cs)[number];
            return (
              <svg key={`f${r}`} width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: show, zIndex: r * 10 + 2 }}>
                <path d={wavePath(f, 0, 6, f.floor + 120)} fill="#4FC1E4" stroke="#FFFFFF" strokeWidth={5} />
              </svg>
            );
          })
        : null}
    </>
  );
};
