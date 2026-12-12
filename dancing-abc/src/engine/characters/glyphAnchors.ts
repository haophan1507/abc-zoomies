// Where the face, shoulders and hips go on each letter, in the 100-unit character space (feet at y=100).
// Arms and hips measured from rendered masks (Fredoka Bold for text bodies, the 7x9 bitmaps for pixel);
// faces searched on the same masks, then hand-placed where no stroke can hold one (I, J, L, U, and pixel faces in counters/bays).
// face = [x, y of the eye line, scale]; arms = [left x, y, right x, y] on a stroke; hips = [left x, right x] on the bottom strokes.
import type { GlyphStyle } from "../types";

export type Anchors = {
  face: [number, number, number];
  arms: [number, number, number, number];
  hips: [number, number];
};

const TEXT: Record<string, Anchors> = {
  A: { face: [0, 29, 0.9], arms: [-25.5, 48, 25.5, 48], hips: [-20.0, 20.0] },
  B: { face: [0, 12, 1.0], arms: [-29.5, 48, 28.0, 48], hips: [-13.0, 13.0] },
  C: { face: [4, 12, 1.0], arms: [-32.5, 48, 26.0, 60], hips: [-13.0, 13.0] },
  D: { face: [-1, 13, 1.0], arms: [-32.5, 48, 33.5, 48], hips: [-13.0, 13.0] },
  E: { face: [-10, 42, 1.0], arms: [-28.5, 48, 19.5, 48], hips: [-13.0, 13.0] },
  F: { face: [-11, 42, 1.0], arms: [-29.0, 48, 18.5, 48], hips: [-16.0, -8.0] },
  G: { face: [0, 13, 1.0], arms: [-35.0, 48, 34.0, 48], hips: [-13.0, 13.0] },
  H: { face: [-14, 42, 1.0], arms: [-32.0, 48, 32.0, 48], hips: [-14.5, 14.0] },
  I: { face: [0, 34, 0.72], arms: [-9.0, 48, 9.0, 48], hips: [-9.0, 8.5] },
  J: { face: [16, 30, 0.7], arms: [-21.5, 60, 24.0, 48], hips: [-13.0, 13.0] },
  K: { face: [-10, 34, 1.0], arms: [-28.0, 48, 18.5, 60], hips: [-13.0, 13.0] },
  L: { face: [-1, 70, 0.8], arms: [-25.0, 48, -7.0, 48], hips: [-13.0, 13.0] },
  M: { face: [0, 34, 1.0], arms: [-36.5, 48, 36.0, 48], hips: [-21.0, 21.0] },
  N: { face: [-12, 34, 1.0], arms: [-33.5, 48, 33.0, 48], hips: [-15.5, 14.0] },
  O: { face: [0, 12, 1.0], arms: [-37.5, 48, 37.0, 48], hips: [-13.0, 13.0] },
  P: { face: [-1, 46, 1.0], arms: [-28.5, 48, 28.0, 48], hips: [-16.0, -8.0] },
  Q: { face: [-1, 12, 1.0], arms: [-40.5, 48, 33.5, 48], hips: [-13.0, 13.0] },
  R: { face: [-1, 46, 1.0], arms: [-29.0, 48, 27.5, 48], hips: [-13.0, 13.5] },
  S: { face: [0, 41, 0.9], arms: [-22.5, 44, 25.0, 48], hips: [-13.0, 13.0] },
  T: { face: [0, 14, 1.0], arms: [-9.0, 48, 9.0, 48], hips: [-9.0, 8.5] },
  U: { face: [0, 69, 0.8], arms: [-33.5, 48, 33.5, 48], hips: [-13.0, 13.0] },
  V: { face: [0, 45, 1.0], arms: [-23.5, 48, 23.0, 48], hips: [-8.5, 8.5] },
  W: { face: [-14, 34, 1.0], arms: [-31.0, 48, 30.5, 48], hips: [-13.0, 13.0] },
  X: { face: [0, 33, 1.0], arms: [-26.5, 60, 26.0, 60], hips: [-18.0, 18.0] },
  Y: { face: [0, 34, 1.0], arms: [-21.5, 38, 22.0, 37], hips: [-9.0, 9.0] },
  Z: { face: [1, 16, 1.0], arms: [-23.0, 60, 17.0, 38], hips: [-13.0, 13.0] },
};

const PIXEL: Record<string, Anchors> = {
  A: { face: [0, 27.7, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.5, 13.5] },
  B: { face: [0, 19, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.0, 13.0] },
  C: {
    face: [4, 36.3, 0.8],
    arms: [-29.5, 48, -14.0, 48],
    hips: [-13.0, 13.0],
  },
  D: { face: [0, 36.3, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.0, 12.5] },
  E: {
    face: [8.7, 27.7, 0.8],
    arms: [-29.5, 48, 21.0, 48],
    hips: [-13.0, 13.0],
  },
  F: {
    face: [8.7, 27.7, 0.8],
    arms: [-29.5, 48, 21.0, 48],
    hips: [-17.5, -9.5],
  },
  G: { face: [0, 19, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.0, 13.0] },
  H: { face: [0, 19, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.5, 13.5] },
  I: { face: [0, 36.3, 0.8], arms: [-12.0, 48, 12.0, 48], hips: [-13.0, 13.0] },
  J: {
    face: [-13, 27.7, 0.8],
    arms: [-29.5, 56, 21.0, 48],
    hips: [-13.0, 12.5],
  },
  K: { face: [0, 10.3, 0.8], arms: [-29.5, 48, 12.0, 56], hips: [-13.5, 13.5] },
  L: {
    face: [8.7, 45, 0.8],
    arms: [-29.5, 48, -14.0, 48],
    hips: [-13.0, 13.0],
  },
  M: { face: [0, 27.7, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.5, 13.5] },
  N: { face: [0, 10.3, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.5, 13.5] },
  O: { face: [0, 36.3, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.0, 13.0] },
  P: { face: [0, 19, 0.8], arms: [-29.5, 48, 29.5, 43], hips: [-17.5, -9.5] },
  Q: { face: [0, 27.7, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [9.5, 17.5] },
  R: { face: [0, 19, 0.8], arms: [-29.5, 48, 29.5, 43], hips: [-13.5, 13.5] },
  S: {
    face: [8.7, 27.7, 0.8],
    arms: [-20.5, 43, 29.5, 56],
    hips: [-13.0, 13.0],
  },
  T: { face: [0, 12, 0.8], arms: [-12.0, 48, 12.0, 48], hips: [-12.5, 12.5] },
  U: { face: [0, 36.3, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.0, 13.0] },
  V: { face: [0, 27.7, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-4.0, 4.0] },
  W: { face: [0, 19, 0.8], arms: [-29.5, 48, 29.5, 48], hips: [-13.5, 13.5] },
  X: { face: [0, 36.3, 0.8], arms: [-20.5, 56, 21.0, 56], hips: [-13.5, 13.5] },
  Y: { face: [0, 45, 0.8], arms: [-12.0, 48, 12.0, 48], hips: [-12.5, 12.5] },
  Z: {
    face: [-8.7, 19, 0.8],
    arms: [-29.5, 56, 12.0, 43],
    hips: [-13.0, 13.0],
  },
};

/** Anchors for a letter; letters outside A-Z fall back to a guess from the glyph half-width. */
export const anchorsFor = (
  upper: string,
  style: GlyphStyle,
  hw: number,
): Anchors => {
  const measured = style.metrics?.letters[upper];
  if (measured) return measured.anchors;
  const a = (style.body === "pixel" ? PIXEL : TEXT)[upper];
  if (a) return a;
  const hip = Math.max(4.5, Math.min(13, hw * 0.45));
  return {
    face: [0, 34, 1],
    arms: [-hw * 0.78, 48, hw * 0.78, 48],
    hips: [-hip, hip],
  };
};
