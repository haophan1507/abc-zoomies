// Recital, "train" style: a little train rolls in from the right, one wagon for each letter of the row with the letter
// painted on its side; as each name is sung its letter pops up out of its wagon. Once all are aboard they dance, and the
// train pulls out to the left as the line ends. More than 9 letters ride two or three trains, one above the other.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, popIn, REST, smooth, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_TRAIN = 9;
const IN_T = 1.3; // beats the train takes to roll in (from half a beat before the line)
const OUT_T = 1.3; // beats it takes to pull out
/** rail line of each train, by how many trains there are */
const RAILS: Record<number, number[]> = { 1: [975], 2: [640, 975], 3: [480, 728, 975] };

const Wheel: React.FC<{ x: number; y: number; r: number; turn: number; ink: string }> = ({ x, y, r, turn, ink }) => (
  <svg width={r * 2} height={r * 2} viewBox="-50 -50 100 100" style={{ position: "absolute", left: x - r, top: y - r, rotate: `${turn}deg` }}>
    <circle r={44} fill="#4A4A5A" stroke="#FFFFFF" strokeWidth={10} />
    <circle r={14} fill="#FFFFFF" />
    <line x1={-40} y1={0} x2={40} y2={0} stroke={rgba(ink, 0.5)} strokeWidth={8} />
  </svg>
);

/** one train: the engine at the front (left), then a wagon per letter; x0 = left end of the engine, rail = its rail line */
const Train: React.FC<{ calls: { i: number; at: number }[]; c: number; len: number; x0: number; rail: number; w: number; lastCall: number }> = ({ calls, c, len, x0, rail, w, lastCall }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const wagonH = w * 0.52;
  const wheelR = w * 0.13;
  const top = rail - wheelR * 1.5 - wagonH; // top edge of the wagons
  const engineW = w * 1.25;
  const h = Math.min(300, w * 1.15);
  const exitAt = len - OUT_T - 0.2;
  // rolling in from the right, easing to a stop; pulling out to the left, speeding up
  const inU = smooth((c + 0.5) / IN_T);
  const outU = clamp01((c - exitAt) / OUT_T);
  const dx = (W - x0 + 40) * (1 - inU) - (x0 + engineW + calls.length * w + 60) * outU * outU;
  const turn = -dx * 0.6;
  const engineColor = mix(set.palette.goodbye, "#000000", 0.1);
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil((lastCall + 1.5) / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  // a puff from the chimney on every beat while the train moves
  const moving = inU < 1 || outU > 0;
  const puffs = [0, 1].map((k) => {
    const u = ((c + k * 0.5) % 1 + 1) % 1;
    return moving ? { u, k } : null;
  });
  const ex = x0 + dx;
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cx = ex + engineW + w * (k + 0.5);
        const t = c - at;
        const call = Math.sin(Math.PI * clamp01(t / 0.9));
        let m: Motion = REST;
        let look = poseAt(sched, c);
        if (t >= 0) {
          // up out of the wagon on its name, a hop, then a gentle bob
          const p = popIn(t, 0.4);
          m = t < 0.8 ? { ...REST, h: 70 * Math.sin(Math.PI * clamp01(t / 0.8)), scale: Math.min(1, p) } : idle(c + k * 0.2, 6);
          if (t < 1.2) look = poseAt([[-9, "jump"], [0.6, "wave"]], t);
        }
        return (
          <React.Fragment key={L.upper}>
            {t >= 0 ? <Actor upper={L.upper} look={look} x={cx} footY={top + wagonH * 0.35} height={h} m={m} rot={t > 1 ? Math.sin(c * Math.PI * 0.5 + k) * 3 : 0} /> : null}
            {/* the wagon, in front of its letter's feet */}
            <div
              style={{
                position: "absolute",
                left: cx - w * 0.46,
                width: w * 0.92,
                top,
                height: wagonH,
                borderRadius: `${w * 0.08}px ${w * 0.08}px ${w * 0.14}px ${w * 0.14}px`,
                background: `linear-gradient(180deg, ${lighten(L.color, 0.25)}, ${L.color})`,
                border: `${Math.max(4, w * 0.03)}px solid #FFFFFF`,
                boxShadow: `0 6px 0 ${rgba(ink, 0.15)}`,
                textAlign: "center",
                fontSize: wagonH * 0.78,
                fontFamily: set.font.family,
                fontWeight: 700,
                color: t >= 0 ? "#FFFFFF" : rgba("#FFFFFF", 0.75),
                lineHeight: `${wagonH * 0.92}px`,
                textShadow: `0 3px 0 ${rgba(ink, 0.25)}`,
              }}
            >
              <span style={{ display: "inline-block", scale: 1 + 0.35 * call }}>{L.upper}</span>
            </div>
            {/* the coupling to the one in front */}
            <div style={{ position: "absolute", left: cx - w * 0.56, width: w * 0.12, top: top + wagonH * 0.62, height: w * 0.06, borderRadius: 6, background: "#4A4A5A" }} />
            <Wheel x={cx - w * 0.24} y={rail - wheelR} r={wheelR} turn={turn} ink={ink} />
            <Wheel x={cx + w * 0.24} y={rail - wheelR} r={wheelR} turn={turn} ink={ink} />
            <Sparkle x={cx} y={top - h * 0.3} t={t} color={L.color} size={w * 0.9} />
          </React.Fragment>
        );
      })}
      {/* the engine: a cab, a boiler, a chimney with its puffs */}
      {puffs.map((p) =>
        p ? (
          <div
            key={p.k}
            style={{
              position: "absolute",
              left: ex + engineW * 0.25 - w * 0.12 - p.u * w * 0.4,
              top: top - wagonH * 0.75 - p.u * w * 0.6,
              width: w * (0.24 + 0.2 * p.u),
              height: w * (0.24 + 0.2 * p.u),
              borderRadius: "50%",
              background: "#FFFFFF",
              opacity: 0.85 * (1 - p.u),
            }}
          />
        ) : null,
      )}
      <div style={{ position: "absolute", left: ex + engineW * 0.17, width: w * 0.2, top: top - wagonH * 0.5, height: wagonH * 0.6, borderRadius: 8, background: "#4A4A5A", border: "4px solid #FFFFFF" }} />
      <div
        style={{
          position: "absolute",
          left: ex,
          width: engineW * 0.62,
          top: top + wagonH * 0.1,
          height: wagonH * 0.9,
          borderRadius: `${wagonH * 0.45}px 10px 10px ${wagonH * 0.2}px`,
          background: engineColor,
          border: `${Math.max(4, w * 0.03)}px solid #FFFFFF`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: ex + engineW * 0.58,
          width: engineW * 0.4,
          top: top - wagonH * 0.55,
          height: wagonH * 1.55,
          borderRadius: "14px 14px 10px 10px",
          background: engineColor,
          border: `${Math.max(4, w * 0.03)}px solid #FFFFFF`,
        }}
      >
        <div style={{ position: "absolute", left: "18%", width: "64%", top: "12%", height: "34%", borderRadius: 10, background: lighten(engineColor, 0.7) }} />
      </div>
      <Wheel x={ex + engineW * 0.22} y={rail - wheelR * 1.25} r={wheelR * 1.25} turn={turn} ink={ink} />
      <Wheel x={ex + engineW * 0.74} y={rail - wheelR * 1.25} r={wheelR * 1.25} turn={turn} ink={ink} />
    </>
  );
};

export const ReciteTrain: React.FC<SceneProps> = ({ shot, t: c }) => {
  const calls = shot.calls;
  const len = shot.beats;
  const sizes = rowSizes(calls.length, PER_TRAIN);
  const rails = RAILS[sizes.length] ?? RAILS[3];
  const places = rowPlaces(calls.length, PER_TRAIN);
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const most = Math.max(...sizes);
  // every train has the same wagon size, so the rows line up
  const w = Math.min(250, 1780 / (most + 1.3));
  // the rails, faint, under each train
  const railFade = smooth((c + 0.5) / 0.5) * (1 - smooth((c - (len - 0.6)) / 0.5));
  return (
    <>
      {rails.slice(0, sizes.length).map((y) => (
        <div key={y} style={{ position: "absolute", left: 0, width: W, top: y - 2, height: 10, borderRadius: 5, background: "rgba(255,255,255,0.6)", opacity: railFade }} />
      ))}
      {sizes.map((per, r) => {
        const mine = calls.filter((_, k) => places[k].row === r);
        const trainW = w * 1.25 + per * w;
        return <Train key={r} calls={mine} c={c} len={len} x0={(W - trainW) / 2} rail={rails[r]} w={w} lastCall={lastCall} />;
      })}
    </>
  );
};
