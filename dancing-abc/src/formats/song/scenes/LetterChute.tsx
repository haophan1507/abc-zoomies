// Letter line, "chute" style: a playground slide comes down from the back right; the letter appears small at its top,
// whooshes down towards us, growing as it comes, and lands on the beat beside its word card. It dances, then springs
// up into a sparkle as the slide fades.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, REST, smooth, SPARKLE_AT, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { CHAR_H, CHAR_X, FOOT_Y, rgba } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import type { SceneProps } from "./registry";

const TX = 1740; // top of the slide
const TY = 440;
const TOP_W = 120; // its width at the top and at the bottom (it comes towards us)
const BOT_W = 470;
const LAND = 0.85; // beat the letter lands
const START = -0.15; // beat it lets go at the top
const FAR = 0.42; // its size at the top of the slide

/** a point on the middle of the slide, e = 0 at the top to 1 at the bottom: steep first, flat at the end */
const along = (e: number) => ({ x: TX + (CHAR_X - TX) * e, y: TY + (FOOT_Y - TY) * (1 - (1 - e) * (1 - e)) });
const halfW = (e: number) => (TOP_W + (BOT_W - TOP_W) * e) / 2;

export const LetterChute: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 0.75;
  const sched: Sched = [
    [-9, "jump"],
    [LAND - 0.05, "stand"],
    [LAND + 0.5, "wave"],
    [2, "action"],
  ];
  if (len > 4) for (let k = 3, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"]);

  const e = b < LAND ? Math.pow(clamp01((b - START) / (LAND - START)), 2) : 1;
  const p = along(e);
  const scale = FAR + (1 - FAR) * e;
  let m: Motion;
  const te = b - EXIT;
  if (te >= 0) m = leave(te, 200);
  else if (b < LAND) m = { ...REST, scale: Math.min(1, popIn(b + 0.5, 0.35)) };
  else {
    const w = wobble(b - LAND, 0.14);
    m = { ...idle(b - LAND, 10), sx: 1 + w, sy: 1 - w };
  }
  // leaning back on the way down, swaying once down
  const rot = b < LAND ? 12 * (1 - smooth((b - LAND + 0.25) / 0.25)) : te < 0 ? Math.sin(b * Math.PI) * 2.5 * smooth((b - LAND - 0.5) / 0.4) : 0;
  const show = smooth((b + 0.5) / 0.3) * (1 - smooth((b - EXIT - 0.1) / 0.45));

  // the slide's two edges, as points from top to bottom
  const N = 14;
  const pts = Array.from({ length: N + 1 }, (_, k) => {
    const q = k / N;
    const c = along(q);
    return { l: c.x - halfW(q), r: c.x + halfW(q), y: c.y + 6 };
  });
  const edge = (side: "l" | "r") => pts.map((q) => `${q[side].toFixed(1)},${q.y.toFixed(1)}`).join(" ");
  const surface = `${edge("l")} ${[...pts].reverse().map((q) => `${q.r.toFixed(1)},${q.y.toFixed(1)}`).join(" ")}`;
  // pale, with rails in the letter's colour, so the letter stands out against it
  const slideColor = lighten(L.color, 0.72);
  const ladder = lighten(L.color, 0.3);

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {show > 0 ? (
        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: show }}>
          {/* the ladder behind the top */}
          {[-1, 1].map((s) => (
            <rect key={s} x={TX + s * 52 - 9} y={TY - 20} width={18} height={FOOT_Y - 120 - TY} rx={9} fill={ladder} stroke="#FFFFFF" strokeWidth={4} />
          ))}
          {[0, 1, 2, 3, 4].map((k) => (
            <rect key={k} x={TX - 52} y={TY + 40 + k * 80} width={104} height={14} rx={7} fill={ladder} />
          ))}
          <rect x={TX - 80} y={TY - 34} width={160} height={30} rx={12} fill={L.color} stroke="#FFFFFF" strokeWidth={6} />
          <polygon points={surface} fill={slideColor} stroke="#FFFFFF" strokeWidth={10} strokeLinejoin="round" />
          <polyline points={pts.map((q) => `${((q.l + q.r) / 2).toFixed(1)},${(q.y + 2).toFixed(1)}`).join(" ")} fill="none" stroke="#FFFFFF" strokeWidth={16} strokeLinecap="round" opacity={0.7} />
          <polyline points={edge("l")} fill="none" stroke={L.color} strokeWidth={14} strokeLinecap="round" />
          <polyline points={edge("r")} fill="none" stroke={L.color} strokeWidth={14} strokeLinecap="round" />
          <ellipse cx={CHAR_X} cy={FOOT_Y + 8} rx={BOT_W * 0.55} ry={18} fill={rgba(ink, 0.08)} />
        </svg>
      ) : null}
      <Puff x={CHAR_X} y={FOOT_Y} t={b - LAND} spread={CHAR_H * 0.55} />
      <Actor upper={L.upper} look={poseAt(sched, b)} x={p.x} footY={b < LAND ? p.y - 4 - (1 - e) * 4 : FOOT_Y} height={CHAR_H * scale} m={m} rot={rot} />
      <Sparkle x={CHAR_X} y={FOOT_Y - 180 - CHAR_H * 0.5} t={te - SPARKLE_AT} color={L.color} size={CHAR_H * 0.5} />
    </>
  );
};
