// Contact sheet: all 26 characters standing, with their words. For a set (setId) or a catalog font (fontId).
import React, { useState } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { Character } from "../engine/characters/Character";
import { FONT_METRICS } from "../engine/characters/fonts";
import { still } from "../engine/poses";
import { makeSetCtx, SetContext } from "../engine/SetContext";
import type { GlyphStyle, SetDef } from "../engine/types";
import { jelly } from "../sets/jelly/set";
import { SETS } from "../sets/registry";
import { FONT_CATALOG } from "./fontCatalog";

export type SheetProps = { setId?: string; fontId?: string; hand?: boolean };

const Plain: SetDef["Background"] = () => <AbsoluteFill style={{ background: "#FFF7EC" }} />;

/** Neutral look for comparing fonts: flat bodies in the jelly colors on a plain background. */
const fontSet = (fontId: string, hand: boolean): SetDef => {
  const entry = FONT_CATALOG[fontId];
  if (!entry) throw new Error(`unknown font id ${fontId}`);
  const { fontFamily } = entry.load();
  const metrics = hand ? undefined : FONT_METRICS[fontId];
  if (!hand && !metrics) throw new Error(`no metrics for ${fontId}; run npm run measure ${fontId}`);
  const style: GlyphStyle = {
    font: fontFamily,
    weight: entry.weight,
    body: "flat",
    outline: "#3A2A55",
    outlineW: 0.025,
    face: { eye: "dot", blush: "#FF8FB0", mouth: "smile" },
    limbs: { color: "#3A2A55", shoe: "#FF6F61", width: 0.028 },
    metrics,
  };
  return { ...jelly, id: `font-${fontId}`, title: `${fontFamily}${hand ? " (hand anchors)" : ""}`, character: { kind: "glyph", style }, Background: Plain };
};

export const FontSheet: React.FC<SheetProps> = ({ setId, fontId, hand = false }) => {
  const [set] = useState(() => (setId ? SETS.find((s) => s.id === setId) : fontSet(fontId ?? "", hand)));
  const [handle] = useState(() => delayRender("fonts"));
  useState(() => document.fonts.ready.then(() => continueRender(handle)));
  if (!set) throw new Error(`unknown set ${setId}`);
  const ctx = makeSetCtx(set);
  const cols = 7;
  const cw = 1920 / cols;
  return (
    <SetContext.Provider value={ctx}>
      <AbsoluteFill>
        <set.Background beat={0} color={ctx.letters[0].color} />
        {ctx.letters.map((l, i) => {
          const x = cw * ((i % cols) + 0.5);
          const foot = 230 + 262 * Math.floor(i / cols);
          return (
            <React.Fragment key={l.upper}>
              <Character upper={l.upper} look={still("stand")} x={x} footY={foot} height={185} />
              <div style={{ position: "absolute", left: x - 90, width: 180, top: foot + 4, textAlign: "center" }}>
                <span style={{ background: "#FFFFFF", borderRadius: 14, padding: "1px 14px", fontFamily: set.font.family, fontWeight: 700, fontSize: 26, color: "#2B2350", boxShadow: "0 2px 6px rgba(0,0,0,.18)" }}>{l.word}</span>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: "absolute", right: 40, bottom: 36, background: "#FFFFFF", borderRadius: 18, padding: "4px 22px", fontFamily: set.font.family, fontWeight: 700, fontSize: 44, color: "#2B2350" }}>{set.title}</div>
      </AbsoluteFill>
    </SetContext.Provider>
  );
};
