// Recital, "rainbow" style: a rainbow draws itself across the sky from left to right, and each letter lands on top of it
// as its name is sung, left to right along the arch. Once all are down they dance, then spring away and the rainbow
// fades. More than 13 letters: the first ones stand on the arch, the rest in a row on the floor under it.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { Home } from "../../../kit/acts/Chorus";
import type { SceneProps } from "./registry";

const BANDS = ["#FF5A5F", "#FF9F1C", "#FFD93D", "#6BCB77", "#4D96FF", "#9B5DE5"];
const BAND_W = 30;
const CX = W / 2;
const CY = 1060; // centre of the arch, below the floor
const R = 760; // outer edge of the arch
const FROM = 162; // degrees: where the first letter stands (left), to 180 - FROM (right)
const ON_ARCH = 13;
const DRAW_T = 1.6; // beats the rainbow takes to draw itself (from half a beat before the line)

const archHomes = (n: number): Home[] => {
  const h = Math.min(250, ((Math.PI * R * (2 * FROM - 180)) / 180 / Math.max(1, n)) * 1.05);
  return Array.from({ length: n }, (_, k) => {
    const a = ((FROM - (n === 1 ? FROM - 90 : (k * (2 * FROM - 180)) / (n - 1))) * Math.PI) / 180;
    return { x: CX + R * Math.cos(a), y: CY - R * Math.sin(a) + 6, h };
  });
};
const floorHomes = (n: number): Home[] => {
  const gap = Math.min(150, 1760 / n);
  return Array.from({ length: n }, (_, k) => ({ x: CX + (k - (n - 1) / 2) * gap, y: FOOT_Y + 15, h: Math.min(175, gap * 1.15) }));
};

export const ReciteRainbow: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const calls = shot.calls;
  const len = shot.beats;
  const n = calls.length;
  const top = Math.min(n, n > ON_ARCH ? Math.ceil(n / 2) : n);
  const homes = [...archHomes(top), ...floorHomes(n - top)];
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const sched: Sched = [[-9, "jump"]];
  for (let b = Math.ceil((lastCall + 2) / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const draw = smooth((c + 0.5) / DRAW_T);
  const fade = 1 - smooth((c - (len - 1.2)) / 0.9);
  const sweep = Math.PI * draw; // drawn from the left end, up and over
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: 0.92 * fade }}>
        {BANDS.map((col, k) => {
          const r = R - 14 - k * BAND_W;
          const ex = CX - r * Math.cos(sweep);
          const ey = CY - r * Math.sin(sweep);
          return draw > 0 ? <path key={col} d={`M ${CX - r} ${CY} A ${r} ${r} 0 0 1 ${ex} ${ey}`} fill="none" stroke={col} strokeWidth={BAND_W + 1} /> : null;
        })}
      </svg>
      {calls.map(({ i, at }, k) => {
        const L = letters[i];
        const home = homes[k];
        const t = c - (at - FALL); // lands exactly on its name
        if (t < 0) return null;
        const own: Sched = [
          [-9, "jump"],
          [at - 0.05, "wave"],
          [at + 1.5, "stand"],
          ...sched.slice(1),
        ];
        let look = poseAt(own, c);
        let m: Motion;
        let rot = 0;
        const te = c - exitAt - k * 0.03;
        if (te >= 0) {
          m = leave(te, 170);
          look = poseAt([[-(poseAt(own, c - te).since ?? 9), look.pose], [0.1, "jump"]], te);
        } else if (t < DROP_TOTAL) m = drop(t, 600);
        else {
          m = idle(c, 6);
          if (look.pose === "jump") m = { ...m, h: 30 * Math.abs(Math.sin(Math.PI * c)) };
          rot = Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4 * smooth((c - at - 1) / 0.5);
        }
        return (
          <React.Fragment key={L.upper}>
            <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
            <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
            <Sparkle x={home.x} y={home.y - 120 - home.h * 0.5} t={te - SPARKLE_AT} color={L.color} size={home.h * 0.6} />
          </React.Fragment>
        );
      })}
    </>
  );
};
