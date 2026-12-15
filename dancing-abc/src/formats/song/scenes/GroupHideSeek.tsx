// Group line, "hide and seek" style: a row of bushes pops up with a letter hiding behind each one; in turn, A first, each
// letter peeks out over its bush and ducks back, then all of them jump out together in front of the bushes, wave and dance.
// As the line ends they spring away and the bushes sink. At most 9 letters a row; more are two or three rows.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_ROW = 9;
const FEET = [[FOOT_Y - 20], [650, FOOT_Y - 20], [470, 720, FOOT_Y - 20]];
const PEEK_T = 1.0; // beats a peek lasts
const JUMP_T = 0.9; // beats the jump out lasts

const Bush: React.FC<{ x: number; foot: number; w: number; h: number; scale: number; tone: number }> = ({ x, foot, w, h, scale, tone }) => {
  const green = ["#4FAE5A", "#5DBB63", "#46A052"][tone % 3];
  return (
    <svg width={w * 1.2} height={h * 1.2} viewBox="0 0 120 100" style={{ position: "absolute", left: x - w * 0.6, top: foot - h * 1.1, scale, transformOrigin: "50% 100%", overflow: "visible" }}>
      <path d="M 6 92 Q -4 58 22 50 Q 18 24 46 24 Q 60 4 80 24 Q 108 20 104 50 Q 124 62 112 92 Z" fill={green} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      <circle cx={34} cy={62} r={7} fill="#7BD07F" />
      <circle cx={70} cy={42} r={7} fill="#7BD07F" />
      <circle cx={88} cy={70} r={7} fill="#7BD07F" />
      <circle cx={52} cy={78} r={6} fill="#E85D75" />
      <circle cx={96} cy={52} r={6} fill="#E85D75" />
    </svg>
  );
};

export const GroupHideSeek: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const { ids, beats: len } = shot;
  const n = ids.length;
  const sizes = rowSizes(n, PER_ROW);
  const places = rowPlaces(n, PER_ROW);
  const feet = FEET[Math.min(sizes.length, 3) - 1];
  const most = Math.max(...sizes);
  const gap = Math.min(250, 1700 / most);
  const h = Math.min(sizes.length === 1 ? 270 : 200, gap * 1.3);
  const bushH = h * 0.5;
  const exitAt = len - 1.5;
  // the peeks come one after another, as fast as the line allows, then the jump out on the next beat
  const step = Math.max(0.25, Math.min(0.7, (len * 0.45) / Math.max(1, n)));
  const jumpAt = Math.max(2, Math.ceil(0.6 + (n - 1) * step + PEEK_T));
  const dance: Sched = [[-9, "jump"]];
  for (let j = 0; j < 40; j++) dance.push([jumpAt + JUMP_T + 1 + j * 2, DANCE[j % DANCE.length]]);
  const bushIn = popIn(c + 0.4, 0.5) * (1 - smooth((c - exitAt - 0.2) / 0.6));
  const state = (k: number) => {
    const p = places[k];
    const x = W / 2 + (p.col - (p.per - 1) / 2) * gap;
    const foot = feet[p.row];
    const u = (c - jumpAt - k * 0.03) / JUMP_T;
    const peekU = (c - 0.6 - k * step) / PEEK_T;
    // how much of the letter is above the bush line while hiding (0 = none)
    const peek = peekU > 0 && peekU < 1 ? 0.92 * Math.sin(Math.PI * peekU) ** 0.7 : 0;
    return { x, foot, u, peek, front: u >= 0.5, p };
  };
  const letterAt = (k: number, front: boolean) => {
    const { x, foot, u, peek, front: isFront, p } = state(k);
    if (isFront !== front) return null;
    const L = letters[ids[k]];
    const te = c - exitAt - k * 0.04;
    let m: Motion;
    let look: Look;
    let fy: number;
    if (te >= 0) {
      m = leave(te, 150);
      look = still("jump");
      fy = foot + 18;
    } else if (u < 1) {
      // the jump: up from behind the bush, over it, down in front
      const lift = u > 0 ? Math.sin(Math.PI * clamp01(u)) : 0;
      m = { ...REST, h: h * 0.2 + h * 0.62 * lift };
      look = still(u > 0 ? "jump" : "stand");
      fy = u > 0 ? foot + 18 * smooth(u) : foot + h * (1 - peek);
      if (u <= 0) m = { ...REST, h: 0 };
    } else {
      m = idle(c + k * 0.15, 6);
      look = poseAt(dance, c);
      fy = foot + 18;
    }
    return (
      <React.Fragment key={L.upper}>
        {front ? <Puff x={x} y={foot + 18} t={c - jumpAt - JUMP_T - k * 0.03} spread={h * 0.5} /> : null}
        <Actor upper={L.upper} look={look} x={x} footY={fy} height={h} m={m} rot={u < 1 ? 0 : Math.sin(c * Math.PI * 0.5 + p.col * 0.6) * 3} />
        <Sparkle x={x} y={foot - 120 - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />
      </React.Fragment>
    );
  };
  // each row is clipped at its bush line while its letters are still hiding
  return (
    <>
      {sizes.map((_, r) => (
        <div key={`c${r}`} style={{ position: "absolute", left: 0, top: 0, width: W, height: feet[r] + 6, overflow: "hidden" }}>
          {ids.map((_, k) => (places[k].row === r ? letterAt(k, false) : null))}
        </div>
      ))}
      {ids.map((i, k) => {
        const { x, foot } = state(k);
        return <Bush key={`b${i}`} x={x} foot={foot + 14} w={gap * 0.95} h={bushH * 1.1} scale={bushIn} tone={k + places[k].row} />;
      })}
      {ids.map((_, k) => letterAt(k, true))}
    </>
  );
};
