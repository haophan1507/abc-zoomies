// Intro, "magic hat" style: a big purple top hat stands in the middle of the floor. A magic wand with a star on its tip floats
// in and taps the hat three times (each tap squashes the hat and sprays stars; on the second a pair of white bunny ears peeks
// out and ducks back); after the third tap the three friends jump out of the hat one after another in high arcs and land
// in their places. The wand floats away upward, the set's title drops in and the friends wave and dance. As the intro ends
// they spring away and the hat shrinks out of sight. Laid out for 8 beats; a shorter intro squeezes its early marks.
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
const HX = 960;
const CROWN_W = 300;
const CROWN_H = 250;
const BRIM_W = 460;
const MOUTH_Y = FOOT_Y - CROWN_H; // the opening of the hat

const star = (cx: number, cy: number, r: number, fill: string, key: number | string) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return <polygon key={key} points={pts.join(" ")} fill={fill} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />;
};

export const IntroMagicHat: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const hat = mix("#5B3FA8", set.palette.goodbye, 0.2);
  const band = letters[0].color;
  const TAPS = [1.2, 1.9, 2.6].map((v) => v * s);
  const appear = Math.min(1.03, popIn(beat + 0.3, 0.5));
  const away = smooth((beat - (len - 1.3)) / 0.9);
  // the friends jump out left, right, middle; the hat pops away as the last one is in the air, so it can land where the hat was
  const ORDER = [0, 2, 1];
  const lastStart = TAPS[2] + (0.35 + 2 * 0.5) * s;
  const gone = smooth((beat - (lastStart + 0.2 * s)) / (0.5 * s + 0.1));
  const sc = appear * (1 - Math.max(away, gone));
  // squash on each tap
  let squash = 0;
  TAPS.forEach((tt) => {
    const dt = beat - tt;
    if (dt >= 0 && dt < 0.5) squash += 0.09 * Math.exp(-dt * 8) * Math.cos(dt * 24);
  });
  // the wand: floats in, taps (a dip down at each tap), then drifts off up
  const wandIn = smooth((beat + 0.1) / (0.8 * s));
  const wandOut = smooth((beat - (TAPS[2] + 0.5 * s)) / (0.8 * s));
  let dip = 0;
  TAPS.forEach((tt) => {
    const dt = beat - tt + 0.25 * s;
    if (dt > 0 && dt < 0.5 * s) dip += Math.sin((Math.PI * dt) / (0.5 * s));
  });
  const wx = 1200 + (1 - wandIn) * 700 + wandOut * 300;
  const wy = MOUTH_Y - 90 - 150 + dip * 120 - wandOut * 700 + Math.sin(beat * 3) * 6;
  const wang = -38 + dip * 8;
  // the bunny peeks after the second tap
  const peek = Math.sin(Math.PI * Math.min(1, Math.max(0, (beat - (TAPS[1] + 0.15 * s)) / (0.9 * s))));
  const hatPieces = (front: boolean) => (
    <g transform={`translate(${HX} ${FOOT_Y}) scale(${sc * (1 + squash)} ${sc * (1 - squash)}) translate(${-HX} ${-FOOT_Y})`}>
      {front ? (
        <>
          <path d={`M ${HX - CROWN_W / 2} ${MOUTH_Y} L ${HX - CROWN_W / 2 - 10} ${FOOT_Y - 20} Q ${HX} ${FOOT_Y + 14} ${HX + CROWN_W / 2 + 10} ${FOOT_Y - 20} L ${HX + CROWN_W / 2} ${MOUTH_Y} Z`} fill={hat} stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          <path d={`M ${HX - CROWN_W / 2 - 8} ${FOOT_Y - 78} Q ${HX} ${FOOT_Y - 52} ${HX + CROWN_W / 2 + 8} ${FOOT_Y - 78} L ${HX + CROWN_W / 2 + 6} ${FOOT_Y - 36} Q ${HX} ${FOOT_Y - 12} ${HX - CROWN_W / 2 - 6} ${FOOT_Y - 36} Z`} fill={band} />
          <path d={`M ${HX - CROWN_W / 2 + 40} ${MOUTH_Y + 30} L ${HX - CROWN_W / 2 + 34} ${FOOT_Y - 90}`} stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" opacity={0.35} />
          <ellipse cx={HX} cy={FOOT_Y - 8} rx={BRIM_W / 2} ry={30} fill={mix(hat, "#000000", 0.1)} stroke="#FFFFFF" strokeWidth={8} opacity={0} />
        </>
      ) : (
        <>
          <ellipse cx={HX} cy={FOOT_Y - 10} rx={BRIM_W / 2} ry={34} fill={lighten(hat, 0.08)} stroke="#FFFFFF" strokeWidth={8} />
          <ellipse cx={HX} cy={MOUTH_Y} rx={CROWN_W / 2 + 10} ry={44} fill={lighten(hat, 0.05)} stroke="#FFFFFF" strokeWidth={8} />
          <ellipse cx={HX} cy={MOUTH_Y + 4} rx={CROWN_W / 2 - 8} ry={34} fill="#2A1B52" />
        </>
      )}
    </g>
  );
  const taps = TAPS.map((tt, i) => ({ i, p: (beat - tt) / 0.7 })).filter((v) => v.p >= 0 && v.p < 1);
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <ellipse cx={HX} cy={FOOT_Y + 8} rx={BRIM_W / 2 * sc} ry={20 * sc} fill={rgba(set.palette.ink, 0.14)} />
        {hatPieces(false)}
        {/* bunny ears peeking out of the hat */}
        {peek > 0.01 ? (
          <g transform={`translate(${HX} ${MOUTH_Y + 20 - peek * 130})`}>
            {[-34, 34].map((dx, i) => (
              <g key={dx} transform={`rotate(${dx * 0.25 + Math.sin(beat * 8 + i) * 4} ${dx} 100)`}>
                <ellipse cx={dx} cy={0} rx={26} ry={78} fill="#FFFFFF" stroke="#E8E1F0" strokeWidth={5} />
                <ellipse cx={dx} cy={8} rx={12} ry={52} fill="#FFB4C0" />
              </g>
            ))}
          </g>
        ) : null}
      </svg>
      {set.texts.introCast.map((u, k) => {
        const x1 = CAST_X[k];
        const JT = 1.0;
        const start = TAPS[2] + (0.35 + ORDER.indexOf(k) * 0.5) * s;
        const t = beat - start;
        if (t < 0) return null;
        const j = Math.min(1, t / JT);
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const x = HX + (x1 - HX) * smooth(j);
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (j < 1) m = { ...REST, h: 620 * Math.sin(Math.PI * j) - 100 * (1 - j), scale: 0.5 + 0.5 * smooth(j * 1.5) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "jump"], [start + JT, "stand"], [(5.2 + k * 0.2) * s, "wave"], [(6.3 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x1} y={FOOT_Y} t={t - JT} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y - (1 - Math.min(1, j * 3)) * 0} height={CAST_H} m={m} rot={te < 0 && j >= 1 ? Math.sin(beat * Math.PI + k) * 3 : (1 - j) * (k - 1) * 16} />
            <Sparkle x={HX} y={MOUTH_Y - 20} t={t} color={L.color} size={260} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {hatPieces(true)}
        {/* stars sprayed by each tap */}
        {taps.map(({ i, p }) =>
          Array.from({ length: 7 }, (_, n) => {
            const a = -Math.PI * (0.1 + (n / 6) * 0.8);
            const d = 60 + 230 * (1 - (1 - p) * (1 - p));
            return <g key={`${i}${n}`} opacity={1 - p}>{star(HX + Math.cos(a) * d * 1.2, MOUTH_Y - 20 + Math.sin(a) * d, 16 + (n % 3) * 7, n % 2 ? "#FFD93D" : letters[(n * 5 + i) % 26].color, n)}</g>;
          }),
        )}
        {/* the wand */}
        {wandOut < 1 ? (
          <g transform={`translate(${wx} ${wy}) rotate(${wang})`} opacity={1 - wandOut}>
            <rect x={-12} y={0} width={24} height={230} rx={12} fill="#3A3350" stroke="#FFFFFF" strokeWidth={5} />
            <rect x={-12} y={0} width={24} height={44} rx={12} fill="#FFFFFF" />
            <rect x={-12} y={186} width={24} height={44} rx={12} fill="#FFFFFF" />
            {star(0, -26, 44, "#FFD93D", "w")}
          </g>
        ) : null}
      </svg>
      <Puff x={HX} y={FOOT_Y} t={(beat - (lastStart + 0.2 * s) - 0.3 * s) / 1} spread={300} />
      <DropTitle b={beat} len={len} from={TAPS[2] + 1.9 * s} step={0.12 * s} />
    </>
  );
};
