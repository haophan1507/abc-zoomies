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
  const belt = (cell: (typeof cs)[number]) => (cell.rows === 1 ? 54 : cell.rows === 2 ? 44 : 34);
  const shift = (c * 150) % 72;
  return (
    <>
      {show > 0.01
        ? rowsOf.map((r) => {
            const f = first(r);
            const bh = belt(f);
            return (
              <div key={r} style={{ position: "absolute", left: 50, top: f.floor - 6, width: W - 100, height: bh, scale: show, transformOrigin: "50% 0%" }}>
                <div style={{ position: "absolute", inset: 0, borderRadius: bh / 2, background: `repeating-linear-gradient(90deg, #6D74A6 0 36px, #5B628F 36px 72px)`, backgroundPositionX: `${-shift}px`, border: "5px solid #FFFFFF", boxShadow: `0 8px 0 ${rgba(ink, 0.2)}` }} />
                <div style={{ position: "absolute", left: 24, right: 24, top: 6, height: 7, borderRadius: 4, background: "#FFFFFF", opacity: 0.4 }} />
                {[40, W - 140].map((x, j) => (
                  <div key={j} style={{ position: "absolute", left: x - 50 + 20, top: bh * 0.12, width: bh * 0.76, height: bh * 0.76, borderRadius: "50%", background: "#FFD65C", border: "4px solid #FFFFFF", rotate: `${-c * 90}deg` }}>
                    <div style={{ position: "absolute", left: "44%", top: "12%", width: "12%", height: "76%", background: "#FFFFFF", opacity: 0.7, borderRadius: 3 }} />
                  </div>
                ))}
                {/* the stopper post at the left end of the queue */}
                <div style={{ position: "absolute", left: f.x - f.pitch * 0.56 - 12, top: -f.h * 0.38, width: 24, height: f.h * 0.38 + 8, borderRadius: "10px 10px 4px 4px", background: "linear-gradient(90deg,#FF7A6B,#E9564A)", border: "4px solid #FFFFFF" }} />
              </div>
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
            const mh = f.h * 0.95;
            const mx = HATCH_X + 12;
            const puffs = calls.map((x, k) => ({ at: x.at, row: cs[k].row })).filter((x) => x.row === r);
            return (
              <React.Fragment key={`m${r}`}>
                <div style={{ position: "absolute", left: mx - 52, top: f.floor - mh + 6, width: 110, height: mh + belt(f) - 2, borderRadius: "22px 0 0 14px", background: "linear-gradient(90deg,#FFB347,#FF9A3C)", border: "6px solid #FFFFFF", boxShadow: `0 8px 0 ${rgba(ink, 0.18)}`, scale: show, transformOrigin: "100% 100%" }}>
                  <div style={{ position: "absolute", left: 10, top: "14%", width: 34, height: 34, borderRadius: "50%", background: "#FFF3C9", border: "4px solid #FFFFFF" }} />
                  <div style={{ position: "absolute", left: 6, bottom: belt(f) + 4, width: 44, height: mh * 0.42, borderRadius: "12px 12px 0 0", background: "#3A3560", opacity: 0.8 }} />
                </div>
                {puffs.map((p, j) => {
                  const u = (c - (p.at - 1.0)) / 1.3;
                  if (u < 0 || u > 1) return null;
                  return Array.from({ length: 3 }, (_, d) => (
                    <div key={`${j}-${d}`} style={{ position: "absolute", left: mx - 20 - u * 60 - d * 10, top: f.floor - mh - u * 90 - d * 26, width: 28 + u * 40, height: 28 + u * 40, borderRadius: "50%", background: "#FFFFFF", opacity: (1 - u) * 0.85 }} />
                  ));
                })}
              </React.Fragment>
            );
          })
        : null}
    </>
  );
};
