import type React from "react";
import type { PoseName } from "./poses";
import type { Cues } from "./timeline";

export type LetterDef = { word: string; action: string; color: string; stageColor?: string; hi?: number };
export type SpriteMeta = Record<string, Record<PoseName, { file: string; w: number; h: number; comX: number }>>;
// Stub: replaced in Task 6.
export type GlyphStyle = { font: string };
export type SetDef = {
  id: string;
  title: string;
  font: { family: string };
  letters: LetterDef[];
  character: { kind: "sprite"; meta: SpriteMeta; fallback: GlyphStyle } | { kind: "glyph"; style: GlyphStyle };
  Background: React.FC<{ beat: number; color: string }>;
  palette: { ink: string; neutralStage: string; confetti: string[]; goodbye: string; outline: string };
  texts: { goodbye: string; introCast: [string, string, string] };
  music: { file: string | null; bpm: number; firstBeatSec: number };
  groups?: number[][];
  cues?: Cues;
};
