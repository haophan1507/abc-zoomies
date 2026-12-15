// Intro, "lights" style: the screen starts out dark, a deep night blue. Three pendant lamps hang from the top, one over each
// friend. They switch on one after another with a soft flicker (a warm cone of light and a circle of the room lit up under
// each), and the friend in each light hops up and says hello. When the third lamp is on, the room brightens fully, the lamps
// pull up out of the frame, the set's title drops in and the friends wave and dance. As the intro ends they spring away.
// Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import { mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const LAMP_Y = 250; // bottom of a hanging lamp's shade

/** 0..1 brightness of a lamp t beats after it is switched on: a soft double flicker, then steady */
const bright = (t: number) => (t < 0 ? 0 : t < 0.12 ? smooth(t / 0.12) : t < 0.3 ? 1 - 0.55 * Math.sin(((t - 0.12) / 0.18) * Math.PI) : 1);

export const IntroLights: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const ON = [1.0, 1.8, 2.6].map((v) => v * s);
  const ALL = ON[2] + 0.4 * s;
  const dark = 0.82 * (1 - smooth((beat - ALL) / (0.9 * s + 0.1)));
  const lampUp = smooth((beat - (ALL + 0.8 * s)) / (0.8 * s + 0.1));
  const night = mix("#171B49", set.palette.ink, 0.2);
  const shade = [letters[0].color, letters[9].color, letters[18].color];
  return (
    <>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const t = beat - ON[k];
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (t >= 0 && t < 0.7) m = { ...REST, h: 110 * Math.sin((Math.PI * t) / 0.7) };
        else m = idle(beat + k * 0.2, t < 0 ? 4 : 10);
        const look = poseAt([[-9, "stand"], [ON[k], "jump"], [ON[k] + 0.7, "wave"], [(4.8 + k * 0.2) * s, "action"], [(6 + k * 0.2) * s, "wave"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT_Y} t={t - 0.6} spread={150} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && t > 0.7 ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={FOOT_Y - CAST_H * 0.55} t={t} color={L.color} size={230} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      {dark > 0.005 ? (
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          <defs>
            <radialGradient id="lit" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#000000" />
              <stop offset="0.6" stopColor="#000000" />
              <stop offset="1" stopColor="#000000" stopOpacity={0} />
            </radialGradient>
            <mask id="lightsMask">
              <rect width={W} height={1080} fill="#FFFFFF" />
              {CAST_X.map((x, k) => {
                const b = bright(beat - ON[k]);
                return <circle key={k} cx={x} cy={FOOT_Y - 170} r={430 * b} fill="url(#lit)" />;
              })}
            </mask>
          </defs>
          <rect width={W} height={1080} fill={night} opacity={dark} mask="url(#lightsMask)" />
        </svg>
      ) : null}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {CAST_X.map((x, k) => {
          const b = bright(beat - ON[k]);
          const swing = beat > ON[k] ? Math.sin((beat - ON[k]) * 5) * 4 * Math.exp(-(beat - ON[k]) * 1.2) : 0;
          const ly = LAMP_Y - lampUp * 520;
          if (lampUp >= 1) return null;
          return (
            <g key={k} transform={`rotate(${swing} ${x} 0)`}>
              {dark > 0.02 ? <path d={`M ${x - 50} ${ly + 30} L ${x - 300} ${FOOT_Y + 10} L ${x + 300} ${FOOT_Y + 10} L ${x + 50} ${ly + 30} Z`} fill="#FFF1B0" opacity={0.2 * b * (dark / 0.82)} /> : null}
              <line x1={x} y1={0} x2={x} y2={ly - 70} stroke="#FFFFFF" strokeWidth={6} />
              <path d={`M ${x - 36} ${ly - 70} Q ${x - 40} ${ly - 120} ${x} ${ly - 124} Q ${x + 40} ${ly - 120} ${x + 36} ${ly - 70} Z`} fill={mix(shade[k], "#000000", 0.1)} opacity={0} />
              <path d={`M ${x - 40} ${ly - 90} Q ${x} ${ly - 130} ${x + 40} ${ly - 90} L ${x + 90} ${ly + 10} L ${x - 90} ${ly + 10} Z`} fill={shade[k]} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
              <path d={`M ${x - 28} ${ly - 70} L ${x - 56} ${ly - 4}`} stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" opacity={0.45} />
              <circle cx={x} cy={ly + 22} r={26 + 8 * b} fill="#FFF6C9" opacity={0.35 + 0.65 * b} />
              <circle cx={x} cy={ly + 22} r={46 + 40 * b} fill="#FFE98A" opacity={0.25 * b} />
            </g>
          );
        })}
      </svg>
      <DropTitle b={beat} len={len} from={ALL + 1.4 * s} step={0.12 * s} />
    </>
  );
};
