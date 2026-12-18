// The words of an "act" letter line: an "Aa" badge top left, and below the floor the word and, when the line
// sings it, the letter's action.
import React from "react";
import { lighten } from "../theme";
import { clamp01, popIn, smooth } from "../motion";
import { useSet } from "../SetContext";
import { ACT_FOOT, ACT_H, ACT_X, outlineText, rgba, W } from "../stage";
import { highlightIndex, isSung, wordFontSize } from "../word";
import { wordArtFile } from "../wordArt.ts";
import { WordBubble } from "./WordBubble";

/** a word with a picture: its round card stands right of the character, level with the "Aa" badge on the left,
 * and above the heads of the friends who join on a repeat (ActLetter: FRIEND_H = ACT_H * 0.55, 26 px behind) */
const ART_D = Math.round(ACT_H * 0.6);
const ART_X = (ACT_X + ACT_H / 2 + W) / 2;
const ART_Y = Math.min(176 + ART_D / 2, ACT_FOOT - 26 - ACT_H * 0.55 - 24 - ART_D / 2);

/** one quick swell, t = beats since it began */
const pulse = (t: number) => (t < 0 || t > 0.35 ? 0 : Math.sin((Math.PI * t) / 0.35));

/**
 * i = letter, b = beats into the line, exit = beat the words fade, text = the line as sung, actAt = beat its action words are sung.
 * The action words belong to the letter set: they show only in a song that sings them.
 */
export const ActText: React.FC<{ i: number; b: number; exit: number; word: string; hi?: number; text?: string; actAt: number }> = ({ i, b, exit, word, hi: songHi, text, actAt }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const font = set.font.family;
  const L = letters[i];
  const hi = highlightIndex(word, L.upper, songHi);
  const out = 1 - smooth((b - exit) / 0.4);
  const badge = popIn(b + 0.2, 0.5);
  // the letter name is sung twice: the badge swells on each
  const beatOn = 1 + 0.14 * pulse(b - 0.3) + 0.14 * pulse(b - 0.75);
  const wordPop = popIn(b - 1.2, 0.5);
  const actPop = popIn(b - actAt + 0.1, 0.45);
  const wordSize = Math.min(118, wordFontSize(word) * 0.8);
  const glow = smooth((b + 0.2) / 0.6) * out;
  const art = word ? wordArtFile(word) !== null : false;

  return (
    <>
      {/* soft halo behind the character */}
      <div
        style={{
          position: "absolute",
          left: ACT_X - 430,
          top: ACT_FOOT - ACT_H / 2 - 430,
          width: 860,
          height: 860,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${lighten(L.stage, 0.78)}CC 0%, ${lighten(L.stage, 0.88)}00 66%)`,
          opacity: glow,
        }}
      />

      {/* "Aa" badge */}
      <div
        style={{
          position: "absolute",
          left: 96,
          top: 176,
          width: 330,
          height: 236,
          borderRadius: 60,
          background: "rgba(255,255,255,0.94)",
          border: `6px solid ${lighten(L.color, 0.55)}`,
          boxShadow: `0 12px 0 ${rgba(ink, 0.1)}`,
          textAlign: "center",
          scale: badge * beatOn * (0.85 + 0.15 * out),
          opacity: clamp01(badge * 2) * out,
          rotate: "-4deg",
        }}
      >
        <span style={{ fontFamily: font, fontWeight: 700, fontSize: 190, lineHeight: "226px", color: L.color }}>{L.upper}</span>
        <span style={{ fontFamily: font, fontWeight: 700, fontSize: 160, lineHeight: "226px", color: L.color, marginLeft: 8 }}>{L.lower}</span>
      </div>

      {/* the word, and beside it the action as it is sung (kept in the layout so the word does not shift) */}
      <div style={{ position: "absolute", left: 0, width: W, top: 868, height: 160, display: "flex", justifyContent: "center", alignItems: "center", gap: 44, opacity: out }}>
        {word ? (
          <div
            style={{
              height: 150,
              padding: "0 62px",
              borderRadius: 52,
              background: "rgba(255,255,255,0.95)",
              border: `6px solid ${lighten(L.color, 0.55)}`,
              boxShadow: `0 10px 0 ${rgba(ink, 0.1)}`,
              fontFamily: font,
              fontWeight: 700,
              fontSize: wordSize,
              lineHeight: "140px",
              color: ink,
              whiteSpace: "nowrap",
              scale: wordPop,
              opacity: clamp01(wordPop * 2),
            }}
          >
            {word.split("").map((ch, k) => (
              <span key={k} style={{ color: k === hi ? L.color : ink }}>
                {ch}
              </span>
            ))}
          </div>
        ) : null}
        {isSung(L.action, text) ? (
          <div style={{ fontSize: 78, whiteSpace: "nowrap", ...outlineText(font, ink, ink, 14), scale: actPop, opacity: clamp01(actPop * 2), transformOrigin: "0% 50%" }}>{L.action}</div>
        ) : null}
      </div>

      {art ? <WordBubble word={word} color={L.color} x={ART_X} y={ART_Y} d={ART_D} pop={wordPop} out={out} float={Math.sin(b * Math.PI * 0.5) * 6} /> : null}
    </>
  );
};
