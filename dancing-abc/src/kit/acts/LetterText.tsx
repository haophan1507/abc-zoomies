// The words of a letter scene: glow behind the character, big "Aa", and the word card.
import React from "react";
import { lighten } from "../theme";
import { clamp01, popIn, smooth } from "../motion";
import { useSet } from "../SetContext";
import { CHAR_H, CHAR_X, FOOT_Y, outlineText, rgba } from "../stage";
import { highlightIndex, wordFontSize } from "../word";
import { wordArtFile } from "../wordArt.ts";
import { WordBubble } from "./WordBubble";

/** a word with a picture: the picture's round card stands between the text column and the character, on the word card */
const ART_D = Math.round(CHAR_H * 0.6);
const ART_X = CHAR_X - CHAR_H * 0.55 - ART_D / 2;
const CARD_TOP = 640;
const ART_Y = CARD_TOP - 16 - ART_D / 2;
/** …and the "Aa" moves into the room left of it, a little smaller */
const TEXT_LEFT = 110;
const ART_TEXT_W = ART_X - ART_D / 2 - 20 - TEXT_LEFT;
const ART_TEXT_SCALE = 0.85;

/**
 * i = letter index, b = beats since the bar started, exit = beat the scene starts to clear.
 * word / hi: the word card of a song line (default: the set's own word; "" hides the card).
 */
export const LetterText: React.FC<{ i: number; b: number; exit: number; word?: string; hi?: number }> = ({ i, b, exit: EXIT, word: songWord, hi: songHi }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const font = set.font.family;
  const L = letters[i];
  const word = songWord ?? L.word;
  const hi = songWord === undefined ? L.hi : highlightIndex(songWord, L.upper, songHi);
  const bigPop = popIn(b, 0.55);
  const lowPop = popIn(b - 0.45, 0.55);
  const wordPop = popIn(b - 1, 0.6);
  const textOut = 1 - smooth((b - EXIT) / 0.4);
  const float = Math.sin(b * Math.PI * 0.5) * 6;
  const glow = smooth((b + 0.2) / 0.6) * textOut;
  const art = word ? wordArtFile(word) !== null : false;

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
          left: TEXT_LEFT,
          width: art ? ART_TEXT_W : 860,
          top: 190,
          textAlign: "center",
          fontSize: 320,
          ...outlineText(font, ink, L.color, 22),
          ...(art ? { whiteSpace: "nowrap" as const } : {}),
          scale: bigPop * (0.85 + 0.15 * textOut) * (art ? ART_TEXT_SCALE : 1),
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
          top: CARD_TOP,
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

      {art ? <WordBubble word={word} color={L.color} x={ART_X} y={ART_Y} d={ART_D} pop={wordPop} out={textOut} float={-float} /> : null}
    </>
  );
};
