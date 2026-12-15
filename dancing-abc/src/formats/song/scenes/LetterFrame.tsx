// Letter line, "frame" style: a golden picture frame pops up at the right edge showing a little painting (blue sky, green
// hill, a smiling sun) with the letter in it like a portrait; the letter steps out over the frame's edge with a hop, growing
// to full size beside its word card, and the painting's sun winks at it. After the line the letter hops back into the
// painting and the frame shrinks away. The frame is 340 px wide (x 1530-1870), behind the letter, and carries its own
// colours, so it reads on any backdrop.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { clamp01, idle, popIn, REST, smooth, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const FX = 1700; // the frame's centre
const FW = 340;
const FH = 480;
const BORDER = 34;
const OUT_AT = 0.15; // beat the letter steps out
const OUT_T = 0.7;
const IN_H = 340; // the letter's height inside the painting
const IN_FOOT = FOOT_Y - 58;

export const LetterFrame: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 1.2;
  const IN_T = 0.7;
  const sched: Sched = [
    [-9, "stand"],
    [OUT_AT - 0.05, "jump"],
    [OUT_AT + OUT_T, "stand"],
    [OUT_AT + OUT_T + 0.4, "wave"],
    [2.4, "action"],
  ];
  if (len > 5) for (let k = 3.4, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT - 0.05, "jump"], [EXIT + IN_T, "stand"]);

  const size = b < EXIT + IN_T ? popIn(b + 0.9, 0.5) : 1 - smooth((b - EXIT - IN_T) / 0.35);
  const out = clamp01((b - OUT_AT) / OUT_T);
  const back = clamp01((b - EXIT) / IN_T);
  const u = b < EXIT ? smooth(out) : 1 - smooth(back);
  const hop = b < EXIT ? 150 * Math.sin(Math.PI * out) : 150 * Math.sin(Math.PI * back);
  const x = FX + (CHAR_X - FX) * u;
  const foot = IN_FOOT + (FOOT_Y - IN_FOOT) * u;
  const height = IN_H + (CHAR_H - IN_H) * u;
  const settled = b >= OUT_AT + OUT_T && b < EXIT;
  let m: Motion = { ...REST, h: hop };
  if (settled) {
    const w = wobble(b - OUT_AT - OUT_T, 0.14);
    m = { ...idle(b, 10), sx: 1 + w, sy: 1 - w };
  } else if (b < OUT_AT) m = { ...idle(b, 0), h: 0 };
  const mv = sceneMove(settled ? shot.move : undefined, b, len, EXIT, shot.cues);
  const rot = settled ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 1.6) / 0.4) : 0;
  const inside = u < 0.5;
  const wink = (b > OUT_AT + OUT_T + 0.3 && b < OUT_AT + OUT_T + 0.6) || (b > EXIT - 0.5 && b < EXIT - 0.3);
  const left = FX - FW / 2;
  const top = FOOT_Y - FH - 14;
  const gold = "#F2B33D";

  const frameBack = (
    <div style={{ position: "absolute", left, top, width: FW, height: FH, scale: size, transformOrigin: "50% 100%" }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 26, background: gold, border: "8px solid #FFFFFF", boxSizing: "border-box", boxShadow: "0 10px 0 rgba(43,35,80,0.14)" }} />
      <svg width={FW} height={FH} viewBox={`0 0 ${FW} ${FH}`} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="frame-in">
            <rect x={BORDER} y={BORDER} width={FW - BORDER * 2} height={FH - BORDER * 2} rx={8} />
          </clipPath>
        </defs>
        <g clipPath="url(#frame-in)">
          <rect x={0} y={0} width={FW} height={FH} fill={lighten("#6FCBFF", 0.35)} />
          <circle cx={FW - 92} cy={120} r={46} fill="#FFD84D" stroke="#FFFFFF" strokeWidth={5} />
          {wink ? <path d={`M ${FW - 112} 114 q 8 -8 16 0`} fill="none" stroke="#7A4A00" strokeWidth={4} strokeLinecap="round" /> : <circle cx={FW - 104} cy={114} r={4.5} fill="#7A4A00" />}
          <circle cx={FW - 80} cy={114} r={4.5} fill="#7A4A00" />
          <path d={`M ${FW - 108} 130 q 16 14 32 0`} fill="none" stroke="#7A4A00" strokeWidth={4} strokeLinecap="round" />
          <ellipse cx={90} cy={FH - 20} rx={190} ry={120} fill="#8BDB7A" />
          <ellipse cx={FW - 40} cy={FH - 10} rx={170} ry={100} fill="#6CC96A" />
          <ellipse cx={80} cy={FH - 110} rx={26} ry={16} fill="#FFFFFF" opacity={0.0} />
        </g>
      </svg>
    </div>
  );
  const frameFront = (
    <div style={{ position: "absolute", left, top, width: FW, height: FH, scale: size, transformOrigin: "50% 100%", pointerEvents: "none" }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 26, border: `${BORDER}px solid ${gold}`, boxSizing: "border-box", outline: "8px solid #FFFFFF", outlineOffset: "-8px" }} />
      <div style={{ position: "absolute", inset: BORDER - 6, borderRadius: 10, border: "6px solid #FFE08A", boxSizing: "border-box" }} />
      {[[10, 10], [FW - 38, 10], [10, FH - 38], [FW - 38, FH - 38]].map(([cx, cy], k) => (
        <div key={k} style={{ position: "absolute", left: cx, top: cy, width: 28, height: 28, borderRadius: "50%", background: "#FFE08A", border: "5px solid #FFFFFF", boxSizing: "border-box" }} />
      ))}
    </div>
  );

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {size > 0.01 ? frameBack : null}
      {inside ? <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={foot} height={height} m={m} rot={rot} /> : null}
      {size > 0.01 ? frameFront : null}
      {!inside ? <Actor upper={L.upper} look={poseAt(sched, b)} x={x + mv.out.dx} footY={foot} height={height} m={mv.on ? withMove(m, mv.out) : m} rot={rot + mv.out.rot} spin={mv.out.spin} /> : null}
      <Puff x={CHAR_X} y={FOOT_Y} t={b - OUT_AT - OUT_T} spread={CHAR_H * 0.45} />
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={mv.out} color={L.color} /> : null}
    </>
  );
};
