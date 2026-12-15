// Intro, "flowers" style: three tall stems grow up out of the floor, swaying, each with two leaves and a small bud; the buds
// bloom one after another into big flowers (the petals unfurl and overshoot) and each flower's round middle holds one of the
// three friends, who pops up in it, waves and sways with the flower. The set's title drops in above. As the intro ends the
// friends spring away and the flowers close and sink back into the ground. Laid out for 8 beats; a shorter intro squeezes its
// early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { backOut, clamp01, idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [430, 960, 1490];
const HEAD_Y = 650; // middle of a flower
const DISC_R = 122;
const PETAL_N = 9;
const RIDE_H = 300;

export const IntroFlowers: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  return (
    <>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const L = letters[u.charCodeAt(0) - 65];
        const growT = (0.2 + k * 0.3) * s;
        const bloomT = (2.5 + k * 0.55) * s;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        const gone = smooth((te + 0.1) / 0.8);
        const grow = smooth((beat - growT) / (1.3 * s + 0.2)) * (1 - gone);
        const bloom = clamp01((beat - bloomT) / 0.8);
        const bl = bloom > 0 ? backOut(bloom) : 0;
        const sway = Math.sin(beat * 1.5 + k * 1.3) * 16 * grow;
        const hx = x + sway;
        const hy = FOOT_Y - (FOOT_Y - HEAD_Y) * grow;
        const petal = lighten(L.color, 0.3);
        const petal2 = lighten(letters[(u.charCodeAt(0) - 65 + 7) % 26].color, 0.35);
        const tb = beat - bloomT - 0.35;
        let m: Motion;
        if (te >= 0) m = leave(te, 200);
        else if (tb < 0) m = { ...REST, scale: 0 };
        else m = { ...idle(beat + k * 0.2, 6), scale: Math.min(1.04, popIn(tb, 0.5)) };
        const look = poseAt([[-9, "stand"], [bloomT + 0.35, "jump"], [bloomT + 1.0, "wave"], [(5 + k * 0.2) * s, "action"], [(6.2 + k * 0.2) * s, "wave"], [exit + 0.1, "jump"]], beat);
        return (
          <React.Fragment key={u}>
            <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
              {grow > 0.01 ? (
                <>
                  <ellipse cx={x} cy={FOOT_Y + 4} rx={110} ry={18} fill={rgba(set.palette.ink, 0.12)} />
                  <path d={`M ${x} ${FOOT_Y} Q ${x - sway * 0.8 - 30} ${(FOOT_Y + hy) / 2} ${hx} ${hy}`} fill="none" stroke="#FFFFFF" strokeWidth={34} strokeLinecap="round" />
                  <path d={`M ${x} ${FOOT_Y} Q ${x - sway * 0.8 - 30} ${(FOOT_Y + hy) / 2} ${hx} ${hy}`} fill="none" stroke="#5BBE6A" strokeWidth={20} strokeLinecap="round" />
                  {[-1, 1].map((side) => {
                    const lg = smooth((grow - 0.35) / 0.5);
                    const ly = FOOT_Y - (FOOT_Y - hy) * 0.1;
                    return (
                      <g key={side} transform={`translate(${x - sway * 0.25} ${ly}) scale(${lg * side} ${lg}) rotate(${-20 + Math.sin(beat * 2 + k + side) * 4})`}>
                        <path d="M 0 0 Q 60 -70 150 -40 Q 100 20 0 0 Z" fill="#6FD27F" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
                        <path d="M 8 -4 Q 70 -30 130 -34" fill="none" stroke="#FFFFFF" strokeWidth={5} opacity={0.6} />
                      </g>
                    );
                  })}
                  {/* the bud, then the bloom */}
                  <g transform={`translate(${hx} ${hy})`}>
                    {bloom < 1 ? (
                      <ellipse cx={0} cy={-8} rx={34 * (1 - bloom * 0.6)} ry={52 * (1 - bloom * 0.4)} fill={petal} stroke="#FFFFFF" strokeWidth={7} />
                    ) : null}
                    {bl > 0.01 ? (
                      <g transform={`scale(${Math.max(0.01, bl * (1 - gone))}) rotate(${(1 - bl) * 40})`}>
                        {Array.from({ length: PETAL_N }, (_, i) => (
                          <ellipse key={i} cx={0} cy={-DISC_R - 52} rx={60} ry={82} fill={i % 2 ? petal2 : petal} stroke="#FFFFFF" strokeWidth={7} transform={`rotate(${(i * 360) / PETAL_N})`} />
                        ))}
                        <circle r={DISC_R} fill="#FFE27A" stroke="#FFFFFF" strokeWidth={9} />
                        <circle r={DISC_R - 16} fill="#FFF0A8" opacity={0.7} />
                      </g>
                    ) : null}
                  </g>
                </>
              ) : null}
            </svg>
            {bloom > 0.4 || te >= 0 ? <Actor upper={u} look={look} x={hx} footY={hy + 140} height={RIDE_H} m={m} rot={sway * 0.4} /> : null}
            <Sparkle x={hx} y={hy} t={beat - bloomT - 0.2} color={L.color} size={330} />
            <Sparkle x={hx} y={hy - 180} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={3.8 * s} step={0.12 * s} />
    </>
  );
};
