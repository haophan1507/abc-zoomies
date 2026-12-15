// Recital, "boxes" style: a row of closed gift boxes, each with its letter on the front; as each name is sung the lid
// of its box pops off and the letter springs out to stand on top. Once all are out they dance, then spring away while
// the boxes shrink. More than 9 letters stand in two or three rows of boxes.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { clamp01, idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_ROW = 9;
/** bottom of the boxes of each row, by how many rows there are */
const FLOORS: Record<number, number[]> = { 1: [985], 2: [660, 985], 3: [500, 745, 990] };
const POP_T = 0.55; // beats a letter takes to spring out

export const ReciteBoxes: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const sizes = rowSizes(calls.length, PER_ROW);
  const floors = FLOORS[sizes.length] ?? FLOORS[3];
  const places = rowPlaces(calls.length, PER_ROW);
  const most = Math.max(...sizes);
  const pitch = Math.min(sizes.length === 1 ? 330 : 205, 1800 / most);
  // three rows need flatter boxes so a letter on top does not reach the row above
  const bw = sizes.length < 3 ? Math.min(200, pitch * 0.78) : pitch * 0.6;
  const bh = bw * 0.8;
  const h = sizes.length === 1 ? Math.min(330, pitch * 1.15) : sizes.length === 2 ? Math.min(200, pitch) : 140;
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil((lastCall + 1.5) / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  // the boxes pop in as the line comes, and shrink away once the letters have gone
  const boxIn = (k: number) => popIn(c + 0.5 - k * 0.03, 0.45);
  const boxOut = 1 - smooth((c - (len - 0.9)) / 0.6);
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const p = places[k];
        const x = W / 2 + (p.col - (p.per - 1) / 2) * pitch;
        const floor = floors[p.row];
        const boxTop = floor - bh;
        const t = c - at;
        const call = Math.sin(Math.PI * clamp01(t / 0.9));
        const te = c - exitAt - k * 0.03;
        let m: Motion = REST;
        let look = poseAt(sched, c);
        if (te >= 0) {
          m = leave(te, 160);
          look = poseAt([[-(poseAt(sched, c - te).since ?? 9), look.pose], [0.1, "jump"]], te);
        } else if (t >= 0 && t < POP_T + 0.3) {
          // out of the box in a hop, growing as it comes
          const u = clamp01(t / POP_T);
          m = { ...REST, h: bh * 0.9 * Math.sin(Math.PI * u) * (u < 1 ? 1 : 0), scale: Math.min(1, popIn(t, POP_T * 0.8)) };
          look = poseAt([[-9, "jump"], [POP_T - 0.05, "wave"]], t);
        } else if (t >= 0) {
          m = idle(c + k * 0.2, 6);
          if (t < 1.6) look = poseAt([[-9, "wave"]], t);
          if (look.pose === "jump") m = { ...m, h: 30 * Math.abs(Math.sin(Math.PI * c)) };
        }
        // the lid: flies up and tumbles off to one side
        const lt = Math.max(0, t) / 0.8;
        const lid = { up: t < 0 ? 0 : 260 * lt - 200 * lt * lt, dx: t < 0 ? 0 : (k % 2 ? 1 : -1) * 120 * lt, rot: t < 0 ? Math.sin(c * Math.PI * 2 + k) * (c > at - 1.2 ? 3 : 0) : (k % 2 ? 1 : -1) * 70 * lt, fade: 1 - smooth((t - 0.4) / 0.4) };
        const s = boxIn(k) * boxOut;
        const ribbon = mix(L.color, "#FFFFFF", 0.75);
        return (
          <React.Fragment key={L.upper}>
            {t >= 0 && (te < 0 || te < 1) ? <Actor upper={L.upper} look={look} x={x} footY={boxTop + 6} height={h} m={m} rot={t > 1 && te < 0 ? Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4 * smooth(t - 1) : 0} /> : null}
            {s > 0.01 ? (
              <div style={{ position: "absolute", left: x - bw / 2, top: boxTop, width: bw, height: bh, scale: s, transformOrigin: "50% 100%" }}>
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: bw * 0.08,
                    background: `linear-gradient(90deg, ${L.color} 0 42%, ${ribbon} 42% 58%, ${L.color} 58% 100%)`,
                    border: `${Math.max(4, bw * 0.035)}px solid #FFFFFF`,
                    boxShadow: `0 8px 0 ${rgba(ink, 0.15)}`,
                  }}
                />
                {/* its letter, on a round tag on the front */}
                <div
                  style={{
                    position: "absolute",
                    left: bw * 0.22,
                    top: bh * 0.16,
                    width: bw * 0.56,
                    height: bw * 0.56,
                    borderRadius: "50%",
                    background: "#FFFFFF",
                    textAlign: "center",
                    fontFamily: set.font.family,
                    fontWeight: 700,
                    fontSize: bw * 0.44,
                    lineHeight: `${bw * 0.56}px`,
                    color: L.color,
                    scale: 1 + 0.3 * call,
                  }}
                >
                  {L.upper}
                </div>
              </div>
            ) : null}
            {lid.fade > 0 && s > 0.01 ? (
              <div
                style={{
                  position: "absolute",
                  left: x - bw * 0.56 + lid.dx,
                  top: boxTop - bh * 0.22 - lid.up,
                  width: bw * 1.12,
                  height: bh * 0.26,
                  borderRadius: bw * 0.06,
                  background: lighten(L.color, 0.15),
                  border: `${Math.max(4, bw * 0.035)}px solid #FFFFFF`,
                  rotate: `${lid.rot}deg`,
                  opacity: lid.fade,
                  scale: s,
                  transformOrigin: "50% 100%",
                }}
              >
                <div style={{ position: "absolute", left: "42%", width: "16%", top: 0, bottom: 0, background: ribbon }} />
              </div>
            ) : null}
            <Sparkle x={x} y={boxTop - h * 0.4} t={t - 0.1} color={L.color} size={bw * 1.1} />
            <Sparkle x={x} y={boxTop - 120 - h * 0.5} t={te - SPARKLE_AT} color={L.color} size={h * 0.6} />
          </React.Fragment>
        );
      })}
    </>
  );
};
