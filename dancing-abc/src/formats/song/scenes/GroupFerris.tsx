// Group line, "ferris" style: a big wheel rises in the middle, the letters pop into its little cars one after another,
// and the wheel turns slowly; each letter waves and hops as its car passes the bottom, one on every step of the beat.
// As the line ends they spring away and the wheel sinks. At most 12 ride at once: a bigger group rides in turns
// (a short line shows only the first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";

const MAX_RIDE = 12;
const MIN_TURN = 8; // beats a turn needs at least
const CX = W / 2;
const CY = 560; // hub: low enough that the top car stays below the letter strip
const HOP_T = 0.9;

const Wheel: React.FC<{ ids: number[]; c: number; len: number }> = ({ ids, c, len }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const n = ids.length;
  const R = n <= 6 ? 280 : 300;
  const h = n <= 4 ? 175 : n <= 8 ? 155 : 130;
  const carW = h * 0.95;
  const carH = h * 0.42;
  // a car reaches the bottom every `step` beats, so the bottom hops land on the beat
  const step = n <= 6 ? 4 : 2;
  const boardAt = (k: number) => 0.7 + k * 0.18;
  const spinFrom = boardAt(n - 1) + 0.6;
  const spin = Math.max(0, c - spinFrom) / step; // cars passed by the bottom so far
  const exitAt = len - 1.5;
  const rise = popIn(c, 0.6) * (1 - smooth((c - (len - 0.8)) / 0.6));
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(spinFrom / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  // car k starts at the bottom-left of the wheel's turn, the next ones further round: the first one comes to the bottom first
  const angle = (k: number) => Math.PI / 2 + ((k - spin) / n) * 2 * Math.PI + Math.PI / n;
  const wheelTurn = (-spin / n) * 360;
  if (rise <= 0.01) return null;
  return (
    <>
      {/* the stand and the wheel, rising from the floor */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: `1 ${rise}`, transformOrigin: `${CX}px ${FOOT_Y}px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <path d={`M ${CX - 260} ${FOOT_Y} L ${CX} ${CY} L ${CX + 260} ${FOOT_Y}`} fill="none" stroke="#FFFFFF" strokeWidth={26} strokeLinejoin="round" strokeLinecap="round" />
          <g transform={`rotate(${wheelTurn} ${CX} ${CY})`}>
            <circle cx={CX} cy={CY} r={R} fill="none" stroke="#FFFFFF" strokeWidth={16} />
            <circle cx={CX} cy={CY} r={R * 0.82} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={8} />
            {Array.from({ length: n * (n <= 4 ? 2 : 1) }, (_, k) => {
              const a = (k / (n * (n <= 4 ? 2 : 1))) * 2 * Math.PI;
              return <line key={k} x1={CX} y1={CY} x2={CX + R * Math.cos(a)} y2={CY + R * Math.sin(a)} stroke="rgba(255,255,255,0.75)" strokeWidth={8} />;
            })}
          </g>
          <circle cx={CX} cy={CY} r={34} fill={set.palette.goodbye} stroke="#FFFFFF" strokeWidth={10} />
        </svg>
      </div>
      {ids
        .map((i, k) => ({ i, k, a: angle(k) }))
        .map(({ i, k, a }) => {
          const L = letters[i];
          const px = CX + R * Math.cos(a);
          const py = CY + R * Math.sin(a) - (1 - rise) * (CY + R * Math.sin(a) - FOOT_Y);
          // the car hangs from its pin, swinging a little
          const swing = Math.sin(c * Math.PI + k) * 4;
          const floor = py + 22 + carH * 0.75;
          const t = c - boardAt(k);
          const te = c - exitAt - k * 0.05;
          // the bottom hop: car k is at the bottom after k, k + n, … cars have passed, plus half a car
          const pass = c >= spinFrom ? spinFrom + (k + 0.5 + n * Math.round((spin - k - 0.5) / n)) * step : Infinity;
          const u = (c - pass) / HOP_T;
          const hop = u > 0 && u < 1 && te < 0 ? Math.sin(Math.PI * u) : 0;
          let m: Motion;
          let look: Look;
          if (te >= 0) {
            m = leave(te, 140);
            look = still("jump");
          } else if (t < 0) {
            m = { ...idle(c, 0), scale: 0 };
            look = still("jump");
          } else {
            m = idle(c + k * 0.25, 5);
            m = { ...m, h: m.h + 70 * hop, scale: Math.min(1, popIn(t, 0.4)) };
            look = hop > 0.05 ? still("wave") : t < 0.8 ? still("jump") : poseAt(sched, c);
          }
          return (
            <React.Fragment key={L.upper}>
              <div style={{ position: "absolute", left: px - 4, top: py, width: 8, height: 26, background: "#FFFFFF", rotate: `${swing}deg`, transformOrigin: "50% 0" }} />
              <Actor upper={L.upper} look={look} x={px} footY={floor} height={h} m={m} rot={swing * 0.5} />
              <div
                style={{
                  position: "absolute",
                  left: px - carW / 2,
                  top: py + 22,
                  width: carW,
                  height: carH,
                  borderRadius: `8px 8px ${carH * 0.6}px ${carH * 0.6}px`,
                  background: `linear-gradient(180deg, ${lighten(L.color, 0.25)}, ${L.color})`,
                  border: "6px solid #FFFFFF",
                  boxShadow: `0 6px 0 ${rgba(ink, 0.12)}`,
                  rotate: `${swing}deg`,
                  transformOrigin: "50% -22px",
                  scale: clamp01(rise * 1.2),
                }}
              />
              <Sparkle x={px} y={floor - h * 0.6} t={t - 0.05} color={L.color} size={h * 0.7} />
              <Sparkle x={px} y={floor - 120 - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />
            </React.Fragment>
          );
        })}
    </>
  );
};

export const GroupFerris: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_RIDE), Math.floor(len / MIN_TURN)));
  const per = Math.min(MAX_RIDE, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  const k = Math.min(turns - 1, Math.floor(t / turnLen));
  return <Wheel key={k} ids={ids.slice(k * per, (k + 1) * per)} c={t - k * turnLen} len={turnLen} />;
};
