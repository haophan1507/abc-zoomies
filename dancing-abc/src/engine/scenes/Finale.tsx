// Final chorus and goodbye: all 26 drop in, roll call A to Z, then sparkle away.
import React from "react";
import { Confetti } from "../fx/Confetti";
import { clamp01, popIn } from "../motion";
import { useSet } from "../SetContext";
import { outlineText, slotX, W } from "../stage";
import { Group, LetterRow, type Home } from "./Chorus";

const FIN_ROWS = [9, 9, 8];
const FIN_FOOT = [600, 790, 985];
const finHomes: Home[] = (() => {
  const out: Home[] = [];
  FIN_ROWS.forEach((n, r) => {
    for (let k = 0; k < n; k++) out.push({ x: W / 2 + (k - (n - 1) / 2) * 198, y: FIN_FOOT[r], h: 175 + r * 10 });
  });
  return out;
})();
const IDS = Array.from({ length: 26 }, (_, i) => i);

/** c = beats since the finale started, len = finale length (22 by default). */
export const Finale: React.FC<{ c: number; len: number }> = ({ c, len }) => {
  const { set } = useSet();
  const FIN_EXIT = len - 5.7;
  const cfg = { dropStep: 0.1, callStart: 4, callStep: 0.42 };
  const byePop = popIn(c - FIN_EXIT - 2.6, 0.7);
  return (
    <>
      <Confetti t={c} seed="fin" colors={set.palette.confetti} count={70} />
      <LetterRow c={c} ids={IDS} xs={IDS.map((k) => slotX(k))} top={70} size={60} outAt={FIN_EXIT - 0.3} {...cfg} />
      <Group c={c} len={len} ids={IDS} homes={finHomes} exitAt={FIN_EXIT} {...cfg} />
      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: 400,
          textAlign: "center",
          fontSize: 190,
          ...outlineText(set.font.family, set.palette.ink, set.palette.goodbye, 22),
          scale: byePop,
          opacity: clamp01(byePop * 2),
          translate: `0 ${Math.sin(c * Math.PI * 0.5) * 8}px`,
        }}
      >
        {set.texts.goodbye}
      </div>
    </>
  );
};
