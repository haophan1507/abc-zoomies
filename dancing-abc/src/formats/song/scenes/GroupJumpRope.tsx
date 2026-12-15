// Group line, "jump rope" style: the letters drop into a row and a long skipping rope starts to turn around them; the
// whole row jumps together on every beat as the rope passes under their feet. As the line ends the rope stops and they
// spring away. More than 9 letters: two rows, each with its own rope, the back row smaller.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, smooth, SPARKLE_AT, wobble, type Motion } from "../../../kit/motion";
import { poseAt, still, type Look } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, W } from "../../../kit/stage";
import { LetterRow } from "../../../kit/acts/Chorus";
import type { SceneProps } from "./registry";
import { rowSizes } from "./rowSplit";

const ONE_ROW = 9;
const DROP_STEP = 0.15;
const JUMP = 0.56; // beats a jump lasts, centred on the beat
const ROPE_END = 70; // px in from the frame edge that the rope's ends are held

type Row = { ids: number[]; foot: number; h: number; gap: number; first: number };

/** the rope of a row: a curve from end to end; spin = turns since it started (whole = under the feet) */
const Rope: React.FC<{ row: Row; spin: number; front: boolean; fade: number }> = ({ row, spin, front, fade }) => {
  const hands = row.foot - row.h * 0.45;
  const below = row.foot + 18 - hands; // how far the middle swings below the hands
  const above = row.h * 0.95; // and above
  const a = spin * 2 * Math.PI;
  const inFront = Math.sin(a) < 0; // first half of each turn: going up at the back; second half: coming down in front
  if (inFront !== front || fade <= 0) return null;
  const mid = hands + (Math.cos(a) >= 0 ? below : above) * Math.cos(a);
  const x0 = ROPE_END;
  const x1 = W - ROPE_END;
  // a quadratic curve whose middle passes through `mid`
  const ctrl = 2 * mid - hands;
  return (
    <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, opacity: fade }}>
      <path d={`M ${x0} ${hands} Q ${W / 2} ${ctrl} ${x1} ${hands}`} fill="none" stroke="#FFFFFF" strokeWidth={front ? 14 : 10} strokeLinecap="round" />
      {[x0, x1].map((x) => (
        <rect key={x} x={x - 14} y={hands - 34} width={28} height={68} rx={12} fill="#F6C445" stroke="#FFFFFF" strokeWidth={5} />
      ))}
    </svg>
  );
};

export const GroupJumpRope: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { letters } = useSet();
  const { ids, beats: len } = shot;
  const sizes = rowSizes(ids.length, ids.length <= ONE_ROW ? ONE_ROW : Math.ceil(ids.length / 2));
  const rows: Row[] = [];
  sizes.forEach((n, r) => {
    const two = sizes.length > 1;
    const back = two && r === 0;
    const gap = Math.min(n <= 4 ? 340 : n <= 6 ? 270 : 215, 1640 / n) * (back ? 0.85 : 1);
    // two full rows stand close: a little smaller, so neighbours do not hide each other
    const h = (n <= 4 ? 300 : n <= 6 ? 270 : two ? Math.min(190, (gap / (back ? 0.85 : 1)) * 1.25) : 235) * (back ? 0.82 : 1);
    rows.push({ ids: ids.slice(r === 0 ? 0 : sizes[0], r === 0 ? sizes[0] : undefined), foot: back ? 660 : FOOT_Y, h, gap, first: r === 0 ? 0 : sizes[0] });
  });
  const exitAt = len - 1.5;
  const landed = 0.2 + (ids.length - 1) * DROP_STEP + DROP_TOTAL;
  // the rope turns once a beat from a whole beat after everyone has landed, and stops (under the feet) before the exit
  const ropeFrom = Math.ceil(landed + 0.3);
  const ropeTo = Math.max(ropeFrom, Math.floor(exitAt - 0.3));
  const spin = Math.max(0, Math.min(c, ropeTo) - ropeFrom);
  const ropeFade = smooth((c - 0.6) / 0.5) * (1 - smooth((c - exitAt) / 0.6));
  // everyone jumps when the rope is under them: on each beat from the first turn to the last
  const near = Math.round(c);
  const jumping = near > ropeFrom && near <= ropeTo;
  const ju = (c - near + JUMP / 2) / JUMP; // all together
  const jump = jumping && ju > 0 && ju < 1 ? Math.sin(Math.PI * ju) : 0;
  const land = jumping ? wobble(c - near - JUMP / 2, 0.08) : 0;
  return (
    <>
      {sizes.length === 1 ? (
        <LetterRow c={c} ids={ids} xs={rows[0].ids.map((_, k) => W / 2 + (k - (rows[0].ids.length - 1) / 2) * rows[0].gap)} top={300} size={150} outAt={len - 1.7} dropStep={DROP_STEP} callStart={0} callStep={0} callAt={ids.map(() => null)} />
      ) : null}
      {rows.map((row, r) => (
        <React.Fragment key={`r${r}`}>
          <Rope row={row} spin={spin} front={false} fade={ropeFade} />
          {row.ids.map((i, j) => {
            const k = row.first + j;
            const L = letters[i];
            const x = W / 2 + (j - (row.ids.length - 1) / 2) * row.gap;
            const t = c - 0.2 - k * DROP_STEP;
            if (t < 0) return null;
            const te = c - exitAt - k * 0.05;
            let m: Motion;
            let look: Look;
            if (te >= 0) {
              m = leave(te, 170);
              look = still("jump");
            } else if (t < DROP_TOTAL) {
              m = drop(t, 700);
              look = still(t < FALL ? "jump" : "stand");
            } else {
              m = idle(c + k * 0.2, jump > 0 ? 0 : 5);
              m = { ...m, h: m.h + row.h * 0.32 * jump, sx: m.sx + (jump > 0 ? 0 : land), sy: m.sy - (jump > 0 ? 0 : land) };
              // arms up in the air, a wave on every fourth beat on the ground
              look = jump > 0.15 ? still("jump") : poseAt([[-9, "stand"], [ropeFrom, Math.floor(c) % 4 === 0 ? "wave" : "stand"]], c);
            }
            return (
              <React.Fragment key={L.upper}>
                <Puff x={x} y={row.foot} t={t - FALL} spread={row.h * 0.5} />
                <Actor upper={L.upper} look={look} x={x} footY={row.foot} height={row.h} m={m} />
                <Sparkle x={x} y={row.foot - 120 - row.h * 0.5} t={te - SPARKLE_AT} color={L.color} size={row.h * 0.6} />
              </React.Fragment>
            );
          })}
          <Rope row={row} spin={spin} front fade={ropeFade} />
        </React.Fragment>
      ))}
    </>
  );
};
