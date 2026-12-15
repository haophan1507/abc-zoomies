// Recite, "lilyPads" style: a pond card with a row of green lily pads bobbing on it and a little frog watching from the
// bank. As a name is sung its letter leaps out of the water beside the pad in a high arc and lands on the pad exactly
// on the beat: the pad dips, rings of ripples spread, and the frog's eyes follow the jumper and puff its cheeks. Once
// all are on their pads they dance, then spring away. More than 9 letters: two or three rows of pads.
import React from "react";
import { clamp01, popIn, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const JUMP_T = 0.6; // beats in the air

export const ReciteLilyPads: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [300, 190, 130], pitch: [310, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const show = popIn(c + 0.5, 0.45) * out;
  const pondTop = cs[0].floor - cs[0].h - 100;
  const pondBottom = Math.min(1055, cs[cs.length - 1].floor + 70);
  const padY = (k: number) => cs[k].floor - 26;
  // the frog follows the latest jumper
  let latest = 0;
  calls.forEach((x, k) => {
    if (c >= x.at - JUMP_T) latest = k;
  });
  const lastAt = calls[latest].at;
  const frogX = 120;
  const frogY = pondTop + 6;
  const look = { x: cs[latest].x - frogX, y: padY(latest) - frogY };
  const lookLen = Math.hypot(look.x, look.y) || 1;
  const hop = c - lastAt > -0.1 && c - lastAt < 0.5 ? Math.sin(Math.PI * ((c - lastAt + 0.1) / 0.6)) : 0;
  const blink = (c + 1) % 5 < 0.15;
  return (
    <>
      {show > 0.01 ? (
        <div style={{ position: "absolute", left: 40, top: pondTop, width: 1840, height: pondBottom - pondTop, borderRadius: 70, background: "linear-gradient(180deg,#8FE0F2,#3FB6DA)", border: "8px solid #FFFFFF", boxShadow: `0 12px 0 ${rgba(ink, 0.15)}`, scale: show, opacity: clamp01(show * 1.5) * 0.96, overflow: "hidden" }}>
          {Array.from({ length: 9 }, (_, j) => (
            <div key={j} style={{ position: "absolute", left: 120 + j * 205 + Math.sin(c * 0.8 + j) * 14, top: 40 + (j % 3) * ((pondBottom - pondTop) / 3.3), width: 110, height: 16, borderRadius: "50%", border: "4px solid rgba(255,255,255,0.45)", borderBottomColor: "transparent" }} />
          ))}
        </div>
      ) : null}
      {show > 0.01
        ? calls.map(({ i, at }, k) => {
            const L = letters[i];
            const cell = cs[k];
            const py = padY(k);
            const rx = Math.min(cell.pitch * 0.46, 150);
            const ry = rx * 0.3;
            const ts = Math.max(0, c - at);
            const dip = c >= at ? 16 * Math.exp(-ts * 6) * Math.cos(ts * 12) : 0;
            const bob = Math.sin(c * 1.5 + k * 0.9) * 3;
            const tint = L.color;
            const ring = (d: number) => clamp01((ts - d) / 1.0);
            return (
              <React.Fragment key={`p${L.upper}`}>
                {c >= at
                  ? [0, 0.22].map((d) => (
                      <div key={d} style={{ position: "absolute", left: cell.x - rx * (1 + 1.1 * ring(d)), top: py - ry * (1 + 1.1 * ring(d)) + 8, width: rx * 2 * (1 + 1.1 * ring(d)), height: ry * 2 * (1 + 1.1 * ring(d)), borderRadius: "50%", border: "5px solid #FFFFFF", opacity: ring(d) > 0 && ring(d) < 1 ? 0.8 * (1 - ring(d)) : 0 }} />
                    ))
                  : null}
                <svg width={rx * 2 + 20} height={ry * 2 + 40} viewBox={`${-rx - 10} ${-ry - 14} ${rx * 2 + 20} ${ry * 2 + 40}`} style={{ position: "absolute", left: cell.x - rx - 10, top: py - ry - 14 + dip + bob, scale: show, overflow: "visible" }}>
                  <ellipse cx={0} cy={ry * 0.35 + 8} rx={rx} ry={ry} fill={rgba(ink, 0.14)} />
                  <ellipse cx={0} cy={0} rx={rx} ry={ry} fill="#6FD08C" stroke="#FFFFFF" strokeWidth={6} />
                  <ellipse cx={0} cy={ry * 0.18} rx={rx * 0.86} ry={ry * 0.7} fill="#59C47A" />
                  <path d={`M${rx * 0.2},${-ry * 0.1} L${rx * 1.02},${-ry * 0.5} L${rx * 1.02},${ry * 0.5} Z`} fill="#5CC0E4" />
                  {[-0.6, -0.3, 0, 0.3, 0.6].map((a, j) => (
                    <path key={j} d={`M0,0 L${-Math.cos(a * 2.4) * rx * 0.8},${Math.sin(a * 2.4) * ry * 0.8}`} stroke="#4DB06C" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
                  ))}
                  <ellipse cx={-rx * 0.28} cy={-ry * 0.32} rx={rx * 0.42} ry={ry * 0.22} fill="#FFFFFF" opacity={0.35} />
                  {/* a small lotus bud in the letter's colour on the rim */}
                  <g transform={`translate(${-rx * 0.72} ${-ry * 0.1})`}>
                    <ellipse cx={0} cy={-8} rx={9} ry={16} fill={lighten(tint, 0.3)} stroke="#FFFFFF" strokeWidth={3} />
                    <ellipse cx={-9} cy={-4} rx={7} ry={13} fill={mix(tint, "#FFFFFF", 0.1)} stroke="#FFFFFF" strokeWidth={3} transform="rotate(-25 -9 -4)" />
                    <ellipse cx={9} cy={-4} rx={7} ry={13} fill={mix(tint, "#FFFFFF", 0.1)} stroke="#FFFFFF" strokeWidth={3} transform="rotate(25 9 -4)" />
                  </g>
                </svg>
              </React.Fragment>
            );
          })
        : null}
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cell = cs[k];
        const py = padY(k) + dipOf(c, at);
        const p = (c - (at - JUMP_T)) / JUMP_T;
        if (p < 0) return null;
        const sx0 = cell.x - cell.pitch * 0.62;
        const sy0 = padY(k) + 46;
        const ts = c - at;
        let m: Motion | undefined;
        let x = cell.x;
        let y = py;
        if (p < 1) {
          const e = p;
          x = sx0 + (cell.x - sx0) * e;
          y = sy0 + (padY(k) - sy0) * e;
          m = { h: 4 * (cell.h * 0.75 + 60) * e * (1 - e), sx: 1 - 0.05 * Math.sin(Math.PI * e), sy: 1 + 0.08 * Math.sin(Math.PI * e), scale: Math.min(1, 0.35 + p * 4) };
        } else if (ts < 0.7) {
          const w = 0.16 * Math.exp(-ts * 7) * Math.abs(Math.cos(ts * 18));
          m = { h: 0, sx: 1 + w, sy: 1 - w, scale: 1 };
        }
        const splash = p >= 0 && p < 0.5 ? p / 0.5 : 2;
        return (
          <React.Fragment key={`l${L.upper}`}>
            {splash < 1
              ? Array.from({ length: 6 }, (_, d) => {
                  const a = ((d + 0.5) / 6) * Math.PI;
                  return <div key={d} style={{ position: "absolute", left: sx0 + Math.cos(a) * 60 * splash - 7, top: sy0 - Math.sin(a) * 90 * splash + 40 * splash * splash - 7, width: 14 * (1 - splash), height: 14 * (1 - splash), borderRadius: "50%", background: "#FFFFFF", opacity: 0.9 }} />;
                })
              : null}
            <Performer i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} x={x} y={y} h={cell.h} m={m} bob={5} shadow={false} />
          </React.Fragment>
        );
      })}
      {/* the frog on the bank, watching */}
      {show > 0.01 ? (
        <svg width={170} height={130} viewBox="-85 -90 170 130" style={{ position: "absolute", left: frogX - 85, top: frogY - 90 - hop * 14, overflow: "visible", scale: show }}>
          <ellipse cx={0} cy={26} rx={64} ry={20} fill={rgba(ink, 0.12)} />
          <ellipse cx={0} cy={0} rx={62 + hop * 4} ry={40 + hop * 3} fill="#5FCB6E" stroke="#FFFFFF" strokeWidth={6} />
          <ellipse cx={0} cy={14} rx={42} ry={22} fill="#A8EBA8" />
          {[-1, 1].map((s) => (
            <g key={s}>
              <circle cx={s * 34} cy={-34} r={24} fill="#5FCB6E" stroke="#FFFFFF" strokeWidth={6} />
              <circle cx={s * 34} cy={-34} r={16} fill="#FFFFFF" />
              {blink ? <path d={`M${s * 34 - 11} -34 L${s * 34 + 11} -34`} stroke="#2B2350" strokeWidth={4} strokeLinecap="round" /> : <circle cx={s * 34 + (look.x / lookLen) * 6} cy={-34 + (look.y / lookLen) * 6} r={8} fill="#2B2350" />}
            </g>
          ))}
          <path d={`M-26 12 Q0 ${30 + hop * 10} 26 12`} fill="none" stroke="#2B7F3E" strokeWidth={5} strokeLinecap="round" />
          <circle cx={-44} cy={8} r={9} fill="#FF8FB1" opacity={0.7} />
          <circle cx={44} cy={8} r={9} fill="#FF8FB1" opacity={0.7} />
        </svg>
      ) : null}
    </>
  );
};

/** how far a pad has dipped under a landed letter (the letter dips with it) */
const dipOf = (c: number, at: number) => {
  const ts = c - at;
  return ts < 0 ? 0 : 16 * Math.exp(-ts * 6) * Math.cos(ts * 12);
};
