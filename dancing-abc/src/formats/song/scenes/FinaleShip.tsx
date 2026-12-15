// Last line of the song, "ship" style: a white cruise ship with three stepped decks and two funnels rises out of the sea
// beside a little wooden pier (a seagull sits on its post); the 26 letters pop onto the decks (7 on top, 9 in the middle,
// 10 on the main deck) and wave, the ship rocks gently on the waves and the funnels puff. On the goodbye cue the ship toots
// (two big smoke rings), the seagull takes off, and the ship sails away to the right, bow lifting, leaving a foamy wake,
// and the goodbye stays over the empty sea. The sea is drawn in front of the hull so the ship floats on it.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { backOut, clamp01, grow, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const CX = W / 2;
const ROWS = [7, 9, 10];
const FEET = [605, 755, 905];
const GAP = 160;
const OUT_T = 3.2; // beats the ship takes to sail out
const SEA_Y = 985;

const wavePath = (c: number, y: number, amp: number, k: number, speed: number) => {
  const pts: string[] = [];
  for (let x = -40; x <= W + 40; x += 40) pts.push(`${x},${(y + Math.sin(x / 120 + c * speed + k) * amp).toFixed(1)}`);
  return `M${pts.join("L")}L${W + 40},1100 L-40,1100Z`;
};

export const FinaleShip: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const leaveAt = Math.max(bye + 1, Math.min(len - OUT_T - 0.2, bye + 8));
  const riseU = clamp01((c + 0.2) / 1.5);
  const out = clamp01((c - leaveAt) / OUT_T);
  const dx = (W + 300) * Math.pow(out, 2.1);
  const y0 = (1 - backOut(riseU)) * 330;
  const roll = (Math.sin(c * 1.2) * 1.5 + out * -2.5 * smooth(out * 3)) * (riseU < 1 ? 0 : 1);
  const bob = Math.sin(c * 2.1) * 6;
  const sched: Sched = [[-9, "stand"], [1.6, "wave"]];
  for (let b = 3.6, j = 0; b < leaveAt - 0.5; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  sched.push([leaveAt - 0.4, "wave"]);
  // the funnels puff a smoke ring on every other beat and two big ones for the toot
  const rings: React.ReactNode[] = [];
  for (let n = Math.max(0, Math.floor((c - 2.4) / 2)); n * 2 <= c; n++) {
    const age = c - n * 2;
    if (age < 0 || age > 2.4) continue;
    const u = age / 2.4;
    [-1, 1].forEach((s) => rings.push(<ellipse key={`${n}${s}`} cx={CX + s * 250 + dx * (1 - u * 0.5) - 40 * u} cy={382 + y0 - 170 * u} rx={(26 + 30 * u)} ry={(12 + 12 * u)} fill="none" stroke="#FFFFFF" strokeWidth={9 * (1 - u * 0.6)} opacity={0.9 * (1 - u * u)} />));
  }
  const toot = (c - leaveAt + 0.5) / 1.2;
  const tootRings = toot > 0 && toot < 1 ? [0, 1].map((k) => <circle key={k} cx={CX - 250 + k * 500 + dx} cy={380 + y0 - 120 * toot - k * 20} r={40 + 70 * toot} fill="#FFFFFF" opacity={0.85 * (1 - toot)} />) : null;
  let idx = 0;
  const people = ROWS.map((n, r) =>
    Array.from({ length: n }, (_, k) => {
      const i = IDS[idx++];
      const L = letters[i];
      const t = c - 1.3 - i * 0.05;
      if (t < 0) return null;
      const m: Motion = t < 0.45 ? grow(t, 0.45) : idle(c + i * 0.13, 7);
      const x = CX + (k - (n - 1) / 2) * GAP;
      return <Actor key={L.upper} upper={L.upper} look={t < 0.45 ? still("jump") : poseAt(sched, c)} x={x} footY={FEET[r]} height={150 + r * 8} m={m} rot={Math.sin(c * Math.PI * 0.5 + i * 0.6) * 3} />;
    }),
  );
  const bird = (c - leaveAt + 0.3) / 2.2;
  return (
    <>
      {/* the pier */}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <rect x={-20} y={925} width={165} height={34} rx={8} fill="#C48A44" stroke="#FFFFFF" strokeWidth={6} />
        <rect x={50} y={870} width={34} height={120} rx={10} fill="#A8723A" stroke="#FFFFFF" strokeWidth={6} />
        <ellipse cx={67} cy={870} rx={22} ry={10} fill="#C48A44" stroke="#FFFFFF" strokeWidth={5} />
        {/* the seagull on the post, until it flies off */}
        {bird < 1 ? (
          <g transform={`translate(${67 + (bird > 0 ? 700 * bird : 0)} ${850 - (bird > 0 ? 420 * Math.sin(bird * 1.6) : 0)}) rotate(${bird > 0 ? -12 : 0})`}>
            <ellipse cx={0} cy={0} rx={30} ry={22} fill="#FFFFFF" stroke="#C8D4E8" strokeWidth={4} />
            <circle cx={22} cy={-18} r={14} fill="#FFFFFF" stroke="#C8D4E8" strokeWidth={4} />
            <path d="M 34 -18 L 52 -14 L 34 -10 Z" fill="#FFB43C" />
            <circle cx={26} cy={-21} r={3.5} fill="#3E3E4E" />
            <path d={bird > 0 ? `M -6 -8 Q -30 ${-40 * Math.sin(c * 16)} -56 -14 Q -30 -6 -6 -2 Z` : "M -20 -4 Q -34 8 -10 14 Z"} fill="#E3EAF7" stroke="#C8D4E8" strokeWidth={4} />
          </g>
        ) : null}
      </svg>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `${dx}px ${y0 + bob}px`, rotate: `${roll}deg`, transformOrigin: `${CX}px 1000px` }}>
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* funnels behind everything */}
          {[-1, 1].map((s) => (
            <g key={s}>
              <rect x={CX + s * 250 - 44} y={380} width={88} height={130} rx={14} fill="#FF7A59" stroke="#FFFFFF" strokeWidth={8} />
              <rect x={CX + s * 250 - 44} y={380} width={88} height={30} rx={12} fill="#3E3E4E" stroke="#FFFFFF" strokeWidth={6} />
              <rect x={CX + s * 250 - 44} y={436} width={88} height={14} fill="#FFFFFF" opacity={0.8} />
            </g>
          ))}
          {/* the three cabin blocks */}
          {[0, 1, 2].map((r) => {
            const half = (ROWS[r] * GAP) / 2 + 20;
            return (
              <g key={r}>
                <rect x={CX - half} y={FEET[r] - 150} width={half * 2} height={158} rx={26} fill="#F7FAFF" stroke="#FFFFFF" strokeWidth={8} />
                <rect x={CX - half + 10} y={FEET[r] - 150} width={half * 2 - 20} height={26} rx={13} fill="#FFE29A" opacity={0.9} />
                {Array.from({ length: ROWS[r] }, (_, k) => <circle key={k} cx={CX + (k - (ROWS[r] - 1) / 2) * GAP + GAP / 2 - 6} cy={FEET[r] - 70} r={20} fill="#A8DCFF" stroke="#FFFFFF" strokeWidth={5} />)}
                <rect x={CX - half - 12} y={FEET[r] + 2} width={half * 2 + 24} height={22} rx={11} fill="#C9A06A" stroke="#FFFFFF" strokeWidth={6} />
              </g>
            );
          })}
        </svg>
        {people.flat()}
        <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* the deck rails over the lowest bit of the feet */}
          {[0, 1, 2].map((r) => {
            const half = (ROWS[r] * GAP) / 2 + 20;
            return <line key={r} x1={CX - half} y1={FEET[r] - 2} x2={CX + half} y2={FEET[r] - 2} stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.9} />;
          })}
          {/* the hull */}
          <path d={`M ${CX - 830} 925 L ${CX + 930} 925 Q ${CX + 840} 1030 ${CX + 700} 1030 L ${CX - 700} 1030 Q ${CX - 790} 1030 ${CX - 830} 925 Z`} fill="#3D5A9E" stroke="#FFFFFF" strokeWidth={9} strokeLinejoin="round" />
          <path d={`M ${CX - 826} 942 L ${CX + 920} 942 L ${CX + 914} 964 L ${CX - 818} 964 Z`} fill="#E5513D" />
          {Array.from({ length: 12 }, (_, k) => <circle key={k} cx={CX - 640 + k * 118} cy={992} r={17} fill="#BFE6FF" stroke="#FFFFFF" strokeWidth={5} />)}
        </svg>
      </div>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {rings}
        {tootRings}
        {/* the wake behind the sailing ship */}
        {out > 0 ? Array.from({ length: 8 }, (_, k) => <circle key={k} cx={CX - 600 + dx - k * 110 - (c * 40) % 60} cy={SEA_Y + 5 + (k % 2) * 12} r={28 - k * 2} fill="#FFFFFF" opacity={0.7 * (1 - k / 9)} />) : null}
        {/* the sea in front of the hull */}
        <path d={wavePath(c, SEA_Y + 6, 10, 0, 1.6)} fill="#6EC6FF" stroke="#FFFFFF" strokeWidth={5} opacity={0.95} />
        <path d={wavePath(c, SEA_Y + 52, 12, 2, -1.3)} fill="#3FA3E8" stroke="#FFFFFF" strokeWidth={4} opacity={0.95} />
        <rect x={0} y={SEA_Y + 70} width={W} height={20} fill={rgba(ink, 0)} />
      </svg>
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
