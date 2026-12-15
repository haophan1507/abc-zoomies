// Intro, "egg" style: three big speckled eggs sit in a row (a deviation from "one egg": one egg per friend). They rock, one
// after another, harder and harder with a squeaky little wobble; a zig-zag crack runs round each one, the top of the shell
// pops off and tumbles away and the friend squeezes out of it, still wearing the bottom half of the shell like a pair of
// shorts. The set's title drops in and the friends wave and dance. As the intro ends the shells hop away and the friends
// spring off. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { grow, idle, leave, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const EW = 330; // egg width
const EH = 420;
const CRACK_Y = 0.42; // fraction of the egg height (from the top) where the shell splits

/** the egg outline for the top part (cut = the split line) in a box EW x EH, origin at the egg's bottom middle */
const EGG = `M 0 ${-EH} C ${EW * 0.62} ${-EH} ${EW * 0.52} ${-EH * 0.05} 0 0 C ${-EW * 0.52} ${-EH * 0.05} ${-EW * 0.62} ${-EH} 0 ${-EH} Z`;
const ZIG = Array.from({ length: 9 }, (_, i) => `${-EW / 2 + (i * EW) / 8},${-EH * (1 - CRACK_Y) + (i % 2 ? 22 : -22)}`);

const Shell: React.FC<{ color: string; spot: string; top: boolean; id: string }> = ({ color, spot, top, id }) => {
  const clip = `M ${-EW} ${top ? -EH * 2 : -EH * (1 - CRACK_Y)} L ${EW} ${top ? -EH * 2 : -EH * (1 - CRACK_Y)} L ${EW} ${top ? -EH * (1 - CRACK_Y) : 40} L ${-EW} ${top ? -EH * (1 - CRACK_Y) : 40} Z`;
  return (
    <g>
      <clipPath id={id}>
        {/* the zig-zag edge of the cut */}
        <polygon points={top ? `${-EW},${-EH * 2} ${EW},${-EH * 2} ${EW},${-EH * (1 - CRACK_Y)} ${ZIG.slice().reverse().join(" ")} ${-EW},${-EH * (1 - CRACK_Y)}` : `${-EW},${-EH * (1 - CRACK_Y)} ${ZIG.join(" ")} ${EW},${-EH * (1 - CRACK_Y)} ${EW},40 ${-EW},40`} />
      </clipPath>
      <path d={clip} fill="none" />
      <g clipPath={`url(#${id})`}>
        <path d={EGG} fill={color} stroke="#FFFFFF" strokeWidth={9} />
        <ellipse cx={-EW * 0.2} cy={-EH * 0.72} rx={22} ry={44} fill="#FFFFFF" opacity={0.5} transform={`rotate(18 ${-EW * 0.2} ${-EH * 0.72})`} />
        <circle cx={EW * 0.12} cy={-EH * 0.8} r={16} fill={spot} />
        <circle cx={-EW * 0.1} cy={-EH * 0.55} r={22} fill={spot} />
        <circle cx={EW * 0.2} cy={-EH * 0.4} r={14} fill={spot} />
        <circle cx={-EW * 0.22} cy={-EH * 0.25} r={16} fill={spot} />
        <circle cx={EW * 0.05} cy={-EH * 0.15} r={20} fill={spot} />
      </g>
    </g>
  );
};

export const IntroEgg: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  return (
    <>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const HATCH = (2.9 + k * 0.55) * s;
        const rockFrom = HATCH - 1.5 * s;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const th = beat - HATCH;
        const L = letters[u.charCodeAt(0) - 65];
        const color = lighten(mix(L.color, set.palette.goodbye, 0.15), 0.55);
        const spot = lighten(L.color, 0.15);
        const born = th >= 0;
        // the egg: appears with a pop, rocks harder and harder until it hatches
        const pop = grow(beat + 0.3 - k * 0.1, 0.5).scale;
        const rockA = smooth((beat - rockFrom) / (1.4 * s)) * 9;
        const rock = born ? 0 : Math.sin(beat * 13 + k) * rockA;
        const cracked = !born && beat > HATCH - 0.5 * s;
        // the top flies off, tumbling
        const topUp = born ? 520 * Math.sin(Math.min(1, th / 1.0) * Math.PI * 0.5) - 120 * Math.max(0, th) * Math.max(0, th) * 0 : 0;
        const topFall = born ? Math.max(0, th - 0.5) * Math.max(0, th - 0.5) * 900 : 0;
        const topFlies = born && th < 1.2;
        const hop = te >= 0 ? Math.min(1, te / 0.5) : 0;
        const shellOut = te >= 0 && te > 0.5;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (th < 0.8) m = { h: 0, sx: 1, sy: 1, scale: smooth(th / 0.6) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "jump"], [HATCH + 0.8, "stand"], [(5 + k * 0.2) * s, "wave"], [(6.2 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        return (
          <React.Fragment key={u}>
            {/* the whole egg until it hatches */}
            {!born && pop > 0.01 ? (
              <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
                <ellipse cx={x} cy={FOOT_Y - 2} rx={EW * 0.45 * pop} ry={20} fill={rgba(set.palette.ink, 0.14)} />
                <g transform={`translate(${x} ${FOOT_Y}) rotate(${rock}) scale(${pop * (1 + 0.04 * Math.sin(beat * 13 + k) * (rockA / 9))} ${pop})`}>
                  <Shell color={color} spot={spot} top={false} id={`eb${k}`} />
                  <Shell color={color} spot={spot} top id={`et${k}`} />
                  {cracked ? <polyline points={ZIG.join(" ")} fill="none" stroke="#7A4A12" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} /> : null}
                </g>
              </svg>
            ) : null}
            {born ? <Actor upper={u} look={look} x={x} footY={FOOT_Y - 40 + 70 * (1 - smooth(th / 0.7))} height={CAST_H} m={m} rot={te < 0 && th > 0.8 ? Math.sin(beat * Math.PI + k) * 3 : 0} /> : null}
            {born ? (
              <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
                {/* the bottom half stays on, like shorts, then hops off at the end */}
                {!shellOut ? (
                  <g transform={`translate(${x} ${FOOT_Y + 8 - 40 * Math.sin(Math.PI * hop)}) scale(0.8 0.5)`} opacity={1 - hop}>
                    <Shell color={color} spot={spot} top={false} id={`sb${k}`} />
                  </g>
                ) : null}
                {topFlies ? (
                  <g transform={`translate(${x + (k - 1) * 120 + (th * 90) * (k === 0 ? -1 : 1)} ${FOOT_Y - topUp + topFall}) rotate(${th * 220 * (k - 1 || 1)}) scale(1)`} opacity={1 - smooth((th - 0.7) / 0.5)}>
                    <Shell color={color} spot={spot} top id={`sT${k}`} />
                  </g>
                ) : null}
              </svg>
            ) : null}
            <Sparkle x={x} y={FOOT_Y - EH * 0.6} t={th} color={L.color} size={300} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={4.3 * s} step={0.12 * s} />
    </>
  );
};
