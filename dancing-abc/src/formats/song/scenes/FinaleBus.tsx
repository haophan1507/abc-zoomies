// Last line of the song, "bus" style: a yellow double-decker drives in from the left with all 26 letters aboard, nine
// standing on the roof (A–I), nine in the upper windows (J–R) and eight in the lower ones (S–Z), waving as it stops and
// dancing in their windows; the goodbye pops up, and the bus drives off to the right, leaving the goodbye.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, idle, smooth, type Motion } from "../../../kit/motion";
import { poseAt, still, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import { Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const BODY_L = 110;
const BODY_W = 1700;
const ROOF = 540;
const UP_WIN = { top: 590, h: 160 };
const LOW_WIN = { top: 790, h: 150 };
const BODY_B = 960;
const WHEEL_R = 62;
const IN_T = 2.6; // beats the bus takes to drive in
const OUT_T = 2.2; // and to drive off
const YELLOW = "#F6C445";

export const FinaleBus: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const leaveAt = Math.max(bye + 1.5, Math.min(len - OUT_T - 0.3, bye + 8));
  const inU = smooth((c + 0.3) / IN_T);
  const outU = clamp01((c - leaveAt) / OUT_T);
  const dx = -(W + 100) * (1 - inU) + (W + 100) * outU * outU;
  const moving = inU < 1 || outU > 0;
  const bob = moving ? 5 * Math.abs(Math.sin(c * 7)) : 0;
  const wheelTurn = dx * 0.55;
  const arrive = IN_T - 0.3;
  // each row waves as the bus stops, one row after the other, then they dance in turn
  const sched = (r: number): Sched => {
    const out: Sched = [[-9, "jump"], [arrive + r * 0.5, "wave"]];
    for (let b = arrive + 2 + r * 0.5, j = r; b < leaveAt - 0.5; b += 2, j++) out.push([b, DANCE[j % DANCE.length]]);
    out.push([leaveAt - 0.4, "wave"]);
    return out;
  };
  type Spot = { i: number; x: number; foot: number; h: number; row: number; win?: { top: number; h: number; w: number } };
  const spots: Spot[] = IDS.map((i) => {
    const row = i < 9 ? 0 : i < 18 ? 1 : 2;
    if (row === 0) return { i, row, x: BODY_L + BODY_W / 2 + (i - 4) * 189, foot: ROOF + 10, h: 195 };
    if (row === 1) return { i, row, x: BODY_L + BODY_W / 2 + (i - 9 - 4) * 189, foot: UP_WIN.top + UP_WIN.h + 62, h: 235, win: { ...UP_WIN, w: 150 } };
    return { i, row, x: BODY_L + BODY_W / 2 + (i - 18 - 3.5) * 212, foot: LOW_WIN.top + LOW_WIN.h + 58, h: 230, win: { ...LOW_WIN, w: 170 } };
  });
  const actor = (sp: Spot) => {
    const L = letters[sp.i];
    const k = sp.i;
    const m: Motion = idle(c + k * 0.13, 6);
    const look = moving && c < arrive ? still("jump") : poseAt(sched(sp.row), c);
    return <Actor key={L.upper} upper={L.upper} look={look} x={sp.x} footY={sp.foot} height={sp.h} m={m} rot={Math.sin(c * Math.PI * 0.5 + k * 0.6) * 3} />;
  };
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, translate: `${dx}px ${-bob}px` }}>
        {/* the body */}
        <div style={{ position: "absolute", left: BODY_L, top: ROOF, width: BODY_W, height: BODY_B - ROOF, borderRadius: "46px 46px 24px 24px", background: `linear-gradient(180deg, ${YELLOW}, #F0A92E)`, border: "10px solid #FFFFFF", boxShadow: `0 14px 0 ${rgba(ink, 0.15)}` }} />
        <div style={{ position: "absolute", left: BODY_L, top: LOW_WIN.top - 28, width: BODY_W, height: 14, background: "#E5513D" }} />
        {/* the windows with the letters in them */}
        {spots
          .filter((sp) => sp.win)
          .map((sp) => (
            <div key={`w${sp.i}`} style={{ position: "absolute", left: sp.x - sp.win!.w / 2, top: sp.win!.top, width: sp.win!.w, height: sp.win!.h, overflow: "hidden", borderRadius: 22, background: "linear-gradient(180deg, #BFE6FF, #E8F6FF)", border: "7px solid #FFFFFF", boxSizing: "border-box" }}>
              <div style={{ position: "absolute", left: -(sp.x - sp.win!.w / 2), top: -sp.win!.top, width: W, height: 1080 }}>{actor(sp)}</div>
            </div>
          ))}
        {/* the front: lights and the bumper */}
        <div style={{ position: "absolute", left: BODY_L + BODY_W - 52, top: BODY_B - 110, width: 36, height: 36, borderRadius: "50%", background: "#FFF6C4", border: "5px solid #FFFFFF" }} />
        <div style={{ position: "absolute", left: BODY_L + 16, top: BODY_B - 110, width: 36, height: 36, borderRadius: "50%", background: "#E5513D", border: "5px solid #FFFFFF" }} />
        <div style={{ position: "absolute", left: BODY_L + 30, top: BODY_B - 20, width: BODY_W - 60, height: 22, borderRadius: 11, background: "#5A5A6A", border: "5px solid #FFFFFF" }} />
        {/* the roof row */}
        {spots.filter((sp) => !sp.win).map(actor)}
        {/* wheels */}
        {[BODY_L + 300, BODY_L + 1250].map((wx) => (
          <svg key={wx} width={WHEEL_R * 2} height={WHEEL_R * 2} viewBox="-50 -50 100 100" style={{ position: "absolute", left: wx - WHEEL_R, top: BODY_B + 8 - WHEEL_R, rotate: `${wheelTurn}deg` }}>
            <circle r={46} fill="#3E3E4E" stroke="#FFFFFF" strokeWidth={8} />
            <circle r={16} fill="#FFFFFF" />
            <line x1={-30} y1={0} x2={30} y2={0} stroke="#3E3E4E" strokeWidth={6} />
          </svg>
        ))}
      </div>
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
