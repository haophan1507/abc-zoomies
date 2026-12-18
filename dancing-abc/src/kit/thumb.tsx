// The parts of YouTube thumbnails (a format's Thumbnail, src/formats/types.ts): big lettering, a character cut out in
// white, the badge with the letter set's name. Everything stands at a place of its own on a 1920x1080 page.
import React from "react";
import { AbsoluteFill } from "remotion";
import { loadFont as chewy } from "@remotion/google-fonts/Chewy";
import { loadFont as luckiest } from "@remotion/google-fonts/LuckiestGuy";
import { loadFont as rammetto } from "@remotion/google-fonts/RammettoOne";
import { loadFont as sniglet } from "@remotion/google-fonts/Sniglet";
import { loadFont as titan } from "@remotion/google-fonts/TitanOne";
import { Character } from "./characters/Character";
import { still, type PoseName } from "./poses";
import { WordArt } from "./WordArt.tsx";

const latin = { weights: ["400" as const], subsets: ["latin" as const] };
/** asked for by a thumbnail only, when it is drawn: a video's render never waits for these fonts */
export const THUMB_FONTS = {
  zoom: () => luckiest("normal", latin).fontFamily,
  sing: () => titan("normal", latin).fontFamily,
  apple: () => rammetto("normal", latin).fontFamily,
  family: () => chewy("normal", latin).fontFamily,
  find: () => sniglet("normal", { weights: ["800"], subsets: ["latin"] }).fontFamily,
};
export const THUMB_INK = "#1C1240";
const INK = THUMB_INK;
/** a white cut-out edge and a soft shadow, for a drawing that is no character */
export const THUMB_EDGE = "drop-shadow(9px 0 0 #fff) drop-shadow(-9px 0 0 #fff) drop-shadow(0 9px 0 #fff) drop-shadow(0 -9px 0 #fff) drop-shadow(0 14px 10px rgba(20,10,50,.35))";

/** Chunky lettering: dark edge, white edge, colored face, each character a little askew. */
export const Big: React.FC<{ t: string; x: number; y: number; size: number; font: keyof typeof THUMB_FONTS; colors: string[]; rot?: number; skew?: number; wob?: number; grow?: number; ink?: string; gap?: number; center?: boolean }> = ({
  t, x, y, size, font, colors, rot = 0, skew = 0, wob = 4, grow = 0, ink = INK, gap = 0, center,
}) => {
  const layer = (stroke: number, stroked: string | null, dy: number) => (
    <div style={{ position: "absolute", left: 0, top: dy, whiteSpace: "nowrap", translate: center ? "-50% 0" : undefined }}>
      {t.split("").map((ch, k) => (
        <span
          key={k}
          style={{
            display: "inline-block", whiteSpace: "pre", fontFamily: THUMB_FONTS[font](), fontWeight: font === "find" ? 800 : 400, lineHeight: 1,
            fontSize: size * (1 + grow * k), marginRight: gap, rotate: `${k % 2 ? wob : -wob}deg`, translate: `0 ${(k % 2 ? 1 : -1) * size * 0.02}px`,
            color: stroked ?? colors[k % colors.length], WebkitTextStroke: stroke ? `${stroke}px ${stroked}` : undefined, strokeLinejoin: "round", paintOrder: "stroke fill",
          }}
        >
          {ch}
        </span>
      ))}
    </div>
  );
  return (
    <div style={{ position: "absolute", left: x, top: y, transformOrigin: "0 50%", transform: `rotate(${rot}deg) skewX(${skew}deg)` }}>
      {layer(size * 0.3, ink, size * 0.07)}
      {layer(size * 0.3, ink, 0)}
      {layer(size * 0.15, "#FFFFFF", 0)}
      {layer(0, null, 0)}
    </div>
  );
};

/** A character with a white cut-out edge, so it stands off any backdrop. */
export const Star: React.FC<{ u: string; x: number; foot: number; h: number; pose: PoseName; rot?: number; edge?: number }> = ({ u, x, foot, h, pose, rot = 0, edge = 7 }) => (
  <AbsoluteFill
    style={{
      filter: `${edge ? `drop-shadow(${edge}px 0 0 #fff) drop-shadow(-${edge}px 0 0 #fff) drop-shadow(0 ${edge}px 0 #fff) drop-shadow(0 -${edge}px 0 #fff) ` : ""}drop-shadow(0 14px 10px rgba(20,10,50,.35))`,
    }}
  >
    <Character upper={u} look={still(pose)} x={x} footY={foot} height={h} rot={rot} />
  </AbsoluteFill>
);

/** A word's picture, cut out in white like the characters. */
export const Picture: React.FC<{ word: string; x: number; y: number; size: number; rot?: number }> = ({ word, x, y, size, rot = 0 }) => (
  <WordArt word={word} size={size} style={{ position: "absolute", left: x, top: y, rotate: `${rot}deg`, filter: THUMB_EDGE }} />
);

/** Name of the letter set, for the grown-up choosing the video. Never in the lower right (YouTube's duration label). */
export const Badge: React.FC<{ t: string; x: number; y: number; bg: string; fg?: string; rot?: number }> = ({ t, x, y, bg, fg = "#fff", rot = -3 }) => (
  <div style={{ position: "absolute", left: x, top: y, rotate: `${rot}deg`, background: bg, color: fg, fontFamily: THUMB_FONTS.sing(), fontSize: 66, lineHeight: 1, padding: "16px 34px 20px", borderRadius: 60, border: "9px solid #fff", boxShadow: `0 8px 0 ${INK}55`, whiteSpace: "nowrap" }}>{t}</div>
);

export const Rays: React.FC<{ cx: number; cy: number; n: number; color: string; duty?: number; inner?: number }> = ({ cx, cy, n, color, duty = 0.5, inner = 0 }) => (
  <svg width={1920} height={1080} style={{ position: "absolute" }}>
    {Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2 + 0.1, b = a + ((Math.PI * 2) / n) * duty * (inner ? 0.5 + ((k * 7) % 5) / 6 : 1), r = 2400, i = inner * (1 + ((k * 5) % 7) / 6);
      const m = (a + b) / 2;
      return <path key={k} fill={color} d={`M${cx + Math.cos(m) * i} ${cy + Math.sin(m) * i}L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}L${cx + Math.cos(b) * r} ${cy + Math.sin(b) * r}Z`} />;
    })}
  </svg>
);

export const Note: React.FC<{ x: number; y: number; s: number; c: string; rot?: number; two?: boolean }> = ({ x, y, s, c, rot = 0, two }) => (
  <svg viewBox="-10 -10 120 120" width={s} height={s} style={{ position: "absolute", left: x, top: y, rotate: `${rot}deg`, overflow: "visible" }}>
    {[["#fff", 16], [c, 0]].map(([col, w]) => (
      <g key={String(col)} fill={String(col)} stroke={String(col)} strokeWidth={Number(w)} strokeLinejoin="round">
        {two ? <path d="M28 12 L96 0 V74 H84 V30 L40 38 V88 H28Z" /> : <path d="M44 0 H56 Q60 24 88 32 Q92 52 78 62 Q78 44 56 42 V84 H44Z" />}
        <ellipse cx={two ? 24 : 38} cy={86} rx={18} ry={14} />
        {two ? <ellipse cx={80} cy={74} rx={18} ry={14} /> : null}
      </g>
    ))}
  </svg>
);
