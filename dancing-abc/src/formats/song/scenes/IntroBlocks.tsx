// Intro, "blocks" style: a wooden plank slides in near the top and wooden toy blocks, each printed with one letter of the
// set's title, tumble down from above one after another and land on it with a squash, building the title from left to right.
// Then the three friends hop in: the first and the last bounce in from either side of the frame, the middle one drops in from
// the top; each landing makes the blocks nearest to it hop. They wave and dance, and as the intro ends they spring away and
// the blocks float up and fade. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { random } from "remotion";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, outlineText, rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const PLANK_Y = 420;
const JUMP_T = 1.3; // beats a bouncing entrance takes

export const IntroBlocks: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const chars = set.title.split("");
  const units = chars.reduce((a, c) => a + (c === " " ? 0.55 : 1), 0);
  const size = Math.min(175, Math.floor(1700 / (units * 1.1)));
  const pitch = size * 1.1;
  const totalW = units * pitch;
  const x0 = W / 2 - totalW / 2;
  const up = smooth((beat - (len - 1.1)) / 0.9);
  const plank = smooth((beat + 0.2) / (0.6 * s));
  const FROM = 0.5 * s;
  const STEP = Math.min(0.2, (1.9 * s) / chars.length);
  // when each friend lands, and from where it comes
  const land = CAST_X.map((_, k) => (k === 1 ? 3.7 * s + DROP_TOTAL * 0 + FALL : 3.1 * s + JUMP_T));
  let cursor = x0;
  const blocks = chars.map((ch, i) => {
    const w = ch === " " ? 0.55 * pitch : pitch;
    const cx = cursor + w / 2;
    cursor += w;
    return { ch, i, cx, w };
  });
  return (
    <>
      <div style={{ position: "absolute", inset: 0, translate: `0 ${-up * 300}px`, opacity: 1 - up }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          <g transform={`translate(${W / 2} ${PLANK_Y}) scale(${plank} 1)`}>
            <rect x={-totalW / 2 - 50} y={0} width={totalW + 100} height={34} rx={14} fill="#C98B4B" stroke="#FFFFFF" strokeWidth={7} />
            <rect x={-totalW / 2 - 30} y={6} width={totalW + 60} height={8} rx={4} fill="#FFFFFF" opacity={0.3} />
          </g>
        </svg>
        {blocks.map(({ ch, i, cx }) => {
          if (ch === " ") return null;
          const t = beat - FROM - i * STEP;
          if (t < 0) return null;
          const m = t < DROP_TOTAL ? drop(t, 780) : REST;
          const color = lighten(letters[(i * 5 + 1) % 26].color, 0.25);
          const tilt0 = (random(`blk-${i}`) - 0.5) * 70;
          const rest = (random(`blk-r-${i}`) - 0.5) * 5;
          const settle = Math.min(1, t / FALL);
          // a landing friend makes the blocks beside it hop
          let hop = 0;
          land.forEach((tl, k) => {
            const dt = beat - tl;
            const dx = Math.abs(cx - CAST_X[k]);
            if (dt >= 0 && dt < 0.55 && dx < 300) hop += 26 * (1 - dx / 300) * Math.sin((Math.PI * dt) / 0.55);
          });
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: cx - size / 2,
                top: PLANK_Y - size - m.h - hop,
                width: size,
                height: size,
                borderRadius: size * 0.14,
                background: `linear-gradient(160deg, ${lighten(color, 0.25)}, ${color})`,
                border: "6px solid #FFFFFF",
                boxSizing: "border-box",
                boxShadow: `0 8px 0 ${rgba(set.palette.ink, 0.16)}, inset 0 -8px 0 ${rgba("#000000", 0.08)}`,
                transformOrigin: "50% 100%",
                scale: `${m.sx} ${m.sy}`,
                rotate: `${tilt0 * (1 - settle) * (1 - settle) + rest * settle}deg`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span style={{ fontSize: size * 0.72, ...outlineText(set.font.family, set.palette.ink, mix(letters[(i * 5 + 1) % 26].color, "#000000", 0.12), size * 0.05), paddingBottom: size * 0.04 }}>{ch}</span>
            </div>
          );
        })}
      </div>
      {set.texts.introCast.map((u, k) => {
        const x1 = CAST_X[k];
        const start = k === 1 ? 3.7 * s : 3.1 * s;
        const t = beat - start;
        if (t < 0) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let x = x1;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (k === 1) m = t < DROP_TOTAL ? drop(t, 950) : idle(beat, 10);
        else if (t < JUMP_T) {
          const q = t / JUMP_T;
          x = x1 + (k === 0 ? -1 : 1) * 1100 * (1 - smooth(q) * 1) * (1 - q * 0.0);
          m = { ...REST, h: 150 * Math.abs(Math.sin(Math.PI * 3 * q)) * (1 - 0.4 * q) };
        } else m = idle(beat + k * 0.2, 10);
        const tl = land[k] - start;
        const look = poseAt([[-9, "jump"], [start + tl, "stand"], [(5.2 + k * 0.2) * s, "wave"], [(6.3 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x1} y={FOOT_Y} t={t - tl} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && t > tl ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x1} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
    </>
  );
};
