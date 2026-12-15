// Common character interface: picks the sprite art of the set, or a code-drawn glyph character. A letter of a mixed set
// is drawn by the set it comes from, inside that set's context (its face ink and the rest of its look).
import React from "react";
import { Shadow } from "../fx/Shadow";
import type { Motion } from "../motion";
import type { Look } from "../poses";
import { setCtxOf, SetContext, useSet } from "../SetContext";
import { GlyphCharacter } from "./GlyphCharacter";
import { SolidCharacter } from "./SolidCharacter";
import { SpriteCharacter } from "./SpriteCharacter";

export type CharacterProps = { upper: string; look: Look; x: number; footY: number; height: number; rot?: number; sx?: number; sy?: number; opacity?: number };

export const Character: React.FC<CharacterProps> = (p) => {
  const own = useSet().set.from?.[p.upper.charCodeAt(0) - 65];
  if (!own) return <OwnCharacter {...p} />;
  return (
    <SetContext.Provider value={setCtxOf(own)}>
      <OwnCharacter {...p} />
    </SetContext.Provider>
  );
};

const OwnCharacter: React.FC<CharacterProps> = (p) => {
  const { set, letters } = useSet();
  const { character } = set;
  if (character.kind === "sprite" && character.meta[p.upper]) return <SpriteCharacter {...p} meta={character.meta} />;
  const color = letters[p.upper.charCodeAt(0) - 65].color;
  if (character.kind === "solid") return <SolidCharacter {...p} style={character.style} color={color} />;
  const style = character.kind === "sprite" ? character.fallback : character.style;
  return <GlyphCharacter {...p} style={style} color={color} />;
};

/**
 * A character driven by a Motion (height off the floor, squash and overall scale), with its shadow.
 * spin = degrees it turns about the middle of its body (rot turns it about its feet); opacity fades it, shadow included.
 */
export const Actor: React.FC<{ upper: string; look: Look; x: number; footY: number; height: number; m: Motion; rot?: number; spin?: number; opacity?: number }> = ({
  upper,
  look,
  x,
  footY,
  height,
  m,
  rot = 0,
  spin = 0,
  opacity = 1,
}) => {
  const { ink } = useSet().set.palette;
  if (m.scale <= 0.01) return null;
  const fy = footY - m.h - (1 - m.scale) * height * 0.5; // shrink toward the middle of the body
  const body = <Character upper={upper} look={look} x={x} footY={fy} height={height} rot={rot} sx={m.sx * m.scale} sy={m.sy * m.scale} />;
  const all = (
    <>
      <Shadow x={x} y={footY} w={height * 0.55 * m.scale} lift={m.h} ink={ink} />
      {spin ? <div style={{ position: "absolute", inset: 0, transformOrigin: `${x}px ${fy - height * 0.5}px`, rotate: `${spin}deg` }}>{body}</div> : body}
    </>
  );
  return opacity < 1 ? <div style={{ position: "absolute", inset: 0, opacity }}>{all}</div> : all;
};
