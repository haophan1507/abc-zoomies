// Recite, "drums" style: a row of drums, each in its letter's colour with white lacing and a cream skin. As a name is
// sung its letter drops onto the skin exactly on the beat (the skin dips with a boom ring and a music note floats up)
// and bounces on it, three bounces dying away, each landing dipping the skin again. Once all have bounced they dance
// on their drums, then spring away. More than 9 letters: two or three rows of smaller drums with smaller bounces.
import React from "react";
import { clamp01, popIn, smooth, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const FALL_T = 0.35;
/** after landing: [start beat, length in beats, height as a share of the letter] of each bounce */
const BOUNCES: [number, number, number][] = [[0, 0.9, 0.7], [0.9, 0.55, 0.3], [1.45, 0.38, 0.1]];
const LANDS = [0, 0.9, 1.45, 1.83];

const Note: React.FC<{ x: number; y: number; color: string; s: number; flag?: boolean }> = ({ x, y, color, s, flag }) => (
  <svg width={60} height={80} viewBox="-30 -50 60 80" style={{ position: "absolute", left: x - 30, top: y - 50, scale: s, overflow: "visible" }}>
    <path d="M10 14 L10 -36 Q26 -30 22 -12" fill="none" stroke="#FFFFFF" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
    <ellipse cx={0} cy={16} rx={14} ry={10} fill="#FFFFFF" transform="rotate(-20 0 16)" />
    <path d="M10 14 L10 -36 Q26 -30 22 -12" fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    <ellipse cx={0} cy={16} rx={10} ry={7} fill={color} transform="rotate(-20 0 16)" />
    {flag ? <path d="M10 -22 Q26 -16 22 2" fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" /> : null}
  </svg>
);

export const ReciteDrums: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [290, 190, 130], pitch: [330, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cell = cs[k];
        const dw = Math.min(cell.pitch * 0.84, 290);
        const dh = dw * 0.66;
        const ry = dw * 0.13;
        const headY = cell.floor - dh;
        const scale = Math.min(1, popIn(c + 0.5 - k * 0.04, 0.45)) * out;
        if (scale < 0.01) return null;
        const t = c - at;
        const rowF = cell.rows === 1 ? 1 : cell.rows === 2 ? 0.45 : 0.3;
        const lh = cell.h;
        // the skin dips at each landing
        let dip = 0;
        for (const l of LANDS) if (t >= l) dip += (l === 0 ? 1 : 0.55) * Math.exp(-(t - l) * 9) * Math.cos((t - l) * 20);
        dip = Math.max(-0.2, dip);
        let m: Motion | undefined;
        if (t < 0) {
          const u = clamp01((t + FALL_T) / FALL_T);
          m = { h: lh * 0.9 * (1 - u * u), sx: 1, sy: 1, scale: t < -FALL_T ? 0 : 1 };
        } else if (t < 1.9) {
          let hgt = 0;
          for (const [s0, l0, hs] of BOUNCES) if (t >= s0 && t < s0 + l0) hgt = lh * hs * rowF * 4 * ((t - s0) / l0) * (1 - (t - s0) / l0);
          const sq = LANDS.reduce((a, l) => a + (t >= l ? 0.12 * Math.exp(-(t - l) * 14) : 0), 0);
          m = { h: hgt, sx: 1 + sq, sy: 1 - sq, scale: 1 };
        }
        const boom = t >= 0 ? clamp01(t / 0.6) : 1;
        const note = (d: number) => clamp01((t - d) / 1.3);
        return (
          <React.Fragment key={L.upper}>
            <div style={{ position: "absolute", left: cell.x - dw * 0.52, top: cell.floor - 14, width: dw * 1.04, height: 26, borderRadius: "50%", background: "rgba(43,35,80,0.15)", scale }} />
            {/* the body of the drum and its lacing */}
            <svg width={dw + 20} height={dh + ry * 2 + 20} viewBox={`${-dw / 2 - 10} ${-ry - 10} ${dw + 20} ${dh + ry * 2 + 20}`} style={{ position: "absolute", left: cell.x - dw / 2 - 10, top: headY - ry - 10, overflow: "visible", scale, transformOrigin: "50% 100%" }}>
              <path d={`M${-dw / 2},0 L${-dw / 2},${dh} A${dw / 2},${ry} 0 0 0 ${dw / 2},${dh} L${dw / 2},0 Z`} fill={L.color} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
              <path d={`M${-dw / 2 + 4},4 L${-dw / 2 + 4},${dh} A${dw / 2 - 4},${ry - 2} 0 0 0 ${-dw / 2 + dw * 0.22},${dh + ry * 0.85} L${-dw / 2 + dw * 0.22},4 Z`} fill="#FFFFFF" opacity={0.22} />
              <path d={`M${-dw / 2},${dh * 0.02} L${dw / 2},${dh * 0.02}`} stroke="#FFFFFF" strokeWidth={0} />
              {Array.from({ length: 5 }, (_, j) => {
                const x0 = -dw / 2 + (j / 5) * dw + dw * 0.07;
                const x1 = -dw / 2 + ((j + 1) / 5) * dw + dw * 0.07 - dw * 0.1;
                return <path key={j} d={`M${x0},${dh * 0.08} L${(x0 + x1) / 2},${dh * 0.9} L${x1 + dw * 0.1},${dh * 0.08}`} fill="none" stroke={rgba("#FFFFFF", 0.8)} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />;
              })}
              <path d={`M${-dw / 2},${dh * 0.1} A${dw / 2},${ry} 0 0 0 ${dw / 2},${dh * 0.1}`} fill="none" stroke={mix(L.color, "#000000", 0.2)} strokeWidth={0} />
              {/* the skin */}
              <g transform={`translate(0 ${dip * 14}) scale(1 ${1 - dip * 0.12})`}>
                <ellipse cx={0} cy={0} rx={dw / 2} ry={ry} fill="#FFF6DC" stroke="#FFFFFF" strokeWidth={6} />
                <ellipse cx={0} cy={0} rx={dw / 2 - 8} ry={ry - 5} fill={lighten(L.color, 0.8)} opacity={0.6} />
                {t >= 0 && boom < 1 ? <ellipse cx={0} cy={0} rx={(dw / 2) * (0.3 + 0.7 * boom)} ry={ry * (0.3 + 0.7 * boom)} fill="none" stroke={L.color} strokeWidth={6 * (1 - boom)} opacity={1 - boom} /> : null}
              </g>
            </svg>
            <Performer i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} x={cell.x} y={headY + dip * 14} h={lh} m={t < -FALL_T ? { h: 0, sx: 1, sy: 1, scale: 0 } : m} bob={4} shadow={false} />
            {/* music notes float up from the skin */}
            {t >= 0 && t < 1.5 && out > 0.01
              ? [0, 0.9].map((d, j) =>
                  note(d) > 0 && note(d) < 1 ? <Note key={j} x={cell.x + (j ? 1 : -1) * dw * 0.34 + Math.sin(note(d) * 7) * 12} y={headY - lh * 0.4 - note(d) * 150} color={L.color} s={smooth(note(d) * 6) * (1 - note(d) * 0.4)} flag={j === 1} />
                    : null,
                )
              : null}
          </React.Fragment>
        );
      })}
    </>
  );
};
