// Intro, "hot air balloon" style: a big striped hot air balloon drifts down the sky from the upper right, swaying on its ropes
// and puffing its burner, with the three friends standing in the basket waving; the basket bumps down on the floor with a
// squash, the friends hop out one after another to their places, and the empty balloon lifts off upward. The set's title drops
// in and the friends wave and dance. As the intro ends they spring away. Laid out for 8 beats; a shorter intro squeezes its
// early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const RIDE_H = 175; // height of a friend riding in the basket
const BX = 960; // where the balloon lands
const BASKET_W = 380;
const BASKET_H = 130;
const ROPE = 150;
const ENV_H = 420;

export const IntroHotAir: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const LAND = 2.3 * s;
  const LIFT = (3.9 + 0.0) * s;
  const u = Math.min(1, Math.max(0, (beat + 0.2) / LAND));
  const down = 1 - Math.pow(1 - u, 2.2);
  const lift = Math.max(0, beat - LIFT) / (1.3 * s + 0.4);
  const fly = lift * lift;
  const bx = BX + (1 - down) * 520 + Math.sin(beat * 1.3) * 22 * (1 - down) + fly * 140;
  const by = FOOT_Y - (1 - down) * 1250 - fly * 1500; // basket bottom
  const tl = beat - LAND;
  const bump = tl > 0 && tl < 0.6 ? Math.exp(-tl * 6) * Math.sin(tl * 16) * 0.07 : 0;
  const swing = Math.sin(beat * 1.6) * 3.5 * (1 - down) + (tl > 0 ? Math.sin(tl * 9) * 3 * Math.exp(-tl * 3) : 0);
  const colors = [letters[0].color, letters[8].color, letters[15].color, letters[21].color];
  const stripe = (i: number) => colors[i % colors.length];
  const burner = Math.sin(beat * 12) * 0.12;
  const envW = 400;
  const gone = by < -300;
  const basketTop = by - BASKET_H;
  const env = (
    <g transform={`translate(${bx} ${by}) rotate(${swing}) scale(${1 + bump} ${1 - bump})`} style={{ transformOrigin: "0px 0px" }}>
      {/* ropes */}
      {[-150, -60, 60, 150].map((dx) => (
        <line key={dx} x1={dx} y1={-BASKET_H} x2={dx * 1.15} y2={-BASKET_H - ROPE - 40} stroke="#FFFFFF" strokeWidth={6} />
      ))}
      <g transform={`translate(0 ${-BASKET_H - ROPE})`}>
        <clipPath id="env">
          <path d={`M 0 0 C ${-envW * 0.2} 0 ${-envW * 0.58} ${-ENV_H * 0.3} ${-envW * 0.5} ${-ENV_H * 0.62} C ${-envW * 0.4} ${-ENV_H} ${-envW * 0.12} ${-ENV_H * 1.04} 0 ${-ENV_H * 1.04} C ${envW * 0.12} ${-ENV_H * 1.04} ${envW * 0.4} ${-ENV_H} ${envW * 0.5} ${-ENV_H * 0.62} C ${envW * 0.58} ${-ENV_H * 0.3} ${envW * 0.2} 0 0 0 Z`} />
        </clipPath>
        <g clipPath="url(#env)">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={-envW / 2 - 10 + (i * (envW + 20)) / 6} y={-ENV_H * 1.1} width={(envW + 20) / 6 + 1} height={ENV_H * 1.2} fill={stripe(i)} />
          ))}
          <ellipse cx={-envW * 0.2} cy={-ENV_H * 0.65} rx={44} ry={120} fill="#FFFFFF" opacity={0.3} transform={`rotate(14 ${-envW * 0.2} ${-ENV_H * 0.65})`} />
        </g>
        <path d={`M 0 0 C ${-envW * 0.2} 0 ${-envW * 0.58} ${-ENV_H * 0.3} ${-envW * 0.5} ${-ENV_H * 0.62} C ${-envW * 0.4} ${-ENV_H} ${-envW * 0.12} ${-ENV_H * 1.04} 0 ${-ENV_H * 1.04} C ${envW * 0.12} ${-ENV_H * 1.04} ${envW * 0.4} ${-ENV_H} ${envW * 0.5} ${-ENV_H * 0.62} C ${envW * 0.58} ${-ENV_H * 0.3} ${envW * 0.2} 0 0 0 Z`} fill="none" stroke="#FFFFFF" strokeWidth={9} />
        {/* the burner flame */}
        <path d={`M -22 24 Q 0 ${-50 - burner * 100} 22 24 Q 0 40 -22 24 Z`} fill="#FFB347" opacity={0.95} />
        <path d={`M -10 24 Q 0 ${-20 - burner * 60} 10 24 Z`} fill="#FFF3B0" />
      </g>
    </g>
  );
  const basket = (front: boolean) => (
    <g transform={`translate(${bx} ${by}) rotate(${swing}) scale(${1 + bump} ${1 - bump})`} style={{ transformOrigin: "0px 0px" }}>
      {front ? (
        <>
          <path d={`M ${-BASKET_W / 2} ${-BASKET_H * 0.8} L ${-BASKET_W / 2 + 26} 0 L ${BASKET_W / 2 - 26} 0 L ${BASKET_W / 2} ${-BASKET_H * 0.8} Z`} fill="#C98B4B" stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          {[-2, -1, 0, 1, 2].map((i) => (
            <line key={i} x1={i * 70} y1={-BASKET_H * 0.7} x2={i * 62} y2={-8} stroke="#A06A32" strokeWidth={7} strokeLinecap="round" />
          ))}
          <rect x={-BASKET_W / 2 - 8} y={-BASKET_H} width={BASKET_W + 16} height={34} rx={17} fill={lighten("#C98B4B", 0.2)} stroke="#FFFFFF" strokeWidth={8} />
        </>
      ) : (
        <rect x={-BASKET_W / 2} y={-BASKET_H} width={BASKET_W} height={BASKET_H * 0.8} fill="#8A5A2B" />
      )}
    </g>
  );
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {u >= 1 && !gone ? <ellipse cx={BX} cy={FOOT_Y + 6} rx={200} ry={22} fill={rgba(set.palette.ink, 0.14)} /> : null}
        {env}
        {basket(false)}
      </svg>
      {set.texts.introCast.map((uu, k) => {
        const x1 = CAST_X[k];
        const JT = 0.8;
        const hop0 = LAND + (0.5 + k * 0.4) * s;
        const t = beat - hop0;
        const j = Math.max(0, Math.min(1, t / JT));
        const riding = t < 0;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const rx = bx + (k - 1) * 105 + Math.sin(beat * 2 + k) * 2;
        const x = riding ? rx : rx + (x1 - rx) * smooth(j);
        const ry = by - 28;
        const footY = riding ? ry : ry + (FOOT_Y - ry) * smooth(j);
        const height = RIDE_H + (CAST_H - RIDE_H) * smooth(j * 1.3);
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (riding) m = { ...REST, h: 4 * Math.abs(Math.sin(beat * 5 + k)) };
        else if (j < 1) m = { ...REST, h: 260 * Math.sin(Math.PI * j) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "wave"], [hop0 - 0.1, "jump"], [hop0 + JT, "stand"], [(5.2 + k * 0.2) * s, "wave"], [(6.3 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[uu.charCodeAt(0) - 65];
        void basketTop;
        return (
          <React.Fragment key={uu}>
            <Puff x={x1} y={FOOT_Y} t={t - JT} spread={180} />
            <Actor upper={uu} look={look} x={x} footY={footY} height={height} m={m} rot={te < 0 && j >= 1 ? Math.sin(beat * Math.PI + k) * 3 : riding ? swing : 0} />
            <Sparkle x={rx} y={ry - 80} t={t} color={L.color} size={220} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {basket(true)}
      </svg>
      <Puff x={BX} y={FOOT_Y} t={tl} spread={230} />
      <DropTitle b={beat} len={len} from={LIFT + 0.9 * s} step={0.12 * s} />
    </>
  );
};
