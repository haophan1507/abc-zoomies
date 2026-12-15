// Group line, "circle" style: the letters drop onto a ring on the floor and the ring turns slowly; each letter hops and
// waves as it passes the front, one on every step of the beat. At most 13 stand in the ring at once: a bigger group
// comes in turns (a short line shows only the first turn).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { DANCE } from "../../../kit/acts/danceOrder";
import type { SceneProps } from "./registry";

const MAX_RING = 13; // a whole alphabet in two turns
const MIN_TURN = 8; // beats a turn of the ring needs at least
const CX = W / 2;
const CY = 790; // centre of the ring on the floor
const DROP_STEP = 0.12;
const HOP_T = 0.9;
const OVERLAP = 1.3; // beats a turn comes in before the one before it ends

/**
 * The angle on an ellipse (x = rx cos a, y = ry sin a) a fraction f of the way round from the front, measured along the
 * curve: spots evenly spread along the ring, so the narrow ends hold fewer letters than angles would put there.
 */
const angleAt = (f: number, rx: number, ry: number) => {
  const N = 240;
  const len: number[] = [0];
  for (let j = 1; j <= N; j++) {
    const a = Math.PI / 2 + ((j - 0.5) / N) * 2 * Math.PI;
    len.push(len[j - 1] + Math.hypot(rx * Math.sin(a), ry * Math.cos(a)));
  }
  const want = (((f % 1) + 1) % 1) * len[N];
  let j = 1;
  while (j < N && len[j] < want) j++;
  const part = (want - len[j - 1]) / (len[j] - len[j - 1] || 1);
  return Math.PI / 2 + ((j - 1 + part) / N) * 2 * Math.PI;
};

/** the letters of one turn in a ring, `len` beats long; c = beats since the turn began */
const Ring: React.FC<{ ids: number[]; c: number; len: number }> = ({ ids, c, len }) => {
  const { letters } = useSet();
  const n = ids.length;
  const rx = Math.min(720, 200 + n * 56);
  const ry = rx * 0.27;
  const h = n <= 4 ? 320 : n <= 8 ? 280 : 245;
  // a letter reaches the front every `step` beats, so the front hops land on the beat
  const step = n <= 6 ? 4 : 2;
  // the ring starts to turn as the first letter lands; the others drop onto their moving spots
  const spinFrom = 0.2 + DROP_TOTAL;
  const spin = Math.max(0, c - spinFrom) / step; // letters passed by the front so far
  const exitAt = len - 1.5;
  const sched: Sched = [[-9, "stand"]];
  for (let b = Math.ceil(spinFrom / 2) * 2, j = 0; b < exitAt; b += 2, j++) sched.push([b, DANCE[j % DANCE.length]]);
  const placed = ids.map((i, k) => {
    // k = 0 stands at the front when the ring starts to turn, the next ones to its right (A B C reads on): the front moves left
    const a = angleAt((spin - k) / n, rx, ry);
    const depth = (Math.sin(a) + 1) / 2; // 1 = at the front
    return { i, k, x: CX + rx * Math.cos(a), y: CY + ry * Math.sin(a), s: 0.74 + 0.26 * depth };
  });
  // the back ones first, so the front ones stand before them
  placed.sort((p, q) => p.y - q.y);
  return (
    <>
      {/* the ring on the floor */}
      <div
        style={{
          position: "absolute",
          left: CX - rx - 60,
          top: CY - ry - 22,
          width: (rx + 60) * 2,
          height: (ry + 22) * 2,
          borderRadius: "50%",
          border: "10px solid rgba(255,255,255,0.55)",
          background: "rgba(255,255,255,0.18)",
          opacity: smooth(c / 0.8) * (1 - smooth((c - exitAt) / 0.8)),
        }}
      />
      {placed.map(({ i, k, x, y, s }) => {
        const L = letters[i];
        const height = h * s;
        const t = c - 0.2 - k * DROP_STEP;
        if (t < 0) return null;
        const te = c - exitAt - k * 0.05;
        // the front hop: letter k is at the front after k, k + n, k + 2n… letters have passed
        const pass = c >= spinFrom ? spinFrom + (k + n * Math.round((spin - k) / n)) * step : Infinity;
        const u = (c - pass) / HOP_T;
        const hop = u > 0 && u < 1 && te < 0 ? Math.sin(Math.PI * u) : 0;
        let m: Motion;
        let look: Look;
        if (te >= 0) {
          m = leave(te, 160);
          look = still("jump");
        } else if (t < DROP_TOTAL) {
          m = drop(t, 700);
          look = still(t < FALL ? "jump" : "stand");
        } else {
          m = idle(c + k * 0.25, 7);
          m = { ...m, h: m.h + 110 * hop, sy: m.sy + 0.05 * hop, sx: m.sx - 0.03 * hop };
          look = hop > 0.05 ? still("wave") : poseAt(sched, c);
        }
        return (
          <React.Fragment key={L.upper}>
            <Puff x={x} y={y} t={t - FALL} spread={height * 0.5} />
            <Actor upper={L.upper} look={look} x={x} footY={y} height={height} m={m} rot={Math.sin(c * Math.PI * 0.5 + k) * 3} />
            <Sparkle x={x} y={y - 150 - height * 0.5} t={te - SPARKLE_AT} color={L.color} size={height * 0.6} />
          </React.Fragment>
        );
      })}
    </>
  );
};

export const GroupCircle: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const turns = Math.max(1, Math.min(Math.ceil(ids.length / MAX_RING), Math.floor(len / MIN_TURN)));
  // even turns, each as full as it may be (26 in three turns = 9 + 9 + 8; in two, 13 + 13)
  const per = Math.min(MAX_RING, Math.ceil(ids.length / turns));
  const turnLen = len / turns;
  // the next turn drops in while the one before leaves, so the stage is never empty between them
  const from = (k: number) => Math.max(0, k * turnLen - OVERLAP);
  const on = Array.from({ length: turns }, (_, k) => k).filter((k) => t >= from(k) && (t < (k + 1) * turnLen || k === turns - 1));
  return (
    <>
      {on.map((k) => (
        <Ring key={k} ids={ids.slice(k * per, (k + 1) * per)} c={t - from(k)} len={(k + 1) * turnLen - from(k)} />
      ))}
    </>
  );
};
