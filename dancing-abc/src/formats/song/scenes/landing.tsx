// A letter of a recital that lands on its spot as its name is sung, waves, then dances with the others and springs away
// at `exitAt` (the part of ReciteRainbow the newer recital scenes share). c = beats into the line; `at` = beat its name is sung.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { Home } from "../../../kit/acts/Chorus";

/** the dance every landed letter shares: from two beats after the last name until the exit */
export const danceSched = (lastCall: number, exitAt: number): Sched => {
  const sched: Sched = [[-9, "jump"]];
  for (let b = Math.ceil((lastCall + 2) / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  return sched;
};

export const LandedLetter: React.FC<{ i: number; k: number; at: number; c: number; exitAt: number; dance: Sched; home: Home; fallH?: number; landed?: number }> = ({ i, k, at, c, exitAt, dance, home, fallH = 600, landed }) => {
  const { letters } = useSet();
  const L = letters[i];
  const t = c - (landed ?? at - FALL); // `landed` = beat the fall begins (default: lands exactly on its name)
  if (t < 0) return null;
  const own: Sched = [[-9, "jump"], [at - 0.05, "wave"], [at + 1.5, "stand"], ...dance.slice(1)];
  let look = poseAt(own, c);
  let m: Motion;
  let rot = 0;
  const te = c - exitAt - k * 0.03;
  if (te >= 0) {
    m = leave(te, 170);
    look = poseAt([[-(poseAt(own, c - te).since ?? 9), look.pose], [0.1, "jump"]], te);
  } else if (t < DROP_TOTAL) m = drop(t, fallH);
  else {
    m = idle(c, 6);
    if (look.pose === "jump") m = { ...m, h: 30 * Math.abs(Math.sin(Math.PI * c)) };
    rot = Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4 * smooth((c - at - 1) / 0.5);
  }
  return (
    <>
      <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
      <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
      <Sparkle x={home.x} y={home.y - 120 - home.h * 0.5} t={te - SPARKLE_AT} color={L.color} size={home.h * 0.6} />
    </>
  );
};
