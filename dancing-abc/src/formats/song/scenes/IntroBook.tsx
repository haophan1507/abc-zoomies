// Intro, "book" style: a big open storybook rises from the bottom of the frame and its pages flip over twice; then the three
// friends pop up out of the pages one after another like a pop-up book, wave and dance, and the set's title drops in letter
// by letter above. As the intro ends the friends spring away and the book sinks. Laid out for 8 beats; a shorter intro
// squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const PW = 640; // width of one page
const PTOP = 600;
const PBOT = 990;

/** the lines and pictures printed on a page (side = -1 left page, 1 right) */
const Print: React.FC<{ side: number; ink: string; seed: number; colors: string[] }> = ({ side, ink, seed, colors }) => (
  <g opacity={0.8}>
    {[0, 1, 2, 3].map((r) => (
      <rect key={r} x={side * 70 + (side < 0 ? -PW + 70 : 0) + 0} y={PTOP + 50 + r * 34} width={PW - 190 - ((r + seed) % 3) * 60} height={12} rx={6} fill={rgba(ink, 0.22)} />
    ))}
    <circle cx={side * (PW * 0.5)} cy={PBOT - 120} r={42} fill={colors[seed % colors.length]} />
    <rect x={side * (PW * 0.5) + 70 * side - 36} y={PBOT - 152} width={72} height={64} rx={14} fill={colors[(seed + 1) % colors.length]} />
  </g>
);

export const IntroBook: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const rise = smooth((beat + 0.3) / (1.0 * s));
  const sink = smooth((beat - (len - 1.3)) / 1);
  const dy = (1 - rise) * 520 + sink * 560;
  const cover = mix("#3E7CC9", set.palette.goodbye, 0.25);
  const page = "#FFF8E6";
  const back = "#F4E8C8";
  const ink = set.palette.ink;
  const cols = [letters[3].color, letters[10].color, letters[17].color];
  // two page turns, each one a half-flip of the right page over the spine
  const flip = (t0: number) => Math.min(1, Math.max(0, (beat - t0 * s) / (0.7 * s)));
  const f1 = flip(0.9);
  const f2 = flip(1.7);
  const flipPage = (u: number, seed: number) => {
    if (u <= 0 || u >= 1) return null;
    const sx = Math.cos(Math.PI * u);
    return (
      <g transform={`translate(${W / 2} 0) scale(${sx} 1)`}>
        <path d={`M 0 ${PTOP} L ${PW} ${PTOP - 10 * Math.sin(Math.PI * u)} L ${PW} ${PBOT} L 0 ${PBOT} Z`} fill={u < 0.5 ? page : back} stroke="#FFFFFF" strokeWidth={6} />
        <g transform={u < 0.5 ? "" : `scale(-1 1)`}>
          <Print side={1} ink={ink} seed={seed} colors={cols} />
        </g>
      </g>
    );
  };
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <g transform={`translate(0 ${dy})`}>
          <ellipse cx={W / 2} cy={PBOT + 52} rx={PW + 20} ry={22} fill={rgba(set.palette.ink, 0.14)} />
          <rect x={W / 2 - PW - 36} y={PTOP - 26} width={PW * 2 + 72} height={PBOT - PTOP + 70} rx={34} fill={cover} stroke="#FFFFFF" strokeWidth={8} />
          <rect x={W / 2 - PW - 6} y={PTOP + 4} width={PW} height={PBOT - PTOP} rx={14} fill={page} />
          <rect x={W / 2 + 6 - 6} y={PTOP + 4} width={PW + 6} height={PBOT - PTOP} rx={14} fill={page} />
          <g transform={`translate(${W / 2} 0)`}>
            <Print side={-1} ink={ink} seed={1} colors={cols} />
            {f1 < 1 && f2 <= 0 ? null : <Print side={1} ink={ink} seed={2} colors={cols} />}
          </g>
          <rect x={W / 2 - 8} y={PTOP + 4} width={16} height={PBOT - PTOP} fill={rgba(ink, 0.18)} />
          {flipPage(f1, 3)}
          {flipPage(f2, 4)}
          <rect x={W / 2 - PW - 6} y={PBOT - 6} width={PW * 2 + 12} height={20} rx={10} fill={lighten(page, 0.0)} opacity={0.0} />
        </g>
      </svg>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const start = (3.0 + k * 0.5) * s;
        const t = beat - start;
        if (t < 0) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (t < 0.6) m = { ...REST, h: 40 * Math.sin(Math.PI * Math.min(1, t / 0.6)) - dy, scale: Math.min(1.05, popIn(t, 0.5)) };
        else m = { ...idle(beat + k * 0.2, 10), h: idle(beat + k * 0.2, 10).h - dy };
        const look = poseAt([[-9, "jump"], [start + 0.6, "stand"], [(5.2 + k * 0.2) * s, "wave"], [(6.4 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT_Y - 20} t={t - 0.4} spread={160} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y - 20} height={CAST_H} m={m} rot={te < 0 && t > 0.6 ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={FOOT_Y - 20 - CAST_H * 0.5} t={t - 0.05} color={L.color} size={220} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={3.6 * s} step={0.12 * s} />
    </>
  );
};
