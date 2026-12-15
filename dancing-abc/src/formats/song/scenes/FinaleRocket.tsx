// Last line of the song, "rocket" style: one huge round-nosed rocket stands on the pad filling the middle of the screen and
// all 26 letters drop onto its three ledges (8 in the top row, 9 and 9 below). They jump and dance; then the rocket shakes,
// crouches with a squash, and blasts off with a long flame, leaving three fat clouds of smoke on the pad that roll out
// sideways and fade. The letters wave from their ledges as it shoots out of the top of the frame; the goodbye pops in the
// emptied sky. The launch time follows the goodbye cue (a short shot launches as soon as the letters have landed).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { backOut, clamp01, drop, DROP_TOTAL, FALL, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const ROWS = [8, 9, 9];
const FEET = [610, 800, 985];
const GAP = [150, 160, 168];
const STEP = 0.035;
const CX = W / 2;
const TIP = 50;
const BASE = 1010;
/** half width of the rocket at height y: a fat round-nosed bullet */
const hw = (y: number) => {
  const u = clamp01((y - TIP) / (BASE - TIP));
  return 770 * Math.pow(1 - Math.pow(1 - u, 2), 0.8);
};
const body = (() => {
  const pts: string[] = [];
  for (let y = TIP; y <= BASE; y += 20) pts.push(`${(CX + hw(y)).toFixed(0)},${y}`);
  for (let y = BASE; y >= TIP; y -= 20) pts.push(`${(CX - hw(y)).toFixed(0)},${y}`);
  return `M${pts.join("L")}Z`;
})();

export const FinaleRocket: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const launchAt = Math.max(2.3, bye - 1.8);
  const crouch = launchAt - 0.35;
  const fly = c - launchAt;
  const rise = fly > 0 ? 1350 * Math.pow(clamp01(fly / 1.9), 2.2) : 0;
  const squash = c > crouch && fly < 0 ? Math.sin(((c - crouch) / 0.35) * Math.PI * 0.5) : fly > 0 ? Math.max(0, 1 - fly / 0.25) : 0;
  const shake = c > launchAt - 1.1 && fly < 0.4 ? Math.sin(c * 42) * 4 * smooth((c - launchAt + 1.1) / 0.5) : 0;
  const sched: Sched = [[-9, "jump"], [0.8, "stand"]];
  for (let b = 2, j = 0; b < launchAt - 0.9; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  sched.push([launchAt - 0.9, "jump"], [launchAt + 0.25, "wave"]);
  const flame = fly > -0.3 ? Math.min(1, (fly + 0.3) / 0.4) : 0;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `${shake}px ${-rise}px`, transformOrigin: `${CX}px ${BASE}px`, scale: `${1 + 0.03 * squash} ${1 - 0.05 * squash}` }}>
        {/* flame, behind the body */}
        <svg width={W} height={1700} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {flame > 0 ? [-1, 0, 1].map((k) => {
            const fl = (260 + 110 * Math.sin(c * 30 + k) * 0.4) * flame * (1 + Math.min(1, fly / 1.2) * 1.4);
            return (
              <g key={k} transform={`translate(${CX + k * 300} ${BASE - 10})`}>
                <path d={`M -110 0 Q -140 ${fl * 0.5} 0 ${fl} Q 140 ${fl * 0.5} 110 0 Z`} fill="#FF9D3C" stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
                <path d={`M -64 0 Q -80 ${fl * 0.4} 0 ${fl * 0.65} Q 80 ${fl * 0.4} 64 0 Z`} fill="#FFE066" />
              </g>
            );
          }) : null}
          {/* fins */}
          <path d={`M ${CX - 640} 760 Q ${CX - 900} 880 ${CX - 900} 1040 L ${CX - 560} 1010 Z`} fill="#E5513D" stroke="#FFFFFF" strokeWidth={9} strokeLinejoin="round" />
          <path d={`M ${CX + 640} 760 Q ${CX + 900} 880 ${CX + 900} 1040 L ${CX + 560} 1010 Z`} fill="#E5513D" stroke="#FFFFFF" strokeWidth={9} strokeLinejoin="round" />
          <path d={body} fill="#F4F7FF" stroke="#FFFFFF" strokeWidth={10} strokeLinejoin="round" />
          {/* a stripe band, a nose cap and shading */}
          <clipPath id="rk-body"><path d={body} /></clipPath>
          <g clipPath="url(#rk-body)">
            <rect x={0} y={0} width={W} height={150} fill="#E5513D" />
            <rect x={0} y={150} width={W} height={26} fill="#F6C445" />
            <rect x={0} y={1000 - 26} width={W} height={46} fill="#4BA3E3" />
            <rect x={CX - 800} y={0} width={250} height={1100} fill="#B8C8F0" opacity={0.35} />
            <rect x={CX + 560} y={0} width={250} height={1100} fill="#B8C8F0" opacity={0.45} />
            <ellipse cx={CX - 250} cy={240} rx={90} ry={26} fill="#FFFFFF" opacity={0.7} transform={`rotate(-18 ${CX - 250} 240)`} />
            {/* the round window up in the nose, with a smile of a face looking out */}
            <circle cx={CX} cy={290} r={78} fill="#7CC8FF" stroke="#FFFFFF" strokeWidth={10} />
            <circle cx={CX - 22} cy={270} r={16} fill="#FFFFFF" opacity={0.7} />
          </g>
          {/* the ledges under each row */}
          {FEET.map((y, r) => (
            <rect key={r} x={CX - (ROWS[r] * GAP[r]) / 2 - 20} y={y - 6} width={ROWS[r] * GAP[r] + 40} height={26} rx={13} fill="#C9D3EA" stroke="#FFFFFF" strokeWidth={6} />
          ))}
        </svg>
        {IDS.map((i) => {
          const r = i < 8 ? 0 : i < 17 ? 1 : 2;
          const k = i - (r === 0 ? 0 : r === 1 ? 8 : 17);
          const L = letters[i];
          const x = CX + (k - (ROWS[r] - 1) / 2) * GAP[r];
          const foot = FEET[r];
          const h = 158 + r * 12;
          const t = c - 0.1 - i * STEP;
          if (t < 0) return null;
          let m: Motion;
          let look: Look;
          if (t < DROP_TOTAL) {
            m = drop(t, 700);
            look = still(t < FALL ? "jump" : "stand");
          } else {
            m = idle(c + i * 0.12, 6);
            look = poseAt(sched, c);
          }
          return (
            <React.Fragment key={L.upper}>
              <Puff x={x} y={foot} t={t - FALL} spread={h * 0.5} />
              <Actor upper={L.upper} look={look} x={x} footY={foot} height={h} m={m} rot={fly > 0 ? Math.sin(c * 9 + i) * 2 : Math.sin(c * Math.PI * 0.5 + i * 0.6) * 3} />
            </React.Fragment>
          );
        })}
      </div>
      {/* smoke on the pad: three fat clouds rolling out to each side */}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {fly > -0.1
          ? [0, 1, 2, 3, 4, 5].map((k) => {
              const side = k % 2 ? 1 : -1;
              const j = Math.floor(k / 2);
              const u = clamp01((fly + 0.1) / 2.6);
              const e = backOut(clamp01(u * 1.6));
              const x = CX + side * (140 + j * 150 + e * (260 + j * 190));
              const r = (80 + j * 22) * (0.5 + 0.9 * e);
              return <ellipse key={k} cx={x} cy={BASE - 30 - r * 0.2 - u * 30} rx={r * 1.3} ry={r} fill="#FFFFFF" stroke={rgba(ink, 0.1)} strokeWidth={4} opacity={0.95 * (1 - smooth((u - 0.45) / 0.55))} />;
            })
          : null}
      </svg>
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
