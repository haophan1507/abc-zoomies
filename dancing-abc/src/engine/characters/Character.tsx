// Common character interface: picks the sprite art of the set, or a font-drawn stand-in.
import React from "react";
import { Shadow } from "../fx/Shadow";
import type { Motion } from "../motion";
import type { Look } from "../poses";
import { useSet } from "../SetContext";
import { SpriteCharacter } from "./SpriteCharacter";

export type CharacterProps = { upper: string; look: Look; x: number; footY: number; height: number; rot?: number; sx?: number; sy?: number; opacity?: number };

/** Chunky font letter with a face. Stand-in for letters without art (replaced by GlyphCharacter in Task 6). */
const FallbackChar: React.FC<CharacterProps & { font: string }> = ({ font, upper, look, x, footY, height, rot = 0, sx = 1, sy = 1, opacity = 1 }) => {
  const { set, letters } = useSet();
  const { ink, outline } = set.palette;
  const L = letters[upper.charCodeAt(0) - 65];
  const w = height * 0.82;
  const closed = look.pose === "jump" || look.pose === "action";
  const eye = (dx: number): React.CSSProperties => ({
    position: "absolute",
    left: w / 2 + dx * height - height * 0.035,
    top: height * 0.3,
    width: height * 0.07,
    height: closed ? height * 0.025 : height * 0.08,
    borderRadius: 99,
    background: ink,
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: footY - height,
        width: w,
        height,
        transformOrigin: `${w / 2}px ${height}px`,
        transform: `rotate(${rot + (look.pose === "lean" ? -8 : 0)}deg) scale(${sx}, ${sy})`,
        opacity,
      }}
    >
      <div style={{ position: "absolute", inset: 0, textAlign: "center", fontSize: height * 1.12, fontFamily: font, fontWeight: 700, lineHeight: 1, color: L.color, WebkitTextStroke: `${height * 0.022}px ${outline}`, marginTop: -height * 0.1 }}>
        {upper}
      </div>
      <div style={eye(-0.09)} />
      <div style={eye(0.09)} />
      <div style={{ position: "absolute", left: w / 2 - height * 0.2, top: height * 0.4, width: height * 0.09, height: height * 0.05, borderRadius: 99, background: "#FF9DB5" }} />
      <div style={{ position: "absolute", left: w / 2 + height * 0.11, top: height * 0.4, width: height * 0.09, height: height * 0.05, borderRadius: 99, background: "#FF9DB5" }} />
      <div style={{ position: "absolute", left: w / 2 - height * 0.04, top: height * 0.4, width: height * 0.08, height: height * 0.05, borderRadius: `0 0 ${height}px ${height}px`, background: ink }} />
      {[-1, 1].map((s) => (
        <div key={s} style={{ position: "absolute", left: w / 2 + s * height * 0.14 - height * 0.07, top: height * 0.96, width: height * 0.14, height: height * 0.07, borderRadius: 99, background: "#E8453C", border: `${height * 0.01}px solid ${outline}` }} />
      ))}
    </div>
  );
};

export const Character: React.FC<CharacterProps> = (p) => {
  const { character } = useSet().set;
  if (character.kind === "sprite") {
    if (character.meta[p.upper]) return <SpriteCharacter {...p} meta={character.meta} />;
    return <FallbackChar {...p} font={character.fallback.font} />;
  }
  return <FallbackChar {...p} font={character.style.font} />;
};

/** A character driven by a Motion (height off the floor, squash and overall scale), with its shadow. */
export const Actor: React.FC<{ upper: string; look: Look; x: number; footY: number; height: number; m: Motion; rot?: number }> = ({ upper, look, x, footY, height, m, rot = 0 }) => {
  const { ink } = useSet().set.palette;
  if (m.scale <= 0.01) return null;
  const fy = footY - m.h - (1 - m.scale) * height * 0.5; // shrink toward the middle of the body
  return (
    <>
      <Shadow x={x} y={footY} w={height * 0.55 * m.scale} lift={m.h} ink={ink} />
      <Character upper={upper} look={look} x={x} footY={fy} height={height} rot={rot} sx={m.sx * m.scale} sy={m.sy * m.scale} />
    </>
  );
};
