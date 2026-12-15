// Intro, "chalk" style: a green chalkboard in a wooden frame fills the lower part of the screen. A stick of chalk writes the
// set's title across it in one go, leaving a little trail of dust and a wavy chalk underline with a doodled star; meanwhile
// the three friends rise up behind the top edge of the board one after another, peek over it, then rise with their arms up
// and wave and dance. As the intro ends they spring away and the board slides down out of the frame. (The title is written
// on the board rather than dropped in.) Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { backOut, idle, leave, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { outlineText, rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const BOARD_X = 190;
const BOARD_W = W - 2 * BOARD_X;
const BOARD_TOP = 330;
const BOARD_H = 760;
const HIDE_FOOT = BOARD_TOP + 330; // foot line at which a friend is hidden behind the board
const REST_FOOT = 420; // foot line once risen: head, arms and chest show over the top edge
const TEXT_Y = 640; // middle of the written title

export const IntroChalk: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const green = mix("#2F6B57", set.palette.goodbye, 0.12);
  const frame = "#B9824A";
  const slide = smooth((beat - (len - 1.3)) / 0.9);
  const rise = smooth((beat + 0.3) / (0.9 * s));
  const write0 = 1.1 * s;
  const writeT = Math.max(0.9, 2.6 * s);
  const wp = smooth((beat - write0) / writeT);
  const size = Math.min(190, Math.floor(1380 / (set.title.length * 0.6)));
  const textW = set.title.length * size * 0.6;
  const chalkX = W / 2 - textW / 2 + wp * textW;
  const dy = slide * 900;
  return (
    <>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const start = (2.2 + k * 0.5) * s;
        const t = beat - start;
        if (t < 0) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        // rise to peeking (head over the edge), pause, then up to full height
        const up1 = Math.min(1, t / 0.5);
        const up2 = Math.min(1, Math.max(0, (t - 0.9) / 0.7));
        const footY = HIDE_FOOT - 100 * smooth(up1) - (HIDE_FOOT - 100 - REST_FOOT) * (up2 > 0 && up2 < 1 ? backOut(up2) : up2);
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (up2 < 1) m = REST;
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "stand"], [start + 0.9, "wave"], [(4.8 + k * 0.2) * s, "action"], [(6 + k * 0.2) * s, "wave"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Actor upper={u} look={look} x={x} footY={footY} height={CAST_H} m={m} rot={te < 0 && up2 >= 1 ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={BOARD_TOP - 30} t={t - 0.9} color={L.color} size={220} />
            <Sparkle x={x} y={REST_FOOT - 385} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `0 ${dy}px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
          <rect x={BOARD_X - 24} y={BOARD_TOP - 24 + (1 - rise) * 40} width={BOARD_W + 48} height={BOARD_H} rx={26} fill={frame} stroke="#FFFFFF" strokeWidth={8} />
          <rect x={BOARD_X} y={BOARD_TOP + (1 - rise) * 40} width={BOARD_W} height={BOARD_H - 30} rx={12} fill={green} />
          <rect x={BOARD_X} y={BOARD_TOP + (1 - rise) * 40} width={BOARD_W} height={BOARD_H - 30} rx={12} fill="#FFFFFF" opacity={0.06} />
          {/* faint old chalk smudges */}
          <ellipse cx={BOARD_X + 300} cy={BOARD_TOP + 200} rx={220} ry={50} fill="#FFFFFF" opacity={0.05} />
          <ellipse cx={BOARD_X + 1100} cy={BOARD_TOP + 440} rx={280} ry={60} fill="#FFFFFF" opacity={0.05} />
          {/* the ledge with chalk and a duster */}
          <rect x={BOARD_X - 10} y={BOARD_TOP + 640} width={BOARD_W + 20} height={22} rx={10} fill={lighten(frame, 0.2)} />
          <rect x={BOARD_X + 120} y={BOARD_TOP + 622} width={60} height={20} rx={9} fill="#FFFFFF" />
          <rect x={BOARD_X + 195} y={BOARD_TOP + 626} width={44} height={16} rx={8} fill="#FFD6E0" />
          <rect x={BOARD_X + BOARD_W - 300} y={BOARD_TOP + 606} width={130} height={38} rx={10} fill="#7B8BD6" stroke="#FFFFFF" strokeWidth={4} />
          <rect x={BOARD_X + BOARD_W - 300} y={BOARD_TOP + 606} width={130} height={14} rx={7} fill="#F6C445" />
          {/* wavy underline and a doodled star, drawn after the title */}
          {wp > 0.95 ? (
            <g fill="none" stroke="#FFE08A" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" opacity={0.9}>
              <path pathLength={1} strokeDasharray={`${smooth((beat - (write0 + writeT)) / 0.5)} 2`} d={`M ${W / 2 - textW / 2} ${TEXT_Y + size * 0.62} q ${textW * 0.125} -24 ${textW * 0.25} 0 t ${textW * 0.25} 0 t ${textW * 0.25} 0 t ${textW * 0.25} 0`} />
              <path pathLength={1} strokeDasharray={`${smooth((beat - (write0 + writeT + 0.3)) / 0.4)} 2`} stroke="#FFB4C0" d={`M ${W / 2 + textW / 2 + 40} ${TEXT_Y - size * 0.4} l 14 34 l 36 3 l -28 24 l 10 36 l -32 -20 l -32 20 l 10 -36 l -28 -24 l 36 -3 Z`} />
            </g>
          ) : null}
        </svg>
        {/* the title, written by chalk: revealed from the left */}
        <div style={{ position: "absolute", left: 0, width: W, top: TEXT_Y - size * 0.6 + (1 - rise) * 40, textAlign: "center", whiteSpace: "nowrap", clipPath: `inset(-20px ${(1 - wp) * 100}% -20px 0)`, transform: "rotate(-1.5deg)" }}>
          {set.title.split("").map((ch, i) => (
            <span key={i} style={{ fontSize: size, ...outlineText(set.font.family, "#000000", lighten(letters[(i * 5) % 26].color, 0.62), size * 0.03), WebkitTextStroke: `${size * 0.02}px rgba(255,255,255,0.9)`, textShadow: "0 0 6px rgba(255,255,255,0.5)", whiteSpace: "pre" }}>
              {ch}
            </span>
          ))}
        </div>
        {/* the stick of chalk with a bit of dust */}
        {wp > 0 && wp < 1 ? (
          <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            {Array.from({ length: 6 }, (_, i) => {
              const p = ((beat * 3 + i / 6) % 1 + 1) % 1;
              return <circle key={i} cx={chalkX - p * 50 + (i % 2) * 10} cy={TEXT_Y + size * 0.3 + p * 40 + (i % 3) * 8} r={5 * (1 - p) + 2} fill="#FFFFFF" opacity={0.6 * (1 - p)} />;
            })}
            <g transform={`translate(${chalkX} ${TEXT_Y + size * 0.15 + Math.sin(beat * 14) * 10}) rotate(35)`}>
              <rect x={-14} y={-90} width={28} height={92} rx={9} fill="#FFFFFF" stroke="#E4E4E4" strokeWidth={3} />
              <rect x={-14} y={-90} width={28} height={22} rx={9} fill={rgba("#FF8FB1", 1)} />
            </g>
          </svg>
        ) : null}
      </div>
    </>
  );
};
