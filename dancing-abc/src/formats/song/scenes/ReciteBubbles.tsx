// Recital, "bubbles" style: every letter floats up from the bottom of the frame inside its own soap bubble, drifting a
// little from side to side; the bubble pops on the beat its name is sung and the letter drops the last bit onto its place
// in the row. Once all are down they dance, then spring away. More than 9 letters: two or three rows.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { clamp01, idle, smooth } from "../../../kit/motion";
import { still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { Home } from "../../../kit/acts/Chorus";
import type { SceneProps } from "./registry";
import { danceSched, LandedLetter } from "./landing";
import { rowPlaces, rowSizes } from "./rowSplit";

const PER_ROW = 9;
const RISE_T = 1.7; // beats a bubble takes to float up (less for the first names, which come soon)
const FEET = [[FOOT_Y - 40], [640, FOOT_Y - 40], [470, 720, FOOT_Y - 40]];

export const ReciteBubbles: React.FC<SceneProps> = ({ shot, t: c }) => {
  const calls = shot.calls;
  const len = shot.beats;
  const { letters } = useSet();
  const sizes = rowSizes(calls.length, PER_ROW);
  const places = rowPlaces(calls.length, PER_ROW);
  const feet = FEET[Math.min(sizes.length, 3) - 1];
  const most = Math.max(...sizes);
  const gap = Math.min(190, 1760 / most);
  const h = Math.min(sizes.length === 1 ? 260 : 200, gap * 1.25);
  const homes: Home[] = calls.map((_, k) => {
    const p = places[k];
    return { x: 960 + (p.col - (p.per - 1) / 2) * gap, y: feet[p.row], h };
  });
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  return (
    <>
      {calls.map(({ i, at }, k) => {
        const home = homes[k];
        const L = letters[i];
        const T = Math.min(RISE_T, at + 0.5);
        const u = (c - (at - T)) / T;
        if (u < 0 || c >= at + 0.55) return null;
        const r = home.h * 0.66;
        const pop = clamp01((c - at) / 0.5);
        // the bubble ends a hand above the spot, the letter in its middle
        const end = home.y - home.h * 0.55 - 70;
        const cy = end + (1080 + r - end) * (1 - smooth(u));
        const cx = home.x + Math.sin(c * 2.2 + k * 1.3) * 26 * (1 - smooth(u));
        if (pop > 0) {
          // the pop: a ring and a few droplets, then the letter is on its own
          const ring = r * (1 + 0.8 * pop);
          return (
            <React.Fragment key={L.upper}>
              <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                <circle cx={cx} cy={cy} r={ring} fill="none" stroke="#FFFFFF" strokeWidth={8 * (1 - pop)} opacity={1 - pop} />
                {Array.from({ length: 8 }, (_, d) => {
                  const a = (d / 8) * 2 * Math.PI;
                  return <circle key={d} cx={cx + Math.cos(a) * r * (1 + 0.9 * pop)} cy={cy + Math.sin(a) * r * (1 + 0.9 * pop)} r={9 * (1 - pop)} fill="#FFFFFF" opacity={0.9} />;
                })}
              </svg>
            </React.Fragment>
          );
        }
        return (
          <React.Fragment key={L.upper}>
            <Actor upper={L.upper} look={still("wave")} x={cx} footY={cy + home.h * 0.34} height={home.h * 0.72} m={idle(c + k * 0.3, 4)} rot={Math.sin(c * 2 + k) * 6} />
            <div
              style={{
                position: "absolute",
                left: cx - r,
                top: cy - r,
                width: r * 2,
                height: r * 2,
                borderRadius: "50%",
                background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.12) 28%, ${rgba(lighten(L.color, 0.4), 0.18)} 70%, ${rgba(lighten(L.color, 0.4), 0.45)} 100%)`,
                border: "5px solid rgba(255,255,255,0.85)",
                scale: `${1 + Math.sin(c * 5 + k) * 0.02} ${1 - Math.sin(c * 5 + k) * 0.02}`,
              }}
            />
          </React.Fragment>
        );
      })}
      {calls.map(({ i, at }, k) => (
        <LandedLetter key={i} i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} home={homes[k]} fallH={90} landed={at} />
      ))}
    </>
  );
};
