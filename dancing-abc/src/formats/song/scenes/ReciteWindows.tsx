// Recite, "windows" style: a big house front with rows of windows, each shut by shutters in its letter's colour; a
// chimney puffs soft smoke. As a name is sung the shutters of its window fling open with a bounce, the room inside
// lights up warm and the letter pops up from the sill and waves. Once all are open they dance in their windows, then
// spring away and the house sinks. Windows per row follow the number of letters (4 to 9); a whole alphabet is three rows.
import React from "react";
import { backOut, clamp01, popIn } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { outAt, Performer } from "./ReciteClothesline";
import { rowPlaces, rowSizes } from "./rowSplit";

export const ReciteWindows: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const n = calls.length;
  const per = n <= 5 ? 5 : n <= 12 ? 6 : 9;
  const sizes = rowSizes(n, per);
  const places = rowPlaces(n, per);
  const R = sizes.length;
  const most = Math.max(...sizes);
  const pitch = Math.min(300, 1640 / most);
  const ww = pitch * 0.78;
  const wh = ww * 1.25;
  const gapY = Math.max(36, wh * 0.18);
  const blockH = R * wh + (R - 1) * gapY;
  const roofH = 130;
  const totalH = roofH + 60 + blockH + 80;
  const top = Math.max(20, (1080 - totalH) / 2);
  const wallTop = top + roofH;
  const y0 = wallTop + 60;
  const wallW = most * pitch + 110;
  const wallX = W / 2 - wallW / 2;
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const out = outAt(c, len);
  const show = popIn(c + 0.5, 0.45) * out;
  const pos = (k: number) => {
    const p = places[k];
    return { x: W / 2 + (p.col - (p.per - 1) / 2) * pitch, y: y0 + p.row * (wh + gapY) };
  };
  return (
    <>
      {show > 0.01 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: show, transformOrigin: `50% ${wallTop + blockH}px` }}>
          {/* chimney and smoke */}
          <div style={{ position: "absolute", left: wallX + wallW * 0.74, top: top - 10, width: 56, height: roofH, background: "linear-gradient(90deg,#E9967A,#D9785F)", border: "5px solid #FFFFFF", borderRadius: "8px 8px 0 0" }} />
          {[0, 1, 2].map((j) => {
            const ph = (c * 0.3 + j / 3) % 1;
            return <div key={j} style={{ position: "absolute", left: wallX + wallW * 0.74 + 28 + Math.sin(ph * 6 + j) * 20 - 16 - ph * 14, top: top - 40 - ph * 130, width: 32 + ph * 36, height: 32 + ph * 36, marginLeft: -(ph * 18), borderRadius: "50%", background: "#FFFFFF", opacity: 0.9 * (1 - ph), boxShadow: `0 4px 0 ${rgba(ink, 0.08)}` }} />;
          })}
          {/* roof */}
          <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={`M${wallX - 40},${wallTop + 6} L${W / 2},${top} L${wallX + wallW + 40},${wallTop + 6} Z`} fill="#F0786A" stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
            <path d={`M${wallX + 30},${wallTop - 6} L${W / 2 - 14},${top + 22}`} stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" opacity={0.5} />
            <circle cx={W / 2} cy={top + roofH * 0.55} r={26} fill="#FFF3C9" stroke="#FFFFFF" strokeWidth={6} />
            <circle cx={W / 2} cy={top + roofH * 0.55} r={11} fill="#F3C25C" />
          </svg>
          {/* the wall */}
          <div style={{ position: "absolute", left: wallX, top: wallTop, width: wallW, height: totalH - roofH, borderRadius: "0 0 26px 26px", background: "linear-gradient(180deg,#FFEFD2,#FFDDB0)", border: "7px solid #FFFFFF", boxShadow: `0 12px 0 ${rgba(ink, 0.14)}` }} />
          <div style={{ position: "absolute", left: wallX + 7, top: wallTop + totalH - roofH - 46, width: wallW - 14, height: 32, background: "#E8B98A", opacity: 0.55, borderRadius: "0 0 20px 20px" }} />
        </div>
      ) : null}
      {show > 0.01
        ? calls.map(({ i, at }, k) => {
            const L = letters[i];
            const { x, y } = pos(k);
            const t = c - at;
            const o = t < 0 ? 0 : Math.max(0, backOut(t / 0.5));
            const sh = Math.max(0.06, 1 - 0.94 * o);
            const lit = clamp01(t / 0.3);
            const call = Math.sin(Math.PI * clamp01(t / 0.9));
            const rise = t < 0 ? 1 : 1 - popIn(t - 0.12, 0.55);
            const lh = wh * 0.82;
            const clipped = t < 0.8 && c < exitAt;
            const letter = t >= 0.12 ? <Performer i={i} k={k} at={at + 0.12} c={c} exitAt={exitAt} dance={dance} x={x} y={y + wh - 12} h={lh} m={{ h: -rise * wh * 0.95, sx: 1, sy: 1, scale: 1 }} bob={0} shadow={false} /> : null;
            const letterLeft = t >= 0.12 && !clipped ? <Performer i={i} k={k} at={at + 0.12} c={c} exitAt={exitAt} dance={dance} x={x} y={y + wh - 12} h={lh} bob={3} shadow={false} /> : null;
            return (
              <React.Fragment key={L.upper}>
                <div style={{ position: "absolute", left: x - ww / 2 - 8, top: y - 8, width: ww + 16, height: wh + 16, borderRadius: ww * 0.1, background: "#FFFFFF", boxShadow: `0 6px 0 ${rgba(ink, 0.15)}`, scale: show }} />
                <div style={{ position: "absolute", left: x - ww / 2, top: y, width: ww, height: wh, borderRadius: ww * 0.07, background: lit > 0 ? `linear-gradient(180deg, ${lighten("#FFE9A8", 0.2)}, #FFC970)` : "#9AA0C8", scale: show }} />
                {clipped ? (
                  <div style={{ position: "absolute", left: x - ww / 2, top: y, width: ww, height: wh, overflow: "hidden", borderRadius: ww * 0.07 }}>
                    <div style={{ position: "absolute", left: -(x - ww / 2), top: -y, width: W, height: 1080 }}>{letter}</div>
                  </div>
                ) : (
                  letterLeft
                )}
                {/* sill */}
                <div style={{ position: "absolute", left: x - ww / 2 - 16, top: y + wh + 4, width: ww + 32, height: 20, borderRadius: 10, background: "#FFFFFF", boxShadow: `0 5px 0 ${rgba(ink, 0.15)}`, scale: show }} />
                {/* shutters: swing open about their outer edges */}
                {[0, 1].map((s) => (
                  <div
                    key={s}
                    style={{
                      position: "absolute",
                      left: x - ww / 2 + s * (ww / 2),
                      top: y,
                      width: ww / 2,
                      height: wh,
                      transformOrigin: s ? "100% 50%" : "0% 50%",
                      scale: `${sh * show} ${show}`,
                      borderRadius: ww * 0.05,
                      background: `repeating-linear-gradient(180deg, ${L.color} 0 ${wh * 0.07}px, ${mix(L.color, "#000000", 0.12)} ${wh * 0.07}px ${wh * 0.08}px)`,
                      border: "4px solid #FFFFFF",
                      boxShadow: `inset ${s ? "" : "-"}6px 0 0 ${rgba("#FFFFFF", 0.25)}`,
                      display: sh < 0.1 ? "none" : "block",
                    }}
                  >
                    <div style={{ position: "absolute", top: "46%", [s ? "left" : "right"]: 8, width: 9, height: 9, borderRadius: "50%", background: "#FFFFFF" }} />
                  </div>
                ))}
                {/* a little glow when it opens */}
                {call > 0 ? <div style={{ position: "absolute", left: x - ww, top: y - ww * 0.2, width: ww * 2, height: wh + ww * 0.4, borderRadius: "50%", background: `radial-gradient(closest-side, ${rgba("#FFE9A8", 0.55 * call)}, ${rgba("#FFE9A8", 0)})` }} /> : null}
              </React.Fragment>
            );
          })
        : null}
    </>
  );
};
