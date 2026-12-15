import type React from "react";
import type { PoseName } from "./poses";
import type { MoveDef } from "./moves";
import type { PlaceNow } from "./places";
import type { FontMetrics } from "./characters/fontMetrics";

/** move = how the letter acts out its lyric (sets without it just dance) */
export type LetterDef = { word: string; action: string; color: string; stageColor?: string; hi?: number; move?: MoveDef };
export type SpriteMeta = Record<string, Record<PoseName, { file: string; w: number; h: number; comX: number }>>;
/** Look of a code-drawn letter character. Lengths (outlineW, limbs.width) are fractions of the character height. */
export type GlyphStyle = {
  font: string;
  weight: number;
  body: "flat" | "neon" | "jelly" | "balloon" | "crayon" | "block" | "rainbow" | "bubble" | "pixel" | "sticker" | "soft" | "comic" | "chalk" | "clay" | "felt" | "paper" | "metal" | "fur" | "bulbs" | "pattern";
  outline: string;
  outlineW: number;
  face: { eye: "dot" | "sparkle" | "pixel" | "bright" | "googly" | "button"; blush: string | null; mouth: "smile" | "open" };
  limbs: { color: string; shoe: string; width: number } | null;
  /** something standing on top of the letter, behind it: one antenna, or a horn on each top of the letter */
  topper?: { kind: "antenna" | "horns"; color: string; tip: string };
  /** measured layout of `font`; without it the Fredoka-tuned defaults apply */
  metrics?: FontMetrics;
};
/** Look of a solid 3D letter character (a puffy letter drawn with WebGL). */
export type SolidStyle = {
  /** font file under public/ (woff or ttf) the letter outlines come from */
  fontFile: string;
  /** measured layout of that font: where face, arms and legs go */
  metrics: FontMetrics;
  limb: string;
  shoe: string;
  blush: string;
  /** eyes and mouth */
  ink: string;
};
export type SetDef = {
  id: string;
  title: string;
  font: { family: string };
  letters: LetterDef[];
  character: { kind: "sprite"; meta: SpriteMeta; fallback: GlyphStyle } | { kind: "glyph"; style: GlyphStyle } | { kind: "solid"; style: SolidStyle };
  /** place = where the song is now (song maps that name places); a set that cannot draw it ignores it */
  Background: React.FC<{ beat: number; color: string; place?: PlaceNow | null }>;
  palette: { ink: string; /** face color of glyph characters; defaults to ink (set it on dark-bodied sets) */ faceInk?: string; neutralStage: string; confetti: string[]; goodbye: string; outline: string };
  texts: { goodbye: string; introCast: [string, string, string] };
  /** a mixed set (sets/mixed.ts): the set each of the 26 letters comes from, whose character draws that letter */
  from?: SetDef[];
};
