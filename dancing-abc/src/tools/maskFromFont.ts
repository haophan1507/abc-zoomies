// Renders a letter the way GlyphBody's <text> does and reads it back as an ink mask (browser only).
import type { Mask } from "../engine/characters/measureGlyph";

const GLYPH_TOP = 6;
const BASELINE = 84;
const MAX_W = 82;
const F = 400;

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true })!;
};

/** Ink bounding box of a letter drawn at font size F, in px relative to (center, baseline). */
const inkBox = (family: string, weight: number, upper: string) => {
  const W = 3 * F;
  const H = 2 * F;
  const g = canvas(W, H);
  g.font = `${weight} ${F}px "${family}"`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillText(upper, W / 2, 1.4 * F);
  const d = g.getImageData(0, 0, W, H).data;
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (d[(y * W + x) * 4 + 3] > 127) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
      }
  return { w: x1 - x0, top: 1.4 * F - y0 };
};

/** Cap height / font size, from the ink height of "H". */
export const capOf = (family: string, weight: number): number => inkBox(family, weight, "H").top / F;

/** Ink width / font size. */
export const widthOf = (family: string, weight: number, upper: string): number => inkBox(family, weight, upper).w / F;

/** The letter in character space (feet at 100), squeezed like glyphBox does, as a mask at px cells per unit. */
export const maskFromFont = (family: string, weight: number, upper: string, cap: number, w: number, px = 4): Mask => {
  const fs = (BASELINE - GLYPH_TOP) / cap;
  const kx = Math.min(1, MAX_W / (w * fs));
  const mw = 120 * px;
  const mh = 100 * px;
  const g = canvas(mw, mh);
  g.setTransform(px * kx, 0, 0, px, 60 * px, 0);
  g.font = `${weight} ${fs}px "${family}"`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillText(upper, 0, BASELINE);
  const d = g.getImageData(0, 0, mw, mh).data;
  const ink = new Uint8Array(mw * mh);
  for (let k = 0; k < mw * mh; k++) ink[k] = d[k * 4 + 3] > 127 ? 1 : 0;
  return { w: mw, h: mh, px, ox: -60, oy: 0, ink };
};
