// Last line of the song, "star shower" style: all 26 drop in and dance in the usual three rows under a slightly darker sky.
// Then, one after another from A, each letter springs up and turns into a smiling star of its own colour, which swirls
// up and away into the sky leaving a trail of glitter, until the stage is empty and only the goodbye is left, with a few
// last stars twinkling round it. The shower starts a little before the goodbye cue so that it is mostly over when it pops.
import React from "react";
import { random } from "remotion";
import { clamp01, smooth, SPARKLE_AT } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { Group } from "../../../kit/acts/Chorus";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const FLY = 2.6; // beats a star takes to leave the top of the frame
const star = "M0 -50 L14 -17 L50 -15 L22 8 L31 44 L0 24 L-31 44 L-22 8 L-50 -15 L-14 -17 Z";

export const FinaleStarShower: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const exitAt = Math.max(1.9, bye - 3.1);
  const dusk = smooth(c / 1.5) * 0.5;
  const long = len >= 16;
  const { letters } = useSet();
  const stars: React.ReactNode[] = [];
  IDS.forEach((i, k) => {
    const home = finHomes[k];
    const t0 = exitAt + k * 0.07 + SPARKLE_AT; // the star is born at the top of the jump
    const tt = c - t0;
    if (tt < 0) return;
    const u = tt / FLY;
    if (u > 1.05) return;
    const col = letters[i].color;
    const startY = home.y - 180 - home.h * 0.5;
    const pos = (v: number) => {
      const e = Math.pow(v, 1.7);
      const swirl = Math.sin(v * 7 + k) * 70 * v;
      return { x: home.x + swirl + (home.x < W / 2 ? -1 : 1) * 40 * v, y: startY - (startY + 140) * e };
    };
    const p = pos(u);
    const born = clamp01(tt / 0.25);
    const size = (0.9 + 0.12 * Math.sin(c * 9 + k * 2)) * (0.4 + 0.6 * smooth(born)) * (1 + 0.25 * Math.sin(Math.PI * Math.min(1, born)));
    // glitter left behind on the way up
    for (let g = 1; g <= 5; g++) {
      const v = u - g * 0.045;
      if (v < 0) break;
      const q = pos(v);
      stars.push(<circle key={`${i}g${g}`} cx={q.x + (random(`ss${i}${g}`) - 0.5) * 26} cy={q.y + g * 8} r={10 - g * 1.4} fill={g % 2 ? "#FFFFFF" : lighten(col, 0.3)} opacity={0.85 * (1 - g / 6)} />);
    }
    stars.push(
      <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${Math.sin(u * 6 + k) * 18 + u * 160}) scale(${size * 1.25})`}>
        <path d={star} fill={col} stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
        <path d="M0 -36 L9 -14 L0 -10 Z" fill="#FFFFFF" opacity={0.55} />
        <circle cx={-11} cy={0} r={4.5} fill={ink} />
        <circle cx={11} cy={0} r={4.5} fill={ink} />
        <path d="M -9 12 Q 0 22 9 12" fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" />
      </g>,
    );
  });
  // a few last stars twinkling round the goodbye
  const last = smooth((c - bye - 0.8) / 1);
  const tw = Array.from({ length: 7 }, (_, k) => {
    const x = 200 + random(`sw${k}`) * 1520;
    const y = 90 + random(`sy${k}`) * 300;
    const s = (0.5 + 0.4 * Math.sin(c * 3 + k * 1.9)) * last;
    return <path key={`t${k}`} transform={`translate(${x} ${y}) scale(${Math.max(0, s) * 0.55})`} d={star} fill="#FFF3B0" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />;
  });
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 700, background: `linear-gradient(180deg, ${rgba("#241C60", dusk)} 0%, ${rgba("#241C60", 0)} 100%)` }} />
      <Group c={c} len={Math.max(len, 12)} ids={IDS} homes={finHomes} exitAt={exitAt} dropStep={long ? 0.07 : 0.035} callStart={0} callStep={0} callAt={[]} />
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {stars}
        {tw}
      </svg>
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
