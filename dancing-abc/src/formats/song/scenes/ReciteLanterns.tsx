// Recite, "lanterns" style: strings of paper lanterns hang in a row, dim and sleepy in muted colours and swaying. As a
// name is sung its lantern flares up in its letter's colour with a soft glow (a little swing like a bell) and the
// letter pops up inside, lit from within; tiny sparks drift up from every lit lantern. Once all are lit the letters
// dance inside their lanterns, then spring away and the lanterns dim and sink. More than 9 letters: two or three strings.
import React from "react";
import { random } from "remotion";
import { popIn, smooth, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const FLOORS = { 1: [650], 2: [470, 880], 3: [330, 620, 910] };
const HCAP: [number, number, number] = [330, 215, 150];

export const ReciteLanterns: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { floors: FLOORS, caps: HCAP, pitch: [330, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const show = popIn(c + 0.5, 0.45) * out;
  const rows = Array.from(new Set(cs.map((x) => x.row)));
  const dim = smooth((c - exitAt) / 1.0);
  const bodyOf = (cell: (typeof cs)[number]) => ({ bw: Math.min(cell.pitch * 0.82, 270), bh: Math.min(cell.pitch * 0.82, 270) * 1.12 });
  const ropeY = (cell: (typeof cs)[number]) => cell.floor - bodyOf(cell).bh * 1.1 - 46;
  const sag = (x: number) => 26 * 4 * (x / 1920) * (1 - x / 1920);
  return (
    <>
      {show > 0.01
        ? rows.map((r) => {
            const f = cs.find((x) => x.row === r) as (typeof cs)[number];
            const ry = ropeY(f) - 6;
            return (
              <svg key={r} width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: show, translate: `0 ${(1 - show) * -60}px` }}>
                <path d={`M-10,${ry} Q960,${ry + 52} 1930,${ry}`} fill="none" stroke="#FFFFFF" strokeWidth={12} strokeLinecap="round" />
                <path d={`M-10,${ry} Q960,${ry + 52} 1930,${ry}`} fill="none" stroke="#C77D5B" strokeWidth={5} strokeLinecap="round" />
              </svg>
            );
          })
        : null}
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cell = cs[k];
        const { bw, bh } = bodyOf(cell);
        const t = c - at;
        const lit = t < 0 ? 0 : smooth(t / 0.3) * (1 - dim * 0.8);
        const swing = Math.sin(c * 1.3 + k) * 2.5 + (t >= 0 ? 12 * Math.exp(-t * 2.2) * Math.cos(t * 6.5) : 0);
        const topY = ropeY(cell) + sag(cell.x);
        const stringL = 46;
        // body centre; the whole lantern swings about the point where its string meets the rope
        const rad = (swing * Math.PI) / 180;
        const hangL = stringL + bh * 0.55 + bh * 0.1;
        const cx = cell.x + Math.sin(rad) * hangL;
        const cy = topY + Math.cos(rad) * hangL;
        const grow = Math.min(1, popIn(c + 0.5 - k * 0.04, 0.45)) * out;
        if (grow < 0.01) return null;
        const dull = mix(L.color, "#8A88B0", 0.55);
        const paper = lit > 0 ? mix(dull, lighten(L.color, 0.15), lit) : dull;
        const inner = lighten(L.color, 0.7);
        const m: Motion | undefined = t < 0.5 ? { h: 0, sx: 1, sy: 1, scale: t < 0.08 ? 0 : popIn(t - 0.08, 0.45) } : undefined;
        const lh = bh * 0.74;
        return (
          <React.Fragment key={L.upper}>
            {/* soft glow around a lit lantern */}
            {lit > 0 ? <div style={{ position: "absolute", left: cx - bw * 1.15, top: cy - bw * 1.2, width: bw * 2.3, height: bw * 2.4, borderRadius: "50%", background: `radial-gradient(closest-side, ${rgba(lighten(L.color, 0.5), 0.6 * lit)}, ${rgba(lighten(L.color, 0.5), 0)})`, scale: 1 + 0.04 * Math.sin(c * 3 + k) }} /> : null}
            <svg width={bw * 1.4} height={bh * 1.9} viewBox={`${-bw * 0.7} ${-bh * 0.7} ${bw * 1.4} ${bh * 1.9}`} style={{ position: "absolute", left: cell.x - bw * 0.7, top: topY + hangL - bh * 0.7, transformOrigin: `${bw * 0.7}px ${bh * 0.7 - hangL}px`, rotate: `${swing}deg`, overflow: "visible", scale: grow }}>
              <line x1={0} y1={-hangL} x2={0} y2={-bh * 0.6} stroke="#FFFFFF" strokeWidth={5} />
              <rect x={-bw * 0.16} y={-bh * 0.64} width={bw * 0.32} height={bh * 0.1} rx={6} fill="#E8B04D" stroke="#FFFFFF" strokeWidth={4} />
              <ellipse cx={0} cy={0} rx={bw / 2} ry={bh * 0.52} fill={paper} stroke="#FFFFFF" strokeWidth={6} />
              {lit > 0 ? <ellipse cx={0} cy={0} rx={bw / 2 - 6} ry={bh * 0.52 - 6} fill={inner} opacity={0.85 * lit} /> : null}
              {[-0.55, -0.2, 0.2, 0.55].map((e, j) => (
                <path key={j} d={`M0,${-bh * 0.52} Q${e * bw * 1.1},0 0,${bh * 0.52}`} fill="none" stroke={rgba(mix(L.color, "#000000", 0.25), 0.28)} strokeWidth={4} />
              ))}
              <ellipse cx={-bw * 0.2} cy={-bh * 0.2} rx={bw * 0.07} ry={bh * 0.14} fill="#FFFFFF" opacity={0.5} />
              <rect x={-bw * 0.16} y={bh * 0.5} width={bw * 0.32} height={bh * 0.1} rx={6} fill="#E8B04D" stroke="#FFFFFF" strokeWidth={4} />
              {/* tassel */}
              <line x1={0} y1={bh * 0.6} x2={0} y2={bh * 0.82} stroke="#E8B04D" strokeWidth={6} strokeLinecap="round" />
              <circle cx={0} cy={bh * 0.86} r={bw * 0.06} fill={lighten(L.color, 0.2)} stroke="#FFFFFF" strokeWidth={3} />
            </svg>
            {t >= 0.08 ? <Performer i={i} k={k} at={at + 0.08} c={c} exitAt={exitAt} dance={dance} x={cx} y={cy + lh * 0.5} h={lh} m={m} rot={swing} bob={3} shadow={false} /> : null}
            {/* ribs over the letter, so it glows from inside the paper */}
            <svg width={bw * 1.4} height={bh * 1.9} viewBox={`${-bw * 0.7} ${-bh * 0.7} ${bw * 1.4} ${bh * 1.9}`} style={{ position: "absolute", left: cell.x - bw * 0.7, top: topY + hangL - bh * 0.7, transformOrigin: `${bw * 0.7}px ${bh * 0.7 - hangL}px`, rotate: `${swing}deg`, overflow: "visible", scale: grow, pointerEvents: "none" }}>
              <ellipse cx={0} cy={0} rx={bw / 2} ry={bh * 0.52} fill="none" stroke="#FFFFFF" strokeWidth={6} />
              {/* sparks drifting up */}
              {lit > 0.5
                ? [0, 1, 2, 3].map((d) => {
                    const ph = (c * 0.35 + d / 4 + random(`sp${k}${d}`)) % 1;
                    return <circle key={d} cx={(random(`sx${k}${d}`) - 0.5) * bw * 0.9 + Math.sin(ph * 8 + d) * 12} cy={-bh * 0.5 - ph * bh * 0.7} r={5 * (1 - ph)} fill="#FFF3A8" opacity={(1 - ph) * lit} />;
                  })
                : null}
            </svg>
          </React.Fragment>
        );
      })}
    </>
  );
};
