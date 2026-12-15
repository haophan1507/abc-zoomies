// Last line of the song, "train" style: a little steam train with a smiling engine chuffs in from the left pulling four
// coloured wagons, each full of letters standing two deep (26 in all); the wagons bunch up and bounce as it stops, the
// letters wave and dance, a puff of steam goes up on every beat, the goodbye pops, and the train chuffs off to the right
// (the wagons stretch out behind the engine as it pulls away), leaving the goodbye. Size and timing follow the shot:
// the stop comes after 2.6 beats, the departure a little after the goodbye.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const IN_T = 2.6; // beats the train takes to roll in
const OUT_T = 2.4; // and to roll off
const WAGONS = [3, 3, 3, 2, 2]; // letters per deck of each wagon (13 on the roofs, 13 below)
const WAGON_W = 305;
const WAGON_X = [12, 325, 638, 951, 1264];
const WAGON_COLORS = ["#4BA3E3", "#F6C445", "#6CC070", "#B58AE0", "#FF9D5C"];
const RIM = 905; // top of the low wagon floor: the lower letters stand on it, nothing in front of them
const ENG_RIM = 880; // the engine is drawn from this line
const DECK = 770; // the roof deck, where the upper row stands
const FLOOR = 945; // bottom of the wagons
const ENGINE_X = 1513;
const ES = 0.8; // the engine is a little smaller than the wagons are tall
const LAG = 0.014; // beats each wagon behind the engine runs late: the train stretches while it moves
const PUFF_LIFE = 2.2;

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

export const FinaleTrain: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const leaveAt = Math.max(bye + 1.2, Math.min(len - OUT_T - 0.3, bye + 8));
  const arrive = IN_T - 0.3;
  /** how far the part of the train that runs `lag` beats late is from its resting place */
  const dxAt = (cc: number) => {
    const inU = smooth((cc + 0.3) / IN_T);
    const outU = clamp01((cc - leaveAt) / OUT_T);
    return -(W + 160) * (1 - inU) + (W + 160) * outU * outU;
  };
  const moving = (cc: number) => cc < arrive + 0.3 || cc > leaveAt;
  const sched = (row: number): Sched => {
    const out: Sched = [[-9, "jump"], [arrive + row * 0.2, "wave"]];
    for (let b = arrive + 2 + row * 0.3, j = row; b < leaveAt - 0.5; b += 2, j++) out.push([b, DANCE[j % DANCE.length]]);
    out.push([leaveAt - 0.4, "wave"]);
    return out;
  };
  // the dx of the engine, for the steam: a puff keeps the place where it was let out
  const engineDx = dxAt(c);
  const steam: React.ReactNode[] = [];
  const first = Math.max(0, Math.floor((c - PUFF_LIFE) * 2));
  for (let n = first; n / 2 <= c; n++) {
    const age = c - n / 2;
    if (age < 0 || age > PUFF_LIFE) continue;
    const u = age / PUFF_LIFE;
    const big = n % 2 === 0; // a stronger puff on every whole beat
    const r = (big ? 34 : 24) * (0.5 + 1.1 * smooth(u * 1.4));
    const px = 1807 + dxAt(n / 2) - 50 * u - (moving(n / 2) ? 60 * u : 0);
    const py = 750 - 230 * smooth(u) - 20 * u;
    steam.push(<circle key={n} cx={px} cy={py} r={r} fill="#FFFFFF" opacity={0.92 * (1 - u * u)} stroke={rgba(ink, 0.12)} strokeWidth={3} />);
  }
  // wagons: two decks each, the upper one on the roof, the lower one in the open on the low floor (13 + 13 letters)
  const UP = WAGONS;
  const LOW = WAGONS;
  let idx = 0;
  const wagons = WAGONS.map((_, w) => {
    const dx = dxAt(c - (WAGONS.length - w) * LAG);
    const bob = moving(c) ? 4 * Math.abs(Math.sin(c * 7 + w)) : 0;
    const col = WAGON_COLORS[w];
    const x0 = WAGON_X[w];
    const person = (k: number, n: number, upper: boolean) => {
      const i = IDS[idx++];
      const L = letters[i];
      const x = x0 + (WAGON_W * (k + 0.5)) / n;
      const look = c < arrive ? still("jump") : poseAt(sched(upper ? 0 : 1), c);
      const m: Motion = idle(c + i * 0.11, moving(c) ? 14 : 6);
      return <Actor key={L.upper} upper={L.upper} look={look} x={x} footY={upper ? DECK - 4 : RIM - 2} height={112} m={m} rot={Math.sin(c * Math.PI * 0.5 + i * 0.6) * 3} />;
    };
    const lows = Array.from({ length: LOW[w] }, (_, k) => person(k, LOW[w], false));
    const ups = Array.from({ length: UP[w] }, (_, k) => person(k, UP[w], true));
    return (
      <div key={w} style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `${dx}px ${-bob}px` }}>
        <div style={{ position: "absolute", left: x0, top: DECK, width: WAGON_W, height: RIM - DECK, borderRadius: 14, background: shade(col, 0.8), opacity: 0.3 }} />
        {lows}
        {/* the roof deck, with a rail, held up by a post at each end */}
        {[x0 + 4, x0 + WAGON_W - 18].map((px) => <div key={px} style={{ position: "absolute", left: px, top: DECK, width: 14, height: RIM - DECK + 6, borderRadius: 7, background: "#FFFFFF" }} />)}
        <div style={{ position: "absolute", left: x0 - 8, top: DECK - 6, width: WAGON_W + 16, height: 34, borderRadius: 17, background: `linear-gradient(180deg, ${shade(col, 1.1)}, ${col})`, border: "7px solid #FFFFFF", boxSizing: "border-box", boxShadow: `0 8px 0 ${rgba(ink, 0.14)}` }} />
        {ups}
        {/* the low floor of the wagon, level with the lower feet */}
        <div style={{ position: "absolute", left: x0 - 6, top: RIM, width: WAGON_W + 12, height: FLOOR - RIM, borderRadius: "8px 8px 22px 22px", background: `linear-gradient(180deg, ${col}, ${shade(col, 0.88)})`, border: "8px solid #FFFFFF", boxSizing: "border-box", boxShadow: `0 12px 0 ${rgba(ink, 0.14)}` }} />
        {[x0 + 70, x0 + WAGON_W - 70].map((wx) => (
          <svg key={wx} width={80} height={80} viewBox="-50 -50 100 100" style={{ position: "absolute", left: wx - 40, top: FLOOR - 28, rotate: `${dx * 0.7}deg` }}>
            <circle r={44} fill="#4A4A5C" stroke="#FFFFFF" strokeWidth={8} />
            <circle r={14} fill="#FFFFFF" />
            <line x1={-28} y1={0} x2={28} y2={0} stroke="#FFFFFF" strokeWidth={6} />
          </svg>
        ))}
        {w < WAGONS.length - 1 ? <div style={{ position: "absolute", left: x0 + WAGON_W - 4, top: FLOOR - 52, width: 30, height: 14, borderRadius: 7, background: "#4A4A5C" }} /> : null}
      </div>
    );
  });
  // the engine: boiler, cab, chimney, a face
  const edx = engineDx;
  const blink = Math.floor(c * 2) % 7 === 3 && (c * 2) % 1 < 0.2;
  const engine = (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `${edx}px ${-(moving(c) ? 5 * Math.abs(Math.sin(c * 7)) : 0)}px` }}>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <g transform={`translate(${ENGINE_X + 392} ${FLOOR + 8}) scale(${ES}) translate(${-(ENGINE_X + 392)} ${-(FLOOR + 8)})`}>
        <path d={`M ${ENGINE_X + 30} ${FLOOR + 8} L ${ENGINE_X + 340} ${FLOOR + 8} L ${ENGINE_X + 340} ${ENG_RIM - 30} Q ${ENGINE_X + 340} ${ENG_RIM - 80} ${ENGINE_X + 290} ${ENG_RIM - 80} L ${ENGINE_X + 30} ${ENG_RIM - 80} Z`} fill="#E5513D" stroke="#FFFFFF" strokeWidth={9} strokeLinejoin="round" />
        <rect x={ENGINE_X + 30} y={FLOOR - 60} width={310} height={20} fill="#F6C445" />
        {/* cab */}
        <rect x={ENGINE_X - 6} y={ENG_RIM - 190} width={118} height={FLOOR - ENG_RIM + 198} rx={16} fill="#C93F2E" stroke="#FFFFFF" strokeWidth={9} />
        <rect x={ENGINE_X - 14} y={ENG_RIM - 214} width={134} height={34} rx={14} fill="#3E3E4E" stroke="#FFFFFF" strokeWidth={7} />
        <rect x={ENGINE_X + 20} y={ENG_RIM - 150} width={52} height={64} rx={14} fill="#BFE6FF" stroke="#FFFFFF" strokeWidth={6} />
        {/* chimney and dome */}
        <path d={`M ${ENGINE_X + 232} ${ENG_RIM - 80} L ${ENGINE_X + 244} ${ENG_RIM - 150} L ${ENGINE_X + 296} ${ENG_RIM - 150} L ${ENGINE_X + 308} ${ENG_RIM - 80} Z`} fill="#3E3E4E" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
        <rect x={ENGINE_X + 232} y={ENG_RIM - 170} width={86} height={30} rx={14} fill="#3E3E4E" stroke="#FFFFFF" strokeWidth={7} />
        <ellipse cx={ENGINE_X + 160} cy={ENG_RIM - 82} rx={44} ry={32} fill="#F6C445" stroke="#FFFFFF" strokeWidth={7} />
        {/* the face on the boiler */}
        <ellipse cx={ENGINE_X + 210} cy={ENG_RIM + 20} rx={22} ry={blink ? 3 : 28} fill="#FFFFFF" />
        <ellipse cx={ENGINE_X + 295} cy={ENG_RIM + 20} rx={22} ry={blink ? 3 : 28} fill="#FFFFFF" />
        {blink ? null : (
          <>
            <circle cx={ENGINE_X + 214} cy={ENG_RIM + 24} r={11} fill="#3E3E4E" />
            <circle cx={ENGINE_X + 299} cy={ENG_RIM + 24} r={11} fill="#3E3E4E" />
          </>
        )}
        <path d={`M ${ENGINE_X + 222} ${ENG_RIM + 62} Q ${ENGINE_X + 252} ${ENG_RIM + 98} ${ENGINE_X + 284} ${ENG_RIM + 62}`} fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" />
        <circle cx={ENGINE_X + 190} cy={ENG_RIM + 58} r={11} fill="#FF9AA8" opacity={0.8} />
        <circle cx={ENGINE_X + 318} cy={ENG_RIM + 58} r={11} fill="#FF9AA8" opacity={0.8} />
        {/* front lamp and bumper */}
        <circle cx={ENGINE_X + 346} cy={ENG_RIM + 8} r={16} fill="#FFF6C4" stroke="#FFFFFF" strokeWidth={6} />
        <path d={`M ${ENGINE_X + 340} ${FLOOR + 8} L ${ENGINE_X + 392} ${FLOOR + 8} L ${ENGINE_X + 340} ${FLOOR - 52} Z`} fill="#4A4A5C" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
        {/* wheels */}
        {[ENGINE_X + 80, ENGINE_X + 190, ENGINE_X + 300].map((wx, k) => (
          <g key={wx} transform={`translate(${wx} ${FLOOR + 12}) rotate(${edx * 0.55})`}>
            <circle r={k === 0 ? 56 : 44} fill="#3E3E4E" stroke="#FFFFFF" strokeWidth={8} />
            <circle r={14} fill="#FFFFFF" />
            <line x1={-30} y1={0} x2={30} y2={0} stroke="#FFFFFF" strokeWidth={6} />
          </g>
        ))}
        </g>
      </svg>
    </div>
  );
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>{steam}</svg>
      {wagons}
      {engine}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
