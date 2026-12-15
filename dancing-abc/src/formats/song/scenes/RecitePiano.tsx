// Recital, "piano" style: a row of big piano keys, one for each letter. As a name is sung its key is pressed and lights up
// in the letter's colour, and the letter hops down onto it. Once all are on they dance, then spring away. More than 13
// letters: two keyboards, one above the other, the first letters on the upper one.
import React from "react";
import { popIn, smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import type { Home } from "../../../kit/acts/Chorus";
import type { SceneProps } from "./registry";
import { danceSched, LandedLetter } from "./landing";
import { rowSizes } from "./rowSplit";

const PER_BOARD = 13;

type Board = { homes: Home[]; gap: number; keyH: number };

const board = (m: number, top: number, h: number, keyH: number): Board => {
  const gap = Math.min(m <= 4 ? 320 : 220, 1720 / m);
  return { homes: Array.from({ length: m }, (_, k) => ({ x: W / 2 + (k - (m - 1) / 2) * gap, y: top + 14, h: Math.min(h, gap * 1.4) })), gap, keyH };
};

export const RecitePiano: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const calls = shot.calls;
  const len = shot.beats;
  const sizes = rowSizes(calls.length, PER_BOARD);
  const boards: Board[] = sizes.map((m, r) => (sizes.length === 1 ? board(m, 760, 300, 300) : r === 0 ? board(m, 520, 170, 170) : board(m, 860, 190, 190)));
  const lastCall = Math.max(0, ...calls.map((x) => x.at));
  const exitAt = len - 1.5;
  const dance = danceSched(lastCall, exitAt);
  const where = (k: number) => {
    let r = 0;
    let j = k;
    while (j >= sizes[r]) j -= sizes[r++];
    return { b: boards[r], home: boards[r].homes[j], j };
  };
  const show = popIn(c + 0.6, 0.5) * (1 - smooth((c - (len - 0.8)) / 0.6));
  return (
    <>
      {show > 0.01 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1080, scale: show, transformOrigin: "50% 100%" }}>
          {/* white keys, each lit in its letter's colour from its name on */}
          {calls.map(({ i, at }, k) => {
            const { b, home } = where(k);
            const L = letters[i];
            const press = Math.max(0, 1 - Math.abs(c - at - 0.15) / 0.3) * (c >= at - 0.15 ? 1 : 0);
            const lit = c >= at ? Math.max(0.35, 1 - (c - at) / 1.2) : 0;
            return (
              <div
                key={L.upper}
                style={{
                  position: "absolute",
                  left: home.x - b.gap / 2 + 2,
                  width: b.gap - 4,
                  top: home.y - 14 + 10 * press,
                  height: b.keyH,
                  borderRadius: "0 0 18px 18px",
                  background: lit > 0 ? `linear-gradient(180deg, ${lighten(L.color, 0.15)}, ${lighten(L.color, 0.5 - 0.3 * lit)})` : "linear-gradient(180deg, #FFFFFF, #EDEDF2)",
                  border: "5px solid #FFFFFF",
                  boxShadow: `0 ${8 - 6 * press}px 0 ${rgba(ink, 0.22)}`,
                }}
              />
            );
          })}
          {/* black keys between them */}
          {boards.map((b, r) =>
            b.homes.slice(0, -1).map((h, j) =>
              j % 7 === 2 || j % 7 === 6 ? null : (
                <div key={`${r}-${j}`} style={{ position: "absolute", left: h.x + b.gap / 2 - b.gap * 0.17, width: b.gap * 0.34, top: h.y - 14, height: b.keyH * 0.58, borderRadius: "0 0 10px 10px", background: "#2F2F3D", border: "3px solid #FFFFFF" }} />
              ),
            ),
          )}
        </div>
      ) : null}
      {calls.map(({ i, at }, k) => (
        <LandedLetter key={i} i={i} k={k} at={at} c={c} exitAt={exitAt} dance={dance} home={where(k).home} fallH={420} />
      ))}
    </>
  );
};
