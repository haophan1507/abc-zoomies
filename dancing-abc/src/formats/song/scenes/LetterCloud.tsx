// Letter line, "cloud" style: a sleepy-smiling white cloud drifts down from the top right with the letter standing on it,
// sinking into its front puffs, and settles beside the word card with a squish; the cloud giggles (a little shake on the
// beat) while the letter dances. After the line it puffs up and drifts away up and to the right, sprinkling confetti
// dots in the letter's colours as it goes. The cloud sits under the letter (x 1050-1530, below the knees) and carries its
// own colours (white, soft blue shade), so it reads on any backdrop.
import React from "react";
import { random } from "remotion";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, idle, REST, smooth, wobble, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { CHAR_H, CHAR_X, FOOT_Y, rgba } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import { ActProp } from "../../../kit/acts/ActProps";
import { sceneMove, withMove } from "../../../kit/acts/sceneMove";
import { useSet } from "../../../kit/SetContext";
import type { SceneProps } from "./registry";

const LAND = 0.9; // beat the cloud settles
const FLY = 1.6; // beats the way down takes
const AWAY = 1.4; // beats the way out takes
const FROM_X = 760; // px right of its spot that the cloud starts and ends
const FROM_UP = 620; // px above its spot that the cloud starts
const BASE = FOOT_Y + 16; // the cloud's underside on the floor
const SINK = 48; // px the letter's feet sink into the cloud

const BUMPS: [number, number, number][] = [
  [-150, -52, 62],
  [-70, -96, 82],
  [40, -108, 92],
  [140, -62, 66],
];

const Cloud: React.FC<{ x: number; y: number; sx: number; sy: number; giggle: number; front: boolean; ink: string }> = ({ x, y, sx, sy, giggle, front, ink }) => (
  <svg width={520} height={320} viewBox="-260 -220 520 320" style={{ position: "absolute", left: x - 260, top: y - 220, overflow: "visible", scale: `${sx} ${sy}`, transformOrigin: "260px 220px", rotate: `${giggle}deg` }}>
    {front ? (
      <>
        {/* the front puffs the letter sinks into, with the face */}
        <ellipse cx={0} cy={-26} rx={206} ry={46} fill="#FFFFFF" stroke="#C8D6F6" strokeWidth={6} />
        {[-150, -75, 0, 75, 150].map((cx, k) => (
          <circle key={k} cx={cx} cy={-12 + (k % 2) * 4} r={40} fill="#FFFFFF" stroke="#C8D6F6" strokeWidth={6} />
        ))}
        <ellipse cx={0} cy={-24} rx={196} ry={38} fill="#FFFFFF" />
        <path d="M -190 4 Q 0 40 190 4 Q 150 24 0 24 Q -150 24 -190 4 Z" fill="#D9E4FF" />
        <path d="M -64 -34 q 14 -16 28 0" fill="none" stroke={ink} strokeWidth={6} strokeLinecap="round" />
        <path d="M 36 -34 q 14 -16 28 0" fill="none" stroke={ink} strokeWidth={6} strokeLinecap="round" />
        <path d="M -16 -20 q 16 20 32 0 z" fill="#E0577A" stroke={ink} strokeWidth={4} strokeLinejoin="round" />
        <circle cx={-92} cy={-16} r={13} fill="#FFB3C7" opacity={0.85} />
        <circle cx={92} cy={-16} r={13} fill="#FFB3C7" opacity={0.85} />
      </>
    ) : (
      <>
        <ellipse cx={0} cy={-6} rx={196} ry={34} fill="#D9E4FF" />
        {BUMPS.map(([cx, cy, r], k) => (
          <circle key={k} cx={cx} cy={cy} r={r} fill="#FFFFFF" stroke="#C8D6F6" strokeWidth={6} />
        ))}
        {BUMPS.map(([cx, cy, r], k) => (
          <circle key={`i${k}`} cx={cx} cy={cy} r={r - 4} fill="#FFFFFF" />
        ))}
        <ellipse cx={-70} cy={-130} rx={30} ry={14} fill="#FFFFFF" opacity={0.9} transform="rotate(-18 -70 -130)" />
      </>
    )}
  </svg>
);

export const LetterCloud: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { set, letters } = useSet();
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 1.0; // the cloud lifts off
  const sched: Sched = [
    [-9, "jump"],
    [LAND - 0.05, "stand"],
    [LAND + 0.5, "wave"],
    [2.2, "action"],
  ];
  if (len > 4) for (let k = 3.2, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "wave"], [EXIT + 0.8, "jump"]);

  let dx = 0;
  let up = 0;
  let sx = 1;
  let sy = 1;
  let m: Motion = REST;
  const settled = b >= LAND && b < EXIT;
  if (b < LAND) {
    const u = 1 - smooth((b - (LAND - FLY)) / FLY);
    dx = FROM_X * u + Math.sin(b * 3) * 40 * u;
    up = FROM_UP * u * u;
  } else if (b < EXIT) {
    const w = wobble(b - LAND, 0.2);
    sx = 1 + w;
    sy = 1 - w;
    m = { ...idle(b, 8), sx: 1 + w * 0.5, sy: 1 - w * 0.5 };
  } else {
    const t = b - EXIT;
    const squat = t < 0.25 ? 0.1 * smooth(t / 0.25) : 0;
    const u = clamp01((t - 0.25) / AWAY);
    dx = FROM_X * 1.2 * u * u;
    up = FROM_UP * 1.7 * u * u;
    sx = 1 + squat * 1.3 * (1 - u);
    sy = 1 - squat;
  }
  const mv = sceneMove(settled ? shot.move : undefined, b, len, EXIT, shot.cues);
  const out = { ...mv.out, dx: 0 }; // it keeps to the cloud
  const giggle = Math.sin(b * Math.PI * 2) * (b > LAND ? 1.6 : 0.6) + (settled ? Math.sin(b * 22) * 0.5 : 0);
  const rot = settled ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 1.4) / 0.4) : -dx * 0.004;
  const cloudY = BASE - up;
  const lifted = { ...(mv.on ? withMove(m, out) : m) };
  lifted.h += up;
  const away = b >= EXIT + 0.25 ? clamp01((b - EXIT - 0.25) / AWAY) : 0;

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {/* soft shadow of the cloud on the floor while it is up */}
      <div style={{ position: "absolute", left: CHAR_X + dx - 190, top: FOOT_Y - 12, width: 380, height: 34, borderRadius: "50%", background: rgba(set.palette.ink, 0.14 * (1 - clamp01(up / 500))), scale: `${1 - clamp01(up / 900) * 0.4} 1` }} />
      <Cloud x={CHAR_X + dx} y={cloudY} sx={sx} sy={sy} giggle={giggle} front={false} ink={set.palette.ink} />
      <Actor upper={L.upper} look={poseAt(sched, b)} x={CHAR_X + dx + out.dx} footY={FOOT_Y - SINK + 16} height={CHAR_H} m={lifted} rot={rot + out.rot} spin={out.spin} />
      <Cloud x={CHAR_X + dx} y={cloudY} sx={sx} sy={sy} giggle={giggle} front ink={set.palette.ink} />
      {/* confetti dots sprinkled from the cloud as it floats away */}
      {away > 0
        ? Array.from({ length: 8 }, (_, k) => {
            const born = k * 0.09;
            const t = clamp01(away - born);
            if (t <= 0) return null;
            const px = CHAR_X + dx - 150 + random(`cloud-${k}`) * 300;
            const py = cloudY - 20 + t * 260 + k * 6;
            return <div key={k} style={{ position: "absolute", left: px - 9, top: py - 9, width: 18, height: 18, borderRadius: "50%", background: k % 2 ? L.color : lighten(L.color, 0.5), opacity: 1 - t }} />;
          })
        : null}
      {settled && shot.move?.prop ? <ActProp kind={shot.move.prop} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} u={mv.u} len={mv.len} out={out} color={L.color} /> : null}
    </>
  );
};
