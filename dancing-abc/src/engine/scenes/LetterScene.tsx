// One letter on stage: drops in, shows "Aa" + its word, waves, does its move, springs away.
import React from "react";
import { lighten } from "../../theme";
import { Actor } from "../characters/Character";
import { Puff } from "../fx/Puff";
import { Sparkle } from "../fx/Sparkle";
import { clamp01, drop, DROP_TOTAL, FALL, idle, leave, popIn, smooth, SPARKLE_AT, type Motion } from "../motion";
import { poseAt, type Sched } from "../poses";
import { useSet } from "../SetContext";
import { CHAR_H, CHAR_X, FOOT_Y, outlineText, rgba } from "../stage";
import { highlightIndex, wordFontSize } from "../word";
import { DANCE } from "./Chorus";

/** Pose plan for a letter bar of `len` beats that leaves the stage at `exit`. */
const letterSched = (len: number, exit: number): Sched => {
  const s: Sched = [
    [-9, "jump"],
    [FALL - 0.05, "stand"],
    [1, "wave"],
    [2, "action"],
  ];
  // longer bars keep dancing instead of freezing on the action pose
  if (len > 4) for (let b = 3, j = 0; b < exit; b += 2, j++) s.push([b, DANCE[j % DANCE.length]]);
  s.push([exit + 0.1, "jump"]);
  return s;
};

/** i = letter index, b = beats since the bar started, len = bar length in beats. */
/** word / hi: the word card of a song line (default: the set's own word; "" hides the card). */
export const LetterScene: React.FC<{ i: number; b: number; len: number; word?: string; hi?: number }> = ({ i, b, len, word: songWord, hi: songHi }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const font = set.font.family;
  const L = letters[i];
  const word = songWord ?? L.word;
  const hi = songWord === undefined ? L.hi : highlightIndex(songWord, L.upper, songHi);
  const EXIT = len - 0.75; // beat inside the bar where the letter springs away
  const tDrop = b + FALL;
  let m: Motion;
  if (b >= EXIT) m = leave(b - EXIT, 260);
  else if (tDrop < DROP_TOTAL) m = drop(tDrop, 950);
  else m = idle(b, 10);
  const look = poseAt(letterSched(len, EXIT), b);
  const rot = b > 0.7 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 0.7) / 0.4) : 0;

  // text
  const bigPop = popIn(b, 0.55);
  const lowPop = popIn(b - 0.45, 0.55);
  const wordPop = popIn(b - 1, 0.6);
  const textOut = 1 - smooth((b - EXIT) / 0.4);
  const float = Math.sin(b * Math.PI * 0.5) * 6;
  const glow = smooth((b + 0.2) / 0.6) * textOut;

  return (
    <>
      {/* soft colored halo behind the character */}
      <div
        style={{
          position: "absolute",
          left: CHAR_X - 420,
          top: FOOT_Y - CHAR_H / 2 - 420,
          width: 840,
          height: 840,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${lighten(L.stage, 0.72)}CC 0%, ${lighten(L.stage, 0.85)}00 66%)`,
          opacity: glow,
        }}
      />

      {/* big "Aa" */}
      <div
        style={{
          position: "absolute",
          left: 110,
          width: 860,
          top: 190,
          textAlign: "center",
          fontSize: 320,
          ...outlineText(font, ink, L.color, 22),
          scale: bigPop * (0.85 + 0.15 * textOut),
          opacity: clamp01(bigPop * 2) * textOut,
          translate: `0 ${float}px`,
        }}
      >
        {L.upper}
        <span style={{ display: "inline-block", fontSize: 270, marginLeft: 26, scale: lowPop, opacity: clamp01(lowPop * 2) }}>{L.lower}</span>
      </div>

      {/* word card: just the word */}
      {word ? <div
        style={{
          position: "absolute",
          left: 180,
          width: 720,
          top: 640,
          height: 220,
          borderRadius: 64,
          background: "rgba(255,255,255,0.94)",
          border: `6px solid ${lighten(L.color, 0.55)}`,
          boxShadow: `0 12px 0 ${rgba(ink, 0.1)}`,
          textAlign: "center",
          scale: wordPop * (0.85 + 0.15 * textOut),
          opacity: clamp01(wordPop * 2) * textOut,
          translate: `0 ${-float}px`,
        }}
      >
        <div style={{ fontFamily: font, fontWeight: 700, fontSize: wordFontSize(word), color: ink, lineHeight: "208px" }}>
          {word.split("").map((ch, k) => (
            <span key={k} style={{ color: k === hi ? L.color : ink }}>
              {ch}
            </span>
          ))}
        </div>
      </div> : null}

      <Puff x={CHAR_X} y={FOOT_Y} t={b} spread={CHAR_H * 0.55} />
      <Actor upper={L.upper} look={look} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} m={m} rot={rot} />
      <Sparkle x={CHAR_X} y={FOOT_Y - 260 - CHAR_H * 0.5} t={b - EXIT - SPARKLE_AT} color={L.color} size={240} />
    </>
  );
};
