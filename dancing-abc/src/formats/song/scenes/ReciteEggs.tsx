// Recite, "eggs" style: a row of speckled eggs, each in its letter's colour. As a name is sung its egg wobbles harder
// and harder, a crack zigzags across the middle, then the top shell pops off in a spin with a few shell chips and the
// letter springs up out of the bottom half, waving. Once all are hatched they dance in their shells, then spring away
// and the shells sink. More than 9 letters: two or three rows of smaller eggs.
import React from "react";
import { backOut, clamp01, popIn, smooth, type Motion } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba } from "../../../kit/stage";
import { lighten, mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { danceSched } from "./landing";
import { cells, outAt, Performer } from "./ReciteClothesline";

const ZIG = [0, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100].map((x, j) => `${x}% ${j % 2 ? 58 : 46}%`);
const TOP = `polygon(0 0, 100% 0, 100% ${46}%, ${[...ZIG].reverse().join(", ")}, 0 46%)`;
const BOTTOM = `polygon(${ZIG.join(", ")}, 100% 100%, 0 100%)`;
const HCAP: Record<number, number> = { 1: 270, 2: 170, 3: 125 };

export const ReciteEggs: React.FC<SceneProps> = ({ shot, t: c }) => {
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
        const eh = Math.min(cell.pitch * 0.8, HCAP[Math.min(3, cell.rows)]);
        const ew = eh / 1.32;
        const lh = eh * 1.18;
        const grow = Math.min(1, popIn(c + 0.5 - k * 0.04, 0.45)) * out;
        if (grow < 0.01) return null;
        const t = c - at;
        const wob = t < 0 ? Math.sin(t * (22 + 20 * clamp01(1 + t))) * 9 * smooth((t + 1.1) / 1.0) : 0;
        const crack = clamp01((t + 0.5) / 0.45);
        const fly = Math.max(0, t) / 0.9;
        const topFade = 1 - smooth((t - 0.5) / 0.4);
        const pp = t < 0 ? 0 : popIn(t - 0.05, 0.6);
        const m: Motion = { h: -(1 - Math.min(1.0, pp)) * lh * 0.62, sx: 1, sy: 1, scale: t < 0.05 ? 0 : 1 };
        const body = (clip: string, fx = 0, fy = 0, rot = 0, op = 1) => (
          <div
            style={{
              position: "absolute",
              left: cell.x - ew / 2 + fx,
              top: cell.floor - eh + fy,
              width: ew,
              height: eh,
              opacity: op,
              scale: grow,
              rotate: `${rot + (clip === TOP || t < 0 ? wob : 0)}deg`,
              transformOrigin: "50% 100%",
              clipPath: clip,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50% 50% 50% 50% / 62% 62% 38% 38%",
                background: `radial-gradient(circle at 34% 26%, #FFFFFF 0 6%, ${rgba("#FFFFFF", 0)} 22%), radial-gradient(circle at 28% 64%, ${L.color} 0 7%, transparent 8%), radial-gradient(circle at 70% 52%, ${L.color} 0 6%, transparent 7%), radial-gradient(circle at 52% 82%, ${L.color} 0 8%, transparent 9%), radial-gradient(circle at 60% 24%, ${L.color} 0 5%, transparent 6%), linear-gradient(160deg, ${lighten(L.color, 0.62)}, ${lighten(L.color, 0.3)})`,
                border: `${Math.max(4, ew * 0.035)}px solid #FFFFFF`,
                boxShadow: `inset -${ew * 0.1}px -${ew * 0.1}px 0 ${rgba(mix(L.color, "#000000", 0.2), 0.14)}`,
              }}
            />
          </div>
        );
        const wobBottom = t < 0 ? wob : 0;
        return (
          <React.Fragment key={L.upper}>
            <div style={{ position: "absolute", left: cell.x - ew * 0.5, top: cell.floor - 10, width: ew, height: 22, borderRadius: "50%", background: rgba(ink, 0.16), scale: grow }} />
            {t < 0 ? (
              <>
                {body("none", 0, 0, 0, 1)}
                {crack > 0 ? (
                  <svg width={ew} height={eh} style={{ position: "absolute", left: cell.x - ew / 2, top: cell.floor - eh, scale: grow, rotate: `${wobBottom}deg`, transformOrigin: "50% 100%" }} viewBox="0 0 100 100" preserveAspectRatio="none">
                    <polyline points="0,46 12.5,58 25,46 37.5,58 50,46 62.5,58 75,46 87.5,58 100,46" fill="none" stroke={rgba(ink, 0.55)} strokeWidth={2.4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - crack} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                ) : null}
              </>
            ) : (
              <>
                {t >= 0.05 ? <Performer i={i} k={k} at={at + 0.05} c={c} exitAt={exitAt} dance={dance} x={cell.x} y={cell.floor - eh * 0.53} h={lh} m={m} bob={3} shadow={false} /> : null}
                {body(BOTTOM)}
                {topFade > 0.01 ? body(TOP, (k % 2 ? 1 : -1) * 110 * backOut(fly), -(eh * 1.1) * Math.sin(Math.min(1, fly) * Math.PI * 0.62) + 40 * fly * fly, (k % 2 ? 1 : -1) * 260 * fly, topFade) : null}
                {/* shell chips */}
                {t < 0.8
                  ? Array.from({ length: 6 }, (_, d) => {
                      const a = (d / 6) * Math.PI + 0.3;
                      const u = t / 0.8;
                      return <div key={d} style={{ position: "absolute", left: cell.x + Math.cos(a) * ew * (0.4 + 0.9 * u) - 8, top: cell.floor - eh * 0.55 - Math.sin(a) * eh * 0.7 * u + 90 * u * u - 8, width: 16 * (1 - u * 0.5), height: 16 * (1 - u * 0.5), background: lighten(L.color, 0.6), border: "3px solid #FFFFFF", borderRadius: 4, rotate: `${u * 300 + d * 40}deg`, opacity: 1 - u }} />;
                    })
                  : null}
              </>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};
