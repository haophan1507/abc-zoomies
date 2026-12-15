// Group line, "row boat" style: waves roll across the bottom of the screen and one long wooden boat with a pennant on its
// bow slides in from the left, rocking on the water; all the letters sit in it in a row with their feet at the rim, A at the stern. Then the whole
// crew rows together: on every second beat every letter leans back and pulls, then leans forward again, the oars sweep
// in time, and a ring of ripples spreads where each blade bites the water. Every four beats a little smiling fish leaps
// out of the sea in front of the bow and dives back with a splash. As the line ends the boat sails off to the right.
// Up to 9 letters a boat (spaced so none overlaps), two boats up to 18, then in turns (a short line shows only the first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, popIn, smooth, type Motion } from "../../../kit/motion";
import { still, type Look } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { rowSizes } from "./rowSplit";

const PER_BOAT = 9;
const MAX_TURN = 18;
const MIN_TURN = 6;
const WY = 830; // the water line of a single boat
const BACK_WY = 615; // and of two boats, one behind the other
const FRONT_WY = 935;
const IN_T = 1.7;
const OUT_T = 1.6;

/** a wavy strip from the top line down to the bottom of the screen */
const wave = (base: number, amp: number, period: number, phase: number) => {
  let d = `M -40 1100 L -40 ${base}`;
  for (let x = -40; x <= W + 60; x += 24) d += ` L ${x} ${(base + amp * Math.sin(((x / period) * 2 + phase) * Math.PI)).toFixed(1)}`;
  return `${d} L ${W + 60} 1100 Z`;
};

const Fish: React.FC<{ x: number; y: number; rot: number }> = ({ x, y, rot }) => (
  <svg width={110} height={70} viewBox="0 0 110 70" style={{ position: "absolute", left: x - 55, top: y - 35, rotate: `${rot}deg`, overflow: "visible" }}>
    <path d="M 8 35 Q 0 12 22 18 L 30 35 L 22 52 Q 0 58 8 35 Z" fill="#FFB36B" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
    <ellipse cx={62} cy={35} rx={42} ry={26} fill="#FF9A5A" stroke="#FFFFFF" strokeWidth={5} />
    <ellipse cx={62} cy={44} rx={32} ry={12} fill="#FFE0BD" />
    <ellipse cx={52} cy={24} rx={16} ry={6} fill="#FFFFFF" opacity={0.5} />
    <circle cx={84} cy={30} r={7} fill="#FFFFFF" />
    <circle cx={86} cy={30} r={4} fill="#4A3A5A" />
    <path d="M 84 46 Q 94 50 100 44" fill="none" stroke="#4A3A5A" strokeWidth={3.5} strokeLinecap="round" />
  </svg>
);

const Crew: React.FC<{ ids: number[]; c: number; len: number; wy: number; fish: boolean }> = ({ ids, c, len, wy, fish }) => {
  const { letters } = useSet();
  const n = ids.length;
  const gap = Math.min(230, 1560 / n);
  const h = Math.min(230, gap * 0.95); // neighbours do not overlap
  const Lb = Math.min(1700, n * gap + 220);
  const exitAt = len - OUT_T - 0.2;
  const inU = smooth((c + 0.3) / IN_T);
  const outU = smooth((c - exitAt) / OUT_T);
  const sail = W / 2 + Lb / 2 + 260;
  const bx = W / 2 - sail * (1 - inU) + sail * outU;
  const rock = (2.6 * Math.sin((2 * Math.PI * c) / 4) + 1.2 * Math.sin(c * 2.3)) * (1 - 0.4 * (inU < 1 ? 1 : 0)); // degrees
  const bob = 9 * Math.sin((2 * Math.PI * c) / 2 + 0.5);
  const th = (rock * Math.PI) / 180;
  const pivot = { x: bx, y: wy };
  const rowing = smooth((c - 1.2) / 1.0) * (1 - smooth((c - exitAt + 0.2) / 0.5));
  // map a point in the boat's own frame (x along the boat, y up is negative) to the screen
  const at = (lx: number, ly: number) => ({ x: pivot.x + lx * Math.cos(th) - ly * Math.sin(th), y: pivot.y + bob + lx * Math.sin(th) + ly * Math.cos(th) });
  const trim = letters[ids[Math.floor(n / 2)]].color;
  // the stroke: lean back on the beat, forward half a beat..: period 2 beats
  const stroke = Math.sin(Math.PI * (c - 0.5)); // +1 = leaning forward, -1 = leaning back
  const oarPhi = (-12 + 30 * stroke * rowing) * (Math.PI / 180); // from the vertical, positive = tip towards the bow
  const oarL = h * 1.25;
  const oars = Array.from({ length: Math.ceil(n / 2) }, (_, q) => {
    const lx = -Lb / 2 + 130 + q * 2 * gap + gap * 0.5;
    return lx;
  }).filter((lx) => lx < Lb / 2 - 60);
  // a fish leaps in front of the bow every four beats
  const fp = (((c - 1.5) % 4) + 4) % 4 / 1.6; // 0..1 during the leap
  const fishOn = fish && c > 1.5 && c < exitAt - 0.5 && fp < 1;
  const fishX = bx + Lb / 2 + 150 + fp * 260;
  const fishY = wy + 70 - 230 * Math.sin(Math.PI * fp);
  const fishRot = -Math.cos(Math.PI * fp) * 55 * -1;
  const waterIn = smooth((c + 0.3) / 0.8) * (1 - smooth((c - exitAt - OUT_T * 0.6) / 0.8));
  const sway = Math.sin(c * Math.PI * 2) * 6;
  return (
    <>
      {/* the sea behind the boat */}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: waterIn }}>
        <path d={wave(wy - 25, 9, 520, -c * 0.35)} fill="#A9DDF7" />
        <path d={wave(wy, 11, 430, c * 0.4 + 0.6)} fill="#7BC4EE" />
      </svg>
      {fishOn ? <Fish x={fishX} y={fishY} rot={fishRot} /> : null}
      {/* the boat's inside */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, rotate: `${rock}deg`, transformOrigin: `${pivot.x}px ${pivot.y}px`, translate: `0 ${bob}px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <path d={`M ${pivot.x - Lb / 2 + 20} ${wy - 108} L ${pivot.x + Lb / 2 - 10} ${wy - 108} L ${pivot.x + Lb / 2 - 40} ${wy - 70} L ${pivot.x - Lb / 2 + 50} ${wy - 70} Z`} fill="#B5683A" />
          {/* the bow's pennant */}
          <line x1={pivot.x + Lb / 2 + 55} y1={wy - 130} x2={pivot.x + Lb / 2 + 55} y2={wy - 290} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" />
          <path d={`M ${pivot.x + Lb / 2 + 55} ${wy - 290} Q ${pivot.x + Lb / 2 + 100} ${wy - 305 + sway} ${pivot.x + Lb / 2 + 150} ${wy - 280} Q ${pivot.x + Lb / 2 + 100} ${wy - 262 - sway} ${pivot.x + Lb / 2 + 55} ${wy - 250} Z`} fill={trim} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
        </svg>
      </div>
      {ids.map((i, k) => {
        const L = letters[i];
        const lx = -Lb / 2 + 110 + k * gap + (Lb - 220 - (n - 1) * gap) / 2;
        const p = at(lx, -104);
        const m: Motion = { ...idle(c + k * 0.12, 0), scale: popIn(c + 0.5 - k * 0.04, 0.4) };
        const lean = (-3 + 6 * stroke) * rowing + (1 - rowing) * Math.sin(c * Math.PI * 2 + k) * 2;
        const look: Look = rowing > 0.3 && stroke < 0.15 ? still("lean") : still(rowing > 0.3 ? "stand" : "wave");
        return <Actor key={L.upper} upper={L.upper} look={look} x={p.x} footY={p.y} height={h} m={m} rot={rock + lean} />;
      })}
      {/* the boat's side, in front of the letters' feet */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, rotate: `${rock}deg`, transformOrigin: `${pivot.x}px ${pivot.y}px`, translate: `0 ${bob}px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            <linearGradient id="hullGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFB782" />
              <stop offset="1" stopColor="#E8834E" />
            </linearGradient>
          </defs>
          <path
            d={`M ${pivot.x - Lb / 2} ${wy - 108} L ${pivot.x + Lb / 2} ${wy - 108} Q ${pivot.x + Lb / 2 + 70} ${wy - 116} ${pivot.x + Lb / 2 + 100} ${wy - 160} Q ${pivot.x + Lb / 2 + 70} ${wy - 20} ${pivot.x + Lb / 2 - 70} ${wy + 50} L ${pivot.x - Lb / 2 + 90} ${wy + 50} Q ${pivot.x - Lb / 2 + 10} ${wy} ${pivot.x - Lb / 2} ${wy - 108} Z`}
            fill="url(#hullGrad)"
            stroke="#FFFFFF"
            strokeWidth={8}
            strokeLinejoin="round"
          />
          <path d={`M ${pivot.x - Lb / 2 + 4} ${wy - 108} L ${pivot.x + Lb / 2 + 2} ${wy - 108} L ${pivot.x + Lb / 2 - 6} ${wy - 80} L ${pivot.x - Lb / 2 + 12} ${wy - 80} Z`} fill={trim} />
          <path d={`M ${pivot.x - Lb / 2 + 40} ${wy - 52} L ${pivot.x + Lb / 2 - 30} ${wy - 52}`} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.6} strokeDasharray="60 26" />
          <path d={`M ${pivot.x - Lb / 2 + 60} ${wy - 98} L ${pivot.x + Lb / 2 - 200} ${wy - 98}`} stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.55} />
          {oars.map((lx, q) => {
            const px = pivot.x + lx;
            const py = wy - 104;
            const tipX = px + oarL * Math.sin(oarPhi);
            const tipY = py + oarL * Math.cos(oarPhi) * 0.78 + 6;
            const hx = px - oarL * 0.28 * Math.sin(oarPhi);
            const hy = py - oarL * 0.28 * Math.cos(oarPhi) * 0.78;
            const ripple = clamp01(0.5 + 0.5 * stroke) * rowing;
            return (
              <g key={q}>
                <line x1={hx} y1={hy} x2={tipX} y2={tipY} stroke="#FFFFFF" strokeWidth={15} strokeLinecap="round" />
                <line x1={hx} y1={hy} x2={tipX} y2={tipY} stroke="#C98A56" strokeWidth={8} strokeLinecap="round" />
                <ellipse cx={tipX} cy={tipY} rx={14} ry={32} transform={`rotate(${(-oarPhi * 180) / Math.PI} ${tipX} ${tipY})`} fill={trim} stroke="#FFFFFF" strokeWidth={5} />
                {rowing > 0.05 ? <ellipse cx={tipX} cy={wy + 52} rx={20 + 40 * ripple} ry={6 + 9 * ripple} fill="none" stroke="#FFFFFF" strokeWidth={4} opacity={0.8 * (1 - ripple) * rowing} /> : null}
              </g>
            );
          })}
        </svg>
      </div>
      {/* the sea in front of the boat */}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: waterIn }}>
        <path d={wave(wy + 38, 12, 380, -c * 0.5 + 1.1)} fill="rgba(87,180,232,0.92)" />
        <path d={wave(wy + 62, 10, 600, c * 0.3 + 2)} fill="rgba(60,150,214,0.95)" />
      </svg>
      {fishOn && fp > 0.7 ? <Sparkle x={fishX} y={wy + 60} t={(fp - 0.7) * 1.6 * 0.6} color="#8FDCF8" size={140} /> : null}
    </>
  );
};

export const GroupRowBoat: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_TURN), Math.floor(len / MIN_TURN)));
  const per = Math.min(MAX_TURN, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  const k = Math.min(turns - 1, Math.floor(t / turnLen));
  const crew = ids.slice(k * per, (k + 1) * per);
  const c = t - k * turnLen;
  // a crew of more than 9 sits in two boats, one behind the other
  const sizes = rowSizes(crew.length, PER_BOAT);
  if (sizes.length === 1) return <Crew key={k} ids={crew} c={c} len={turnLen} wy={WY} fish />;
  const back = crew.slice(0, sizes[0]);
  const front = crew.slice(sizes[0]);
  return (
    <React.Fragment key={k}>
      <Crew ids={back} c={c - 0.25} len={turnLen} wy={BACK_WY} fish={false} />
      <Crew ids={front} c={c} len={turnLen} wy={FRONT_WY} fish />
    </React.Fragment>
  );
};
