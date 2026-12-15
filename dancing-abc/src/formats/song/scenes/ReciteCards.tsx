// Recite, "cards" style: a row of face-down cards with a starry purple back, each fidgeting now and then. As a name is
// sung its card gives a little shiver, hops up and flips over (it narrows to an edge and opens again) to show its
// letter standing on a white face in the letter's colour; a shine sweeps over the face and the card settles with a
// bounce. Once all are face up the letters dance on their cards, then spring away and the cards flip back and sink.
// More than 9 letters: two or three rows of smaller cards.
import React from "react";
import { clamp01, popIn, smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const FLIP_T = 0.55;
const HCAP: Record<number, number> = { 1: 340, 2: 220, 3: 195 };

export const ReciteCards: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const cs = cells(calls.length, { caps: [300, 190, 130], pitch: [330, 205] });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const cell = cs[k];
        const ch = Math.min(cell.pitch * 1.15, HCAP[Math.min(3, cell.rows)]);
        const cw = ch / 1.38;
        const grow = Math.min(1, popIn(c + 0.5 - k * 0.04, 0.45)) * out;
        if (grow < 0.01) return null;
        const t = c - at;
        // flip: 0 face down .. 1 face up
        const f = clamp01((t + 0.05) / FLIP_T);
        const turn = Math.cos(Math.PI * f); // 1 -> -1
        const up = f >= 0.5;
        const sx = Math.max(0.02, Math.abs(turn));
        const hop = t >= -0.05 && t < FLIP_T ? Math.sin(Math.PI * clamp01((t + 0.05) / FLIP_T)) * ch * 0.14 : 0;
        const settle = t >= FLIP_T ? 8 * Math.exp(-(t - FLIP_T) * 8) * Math.abs(Math.cos((t - FLIP_T) * 16)) : 0;
        const fidget = t < -0.05 ? (Math.sin(c * 2.2 + k * 1.9) > 0.97 || (t > -0.7 && t < -0.05) ? Math.sin(c * 40) * (t > -0.7 ? 3.5 * smooth((t + 0.7) / 0.6) : 2) : 0) : 0;
        const away = smooth((c - (len - 1.1)) / 0.7);
        const top = cell.floor - ch - hop + settle + away * 70;
        const shine = up ? clamp01((t - FLIP_T * 0.8) / 0.5) : -1;
        const letterOn = up && c < exitAt + k * 0.03 + 0.6;
        const lh = ch * 0.72;
        return (
          <React.Fragment key={L.upper}>
            <div style={{ position: "absolute", left: cell.x - cw * 0.5, top: cell.floor - 12, width: cw, height: 22, borderRadius: "50%", background: rgba(ink, 0.15), scale: `${grow * (1 - hop / ch)} 1` }} />
            <div style={{ position: "absolute", left: cell.x - cw / 2, top, width: cw, height: ch, scale: `${sx * grow} ${grow}`, rotate: `${fidget}deg`, transformOrigin: "50% 100%" }}>
              {up ? (
                <div style={{ position: "absolute", inset: 0, borderRadius: cw * 0.12, background: `linear-gradient(180deg, #FFFFFF, ${lighten(L.color, 0.82)})`, border: `${Math.max(5, cw * 0.04)}px solid ${L.color}`, boxShadow: `0 0 0 ${Math.max(4, cw * 0.03)}px #FFFFFF, 0 10px 0 ${rgba(ink, 0.16)}`, overflow: "hidden" }}>
                  <div style={{ position: "absolute", left: cw * 0.08, top: ch * 0.03, fontFamily: set.font.family, fontWeight: 700, fontSize: cw * 0.2, color: L.color, lineHeight: 1 }}>{L.upper}</div>
                  {shine >= 0 && shine < 1 ? <div style={{ position: "absolute", top: -ch * 0.2, left: -cw * 0.5 + shine * cw * 2.2, width: cw * 0.22, height: ch * 1.4, background: "rgba(255,255,255,0.75)", rotate: "18deg" }} /> : null}
                </div>
              ) : (
                <div style={{ position: "absolute", inset: 0, borderRadius: cw * 0.12, background: `radial-gradient(circle at 50% 50%, #8F7BFF 0, #6F5BE0 60%, #5B49C4)`, border: "6px solid #FFFFFF", boxShadow: `0 10px 0 ${rgba(ink, 0.18)}`, overflow: "hidden" }}>
                  {/* a pattern of little diamonds and one big star on the back */}
                  <div style={{ position: "absolute", inset: cw * 0.08, borderRadius: cw * 0.08, border: `3px dashed ${rgba("#FFFFFF", 0.7)}` }} />
                  <svg viewBox="-50 -50 100 100" width={cw * 0.56} height={cw * 0.56} style={{ position: "absolute", left: cw * 0.22, top: ch / 2 - cw * 0.28 }}>
                    <polygon points="0,-44 12,-14 44,-12 19,8 27,40 0,22 -27,40 -19,8 -44,-12 -12,-14" fill="#FFE45E" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
                  </svg>
                  {[[0.18, 0.12], [0.82, 0.12], [0.18, 0.88], [0.82, 0.88]].map(([x, y], j) => (
                    <div key={j} style={{ position: "absolute", left: cw * x - 8, top: ch * y - 8, width: 16, height: 16, rotate: "45deg", background: mix(L.color, "#FFFFFF", 0.5), opacity: 0.85 }} />
                  ))}
                  <div style={{ position: "absolute", left: cw * 0.1, top: ch * 0.04, width: cw * 0.2, height: ch * 0.5, background: "rgba(255,255,255,0.18)", borderRadius: 20, rotate: "12deg" }} />
                </div>
              )}
            </div>
            {letterOn ? <Performer i={i} k={k} at={at + FLIP_T * 0.6} c={c} exitAt={exitAt} dance={dance} x={cell.x} y={top + ch - ch * 0.07} h={lh} flip={sx} bob={3} shadow={false} m={t < FLIP_T + 0.1 ? { h: 0, sx: 1, sy: 1, scale: 1 } : undefined} /> : null}
          </React.Fragment>
        );
      })}
    </>
  );
};
