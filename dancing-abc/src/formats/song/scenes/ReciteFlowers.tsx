// Recite, "flowers" style: a garden row of closed buds on green stems, nodding in the breeze. As a name is sung its
// bud shivers, then the petals fan open with a little overshoot and the letter pops up in the golden heart of the
// flower. A bee buzzes from bloom to bloom, always to the newest one. Once all are open the letters dance, then spring
// away and the flowers fold up and sink. More than 9 letters: two or three rows of smaller flowers.
import React from "react";
import { backOut, clamp01, popIn, smooth, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const PETALS = 8;
const OPEN_T = 0.6;
const RCAP: Record<number, number> = { 1: 190, 2: 125, 3: 95 };

export const ReciteFlowers: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [330, 200, 140], pitch: [330, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const geo = (k: number) => {
    const cell = cs[k];
    const R = Math.min(cell.pitch * 0.6, RCAP[Math.min(3, cell.rows)]);
    const sway = Math.sin(c * 1.3 + k * 0.8) * R * 0.05;
    return { R, x: cell.x + sway, hy: cell.floor - R * 1.45, floor: cell.floor };
  };
  // the bee goes to the flower that opened last (before any: hovers above the first)
  let target = 0;
  calls.forEach((x, k) => {
    if (c >= x.at) target = k;
  });
  const prevT = Math.max(0, target - 1);
  const at0 = calls[target].at;
  const e = smooth((c - at0) / 0.7);
  const gA = geo(prevT);
  const gB = geo(target);
  const hover = (g: { R: number; x: number; hy: number }) => ({ x: g.x + Math.cos(c * 3.1) * g.R * 0.9, y: g.hy - g.R * 1.15 + Math.sin(c * 4.3) * g.R * 0.22 });
  const pa = hover(gA);
  const pb = hover(gB);
  const bee = { x: pa.x + (pb.x - pa.x) * e, y: pa.y + (pb.y - pa.y) * e - Math.sin(Math.PI * e) * 60 };
  const beeFacing = pb.x - pa.x >= 0 ? 1 : -1;
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const { R, x, hy, floor } = geo(k);
        const t = c - at;
        const grow = Math.min(1, popIn(c + 0.5 - k * 0.04, 0.5)) * out;
        if (grow < 0.01) return null;
        const o = t < 0 ? 0 : Math.max(0, backOut(t / OPEN_T)); // 0 closed .. 1 open (a little over)
        const shiver = t > -0.6 && t < 0 ? Math.sin(t * 40) * 4 * (1 + t / 0.6) : 0;
        const petal = lighten(L.color, 0.3);
        const lh = R * 1.3;
        const rise = t < 0 ? 1 : 1 - Math.min(1, popIn(t - 0.1, 0.5));
        const m: Motion = { h: -rise * R * 0.5, sx: 1, sy: 1, scale: t < 0.1 ? 0 : Math.min(1, popIn(t - 0.1, 0.45)) };
        const lean = Math.sin(c * 1.3 + k * 0.8) * 3;
        return (
          <React.Fragment key={L.upper}>
            <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
              <g transform={`translate(0 ${(1 - grow) * 90}) scale(1)`} opacity={clamp01(grow * 1.5)}>
                {/* stem and leaves */}
                <path d={`M${cs[k].x},${floor + 6} Q${cs[k].x + (x - cs[k].x) * 0.4},${(floor + hy) / 2} ${x},${hy}`} fill="none" stroke="#FFFFFF" strokeWidth={R * 0.17} strokeLinecap="round" />
                <path d={`M${cs[k].x},${floor + 6} Q${cs[k].x + (x - cs[k].x) * 0.4},${(floor + hy) / 2} ${x},${hy}`} fill="none" stroke="#4CC26B" strokeWidth={R * 0.1} strokeLinecap="round" />
                {[-1, 1].map((s) => (
                  <g key={s} transform={`translate(${cs[k].x + (x - cs[k].x) * 0.3} ${floor - (floor - hy) * 0.3}) scale(${s} 1) rotate(${-10 + Math.sin(c * 1.6 + k + s) * 3})`}>
                    <path d={`M0 0 Q${R * 0.3} ${-R * 0.34} ${R * 0.62} ${-R * 0.12} Q${R * 0.3} ${R * 0.14} 0 0 Z`} fill="#5FD27B" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
                    <path d={`M${R * 0.06} ${-R * 0.02} Q${R * 0.3} ${-R * 0.1} ${R * 0.5} ${-R * 0.1}`} fill="none" stroke="#3FAE5E" strokeWidth={3} strokeLinecap="round" />
                  </g>
                ))}
                {/* the head: petals fan out from a closed bud */}
                <g transform={`translate(${x + shiver} ${hy}) rotate(${lean})`}>
                  <ellipse cx={0} cy={R * 0.12} rx={R * 0.85 * (0.4 + 0.6 * clamp01(o))} ry={R * 0.85 * (0.4 + 0.6 * clamp01(o))} fill={rgba(ink, 0.08)} />
                  {Array.from({ length: PETALS }, (_, j) => {
                    const closed = (j - (PETALS - 1) / 2) * 6;
                    const opened = (j / PETALS) * 360;
                    const a = closed + (opened - closed) * o;
                    const sx = 0.62 + 0.38 * o;
                    const sl = 0.62 + 0.38 * o;
                    return (
                      <g key={j} transform={`rotate(${a}) scale(${sx} ${sl})`}>
                        <ellipse cx={0} cy={-R * 0.62} rx={R * 0.27} ry={R * 0.42} fill={j % 2 ? petal : lighten(L.color, 0.15)} stroke="#FFFFFF" strokeWidth={5} />
                        <ellipse cx={-R * 0.06} cy={-R * 0.78} rx={R * 0.06} ry={R * 0.17} fill="#FFFFFF" opacity={0.55} />
                      </g>
                    );
                  })}
                  <circle cx={0} cy={0} r={R * 0.58 * clamp01(o * 1.3)} fill="#FFE590" stroke="#FFFFFF" strokeWidth={5} />
                  <circle cx={-R * 0.18} cy={-R * 0.2} r={R * 0.12 * clamp01(o)} fill="#FFFFFF" opacity={0.6} />
                  {/* the green cup under a closed bud */}
                  <path d={`M${-R * 0.22} ${R * 0.12} Q0 ${R * 0.5} ${R * 0.22} ${R * 0.12} Q0 ${R * 0.02} ${-R * 0.22} ${R * 0.12} Z`} fill="#4CC26B" stroke="#FFFFFF" strokeWidth={4} opacity={1 - clamp01(o * 0.7)} />
                </g>
              </g>
            </svg>
            {t >= 0.1 ? <Performer i={i} k={k} at={at + 0.1} c={c} exitAt={exitAt} dance={dance} x={x} y={hy + R * 0.62} h={lh} m={m} rot={lean} bob={4} /> : null}
          </React.Fragment>
        );
      })}
      <Bee x={bee.x} y={bee.y} dir={beeFacing} c={c} s={out} />
    </>
  );
};

const Bee: React.FC<{ x: number; y: number; dir: number; c: number; s: number }> = ({ x, y, dir, c, s }) => {
  const flap = Math.sin(c * 60) * 0.5 + 0.5;
  return (
    <svg width={90} height={70} viewBox="0 0 90 70" style={{ position: "absolute", left: x - 45, top: y - 35, scale: `${dir * s} ${s}`, overflow: "visible", rotate: `${Math.sin(c * 4) * 6}deg` }}>
      <ellipse cx={32} cy={20} rx={16} ry={10 + flap * 6} fill="#FFFFFF" opacity={0.85} stroke="#BFE6FF" strokeWidth={2} transform="rotate(-25 32 28)" />
      <ellipse cx={48} cy={20} rx={14} ry={9 + flap * 6} fill="#FFFFFF" opacity={0.85} stroke="#BFE6FF" strokeWidth={2} transform="rotate(10 48 28)" />
      <ellipse cx={42} cy={40} rx={28} ry={19} fill="#FFD84D" stroke="#FFFFFF" strokeWidth={4} />
      <path d="M34 23 Q31 40 35 58 M48 22 Q45 40 49 59" stroke="#4A3A2A" strokeWidth={7} fill="none" strokeLinecap="round" />
      <path d="M14 40 L4 44 L14 46 Z" fill="#4A3A2A" />
      <circle cx={58} cy={36} r={5} fill="#2B2350" />
      <circle cx={59.5} cy={34} r={1.8} fill="#FFFFFF" />
      <ellipse cx={55} cy={46} rx={4} ry={3} fill="#FF8FB1" opacity={0.8} />
      <path d="M60 22 Q64 12 70 12 M56 22 Q56 12 52 10" stroke="#4A3A2A" strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </svg>
  );
};
