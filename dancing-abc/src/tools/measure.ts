// Measures a catalog font into FontMetrics (browser only).
import type { FontMetrics } from "../engine/characters/fontMetrics";
import { measureAnchors } from "../engine/characters/measureGlyph";
import { FONT_CATALOG } from "./fontCatalog";
import { capOf, maskFromFont, widthOf } from "./maskFromFont";

export type MeasureResult = { metrics: FontMetrics; misfits: string[] };

export const measureFont = async (fontId: string): Promise<MeasureResult> => {
  const entry = FONT_CATALOG[fontId];
  if (!entry) throw new Error(`unknown font id ${fontId}; add it to src/tools/fontCatalog.ts`);
  const { fontFamily, waitUntilDone } = entry.load();
  await waitUntilDone();
  await document.fonts.load(`${entry.weight} 100px "${fontFamily}"`);
  const cap = capOf(fontFamily, entry.weight);
  const letters: FontMetrics["letters"] = {};
  const misfits: string[] = [];
  for (let i = 0; i < 26; i++) {
    const u = String.fromCharCode(65 + i);
    const w = widthOf(fontFamily, entry.weight, u);
    const { anchors, faceFits } = measureAnchors(maskFromFont(fontFamily, entry.weight, u, cap, w));
    letters[u] = { w: Math.round(w * 1000) / 1000, anchors };
    if (!faceFits) misfits.push(u);
  }
  return { metrics: { family: fontFamily, weight: entry.weight, cap: Math.round(cap * 1000) / 1000, letters }, misfits };
};
