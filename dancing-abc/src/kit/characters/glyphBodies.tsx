// The letter body of a GlyphCharacter, in each GlyphStyle body variant.
// Units: the character is 100 tall, feet at y=100, glyph centered on x=0.
import React, { useId } from "react";
import type { GlyphStyle } from "../types";
import { PIXEL_FONT, PIXEL_H, PIXEL_W } from "./pixelFont";

export const GLYPH_TOP = 6;
export const BASELINE = 84;
const GLYPH_H = BASELINE - GLYPH_TOP;
const MAX_W = 82;
const CAP = 0.7; // cap height / font size (approximation, good for rounded display fonts)

// Approximate advance widths (em) of bold rounded capitals, to size the glyph and attach limbs.
const EM_W: Record<string, number> = {
  A: 0.68, B: 0.62, C: 0.64, D: 0.68, E: 0.55, F: 0.53, G: 0.68, H: 0.7, I: 0.28, J: 0.5, K: 0.63, L: 0.5, M: 0.82,
  N: 0.7, O: 0.74, P: 0.6, Q: 0.74, R: 0.62, S: 0.57, T: 0.58, U: 0.68, V: 0.66, W: 0.92, X: 0.64, Y: 0.62, Z: 0.58,
};

export type GlyphBox = { hw: number; fs: number; kx: number; pixel: boolean };

/** Font size, horizontal squeeze and half-width of the glyph for a letter. */
export const glyphBox = (upper: string, style: GlyphStyle): GlyphBox => {
  if (style.body === "pixel") return { hw: (GLYPH_H / PIXEL_H) * PIXEL_W * 0.5, fs: 0, kx: 1, pixel: true };
  const m = style.metrics?.letters[upper];
  if (style.metrics && m) {
    const fs = GLYPH_H / style.metrics.cap;
    const w = m.w * fs;
    const kx = Math.min(1, MAX_W / w);
    return { hw: (w * kx) / 2, fs, kx, pixel: false };
  }
  const fs = GLYPH_H / CAP;
  const w = (EM_W[upper] ?? 0.65) * fs;
  const kx = Math.min(1, MAX_W / w);
  return { hw: ((w * kx) / 2) * 0.92, fs, kx, pixel: false };
};

const hex = (c: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(c);
  const n = m ? parseInt(m[1], 16) : 0x888888;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** Mix color a toward b by t (0..1), both #rrggbb. */
export const mix = (a: string, b: string, t: number): string => {
  const [x, y] = [hex(a), hex(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};

const RAINBOW = ["#FF5A5A", "#FF9F3D", "#FFD43D", "#5CD65C", "#46A8F0", "#9B6CF0"];

type BodyProps = { upper: string; style: GlyphStyle; color: string; box: GlyphBox; id: string; face: [number, number, number] };

/**
 * Fills added to Fredoka glyphs so they read as the letter toddlers learn: Fredoka's B has its middle bar
 * detached from the stem, which merges the two counters into one "[C"-shaped hole. Pre-squeeze units.
 */
const PATCH: Record<string, string[]> = {
  B: ["M-10.8 38 L-2.4 38 L-1 41 L-1 47 L-2.6 50 L-10.8 50 Z"],
};

/** The letter shape itself as SVG children, with the given paint. */
const Shape: React.FC<{ upper: string; style: GlyphStyle; box: GlyphBox; dx?: number; dy?: number } & React.SVGProps<SVGTextElement>> = ({ upper, style, box, dx = 0, dy = 0, ...paint }) => {
  const maskId = `pm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  if (box.pixel) {
    const u = GLYPH_H / PIXEL_H;
    const rows = PIXEL_FONT[upper] ?? PIXEL_FONT.A;
    const { fill, stroke, strokeWidth, opacity, filter } = paint;
    const o = stroke && stroke !== "none" ? Number(strokeWidth ?? 0) / 2 : 0;
    return (
      <g opacity={opacity} filter={filter}>
        {rows.flatMap((r, j) =>
          [...r].map((ch, i) =>
            ch === "#" ? (
              <rect key={`${i}-${j}`} x={dx - box.hw + i * u - o} y={dy + GLYPH_TOP + j * u - o} width={u + 2 * o + 0.3} height={u + 2 * o + 0.3} fill={o ? (stroke as string) : (fill as string)} />
            ) : null,
          ),
        )}
      </g>
    );
  }
  const t = `translate(${dx} ${dy}) scale(${box.kx} 1)`;
  const text = (key: string, p: React.SVGProps<SVGTextElement>) => (
    <text key={key} x={0} y={BASELINE} transform={t} textAnchor="middle" fontFamily={style.font} fontWeight={style.weight} fontSize={box.fs} strokeLinejoin="round" style={{ paintOrder: "stroke" }} {...p}>
      {upper}
    </text>
  );
  const patches = /fredoka/i.test(style.font) ? (PATCH[upper] ?? []) : [];
  if (patches.length === 0) {
    // Variable fonts (Baloo 2) draw overlapping contours: one stroked+filled text would show the inner
    // contour strokes as lines inside the letter. Stroke the whole text first, then fill it on top.
    const { fill: f0, fillOpacity: fo0, stroke: st0, strokeWidth: sw0, strokeOpacity: so0, ...r0 } = paint;
    if (st0 === undefined || st0 === "none" || f0 === "none") return text("t", paint);
    return (
      <>
        {text("ts", { ...r0, fill: "none", stroke: st0, strokeWidth: sw0, strokeOpacity: so0 })}
        {text("tf", { ...r0, fill: f0, fillOpacity: fo0, stroke: "none" })}
      </>
    );
  }
  // letter + patches as one outlined shape: every stroke first, then every fill on top
  const { fill, fillOpacity, stroke, strokeWidth, strokeOpacity, ...rest } = paint;
  const stroked = stroke !== undefined && stroke !== "none";
  const path = (key: string, d: string, p: React.SVGProps<SVGPathElement>) => <path key={key} d={d} transform={t} strokeLinejoin="round" {...(rest as React.SVGProps<SVGPathElement>)} {...p} />;
  // no outline may show inside a patch (it would shine through translucent bodies)
  return (
    <>
      {stroked ? (
        <>
          <mask id={maskId} maskUnits="userSpaceOnUse" x={-200} y={-200} width={400} height={400}>
            <rect x={-200} y={-200} width={400} height={400} fill="#FFFFFF" />
            {patches.map((d, i) => path(`pm${i}`, d, { fill: "#000000", stroke: "none" }))}
          </mask>
          <g mask={`url(#${maskId})`}>
            {text("ts", { ...rest, fill: "none", stroke, strokeWidth, strokeOpacity })}
            {patches.map((d, i) => path(`ps${i}`, d, { fill: "none", stroke, strokeWidth, strokeOpacity }))}
          </g>
        </>
      ) : null}
      {text("tf", { ...rest, fill, fillOpacity, stroke: "none" })}
      {patches.map((d, i) => path(`pf${i}`, d, { fill, fillOpacity, stroke: "none" }))}
    </>
  );
};

/** Outline first (wider) then the fill, so pixel bodies get an outline too. */
const Outlined: React.FC<{ upper: string; style: GlyphStyle; box: GlyphBox; fill: string; dx?: number; dy?: number }> = ({ fill, ...p }) => {
  const ow = p.style.outlineW * 100;
  if (p.box.pixel)
    return (
      <>
        {ow > 0 ? <Shape {...p} fill="none" stroke={p.style.outline} strokeWidth={ow * 2} /> : null}
        <Shape {...p} fill={fill} />
      </>
    );
  return <Shape {...p} fill={fill} stroke={p.style.outline} strokeWidth={ow * 2} />;
};

/** Where a highlight of half-height ry can sit without touching the face (eye line ± margin), or null. */
const shineY = (face: [number, number, number], ry: number): number | null => {
  const [, fy, k] = face;
  const top = fy - 6 * k - 6;
  const bottom = fy + 16 * k + 6;
  if (GLYPH_TOP + 4 + 2 * ry <= top) return GLYPH_TOP + 4 + ry;
  if (bottom + 2 * ry <= BASELINE - 2) return bottom + ry;
  return null;
};

/** White highlight blob(s) clipped to the letter, kept clear of the face. */
const Shine: React.FC<BodyProps & { op: number }> = ({ upper, style, box, id, op, face }) => {
  const cy = shineY(face, 6.5);
  if (cy === null) return null;
  const cx = -box.hw * 0.45;
  return (
    <>
      <clipPath id={`${id}-clip`}>
        <Shape upper={upper} style={style} box={box} />
      </clipPath>
      <g clipPath={`url(#${id}-clip)`}>
        <ellipse cx={cx} cy={cy} rx={box.hw * 0.3 + 3} ry={6.5} fill="#FFFFFF" opacity={op} transform={`rotate(-25 ${cx} ${cy})`} />
        <circle cx={cx + box.hw * 0.42 + 3} cy={cy - 3} r={2} fill="#FFFFFF" opacity={op} />
      </g>
    </>
  );
};

export const GlyphBody: React.FC<BodyProps> = (p) => {
  const { upper, style, color, box, id } = p;
  const s = { upper, style, box };
  const ow = style.outlineW * 100;
  switch (style.body) {
    case "neon":
      return (
        <>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={3.5} result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <g filter={`url(#${id}-glow)`}>
            <Shape {...s} fill="none" stroke={color} strokeWidth={Math.max(ow, 1.5) * 2.4} />
            <Shape {...s} fill="none" stroke={mix(color, "#FFFFFF", 0.75)} strokeWidth={Math.max(ow, 1.5) * 1.3} />
            <Shape {...s} fill={mix(color, "#0B0820", 0.76)} />
          </g>
        </>
      );
    case "jelly":
      return (
        <>
          <Shape {...s} fill={color} fillOpacity={0.72} stroke={mix(color, "#000000", 0.3)} strokeWidth={ow * 2} />
          <Shine {...p} op={0.6} />
          <circle cx={box.hw * 0.35} cy={BASELINE - 12} r={2.2} fill="#FFFFFF" opacity={0.5} />
          <circle cx={box.hw * 0.2} cy={BASELINE - 7} r={1.4} fill="#FFFFFF" opacity={0.5} />
        </>
      );
    case "balloon":
      return (
        <>
          <radialGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" cx={-box.hw * 0.3} cy={GLYPH_TOP + GLYPH_H * 0.25} r={Math.max(box.hw * 2, GLYPH_H) * 0.85}>
            <stop offset="0%" stopColor={mix(color, "#FFFFFF", 0.6)} />
            <stop offset="45%" stopColor={color} />
            <stop offset="100%" stopColor={mix(color, "#000000", 0.35)} />
          </radialGradient>
          <Outlined {...s} fill={`url(#${id}-g)`} />
          <Shine {...p} op={0.75} />
        </>
      );
    case "crayon":
      return (
        <>
          <filter id={`${id}-rough`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency={0.9} numOctaves={2} seed={upper.charCodeAt(0)} />
            <feDisplacementMap in="SourceGraphic" scale={2.6} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <pattern id={`${id}-hatch`} width={3} height={3} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width={3} height={3} fill={color} />
            <rect width={3} height={0.9} fill={mix(color, "#FFFFFF", 0.35)} />
          </pattern>
          <g filter={`url(#${id}-rough)`}>
            <Outlined {...s} fill={`url(#${id}-hatch)`} />
          </g>
        </>
      );
    case "block": {
      const side = mix(color, "#000000", 0.35);
      const depth = [6, 5, 4, 3, 2, 1];
      return (
        <>
          <Outlined {...s} fill={side} dx={6 * 0.8} dy={6 * 0.8} />
          {depth.map((k) => (
            <Shape key={k} {...s} fill={side} dx={k * 0.8} dy={k * 0.8} />
          ))}
          <Outlined {...s} fill={color} />
        </>
      );
    }
    case "rainbow": {
      const step = 100 / RAINBOW.length;
      return (
        <>
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1={0} y1={GLYPH_TOP} x2={0} y2={BASELINE}>
            {RAINBOW.flatMap((c, i) => [<stop key={`${i}a`} offset={`${i * step}%`} stopColor={c} />, <stop key={`${i}b`} offset={`${(i + 1) * step}%`} stopColor={c} />])}
          </linearGradient>
          <Outlined {...s} fill={`url(#${id}-g)`} />
        </>
      );
    }
    case "bubble":
      return (
        <>
          <radialGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" cx={0} cy={GLYPH_TOP + GLYPH_H / 2} r={Math.max(box.hw, GLYPH_H / 2) * 1.15}>
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.35} />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity={0} />
            <stop offset="75%" stopColor="#7FE7FF" stopOpacity={0.4} />
            <stop offset="88%" stopColor="#FF9BE0" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#FFF27A" stopOpacity={0.55} />
          </radialGradient>
          {/* an almost opaque soap-film body with a thin rim, so counters read as holes; iridescence on top */}
          <Shape {...s} fill={mix(color, "#FFFFFF", 0.4)} fillOpacity={0.9} stroke={mix(color, "#000000", 0.2)} strokeWidth={Math.max(ow, 1) * 1.5} />
          <Shape {...s} fill={`url(#${id}-g)`} />
          <Shine {...p} op={0.85} />
        </>
      );
    case "pixel": {
      // bevel: a light edge on the top-left of every stroke, darker shade on the bottom-right
      const u = GLYPH_H / PIXEL_H;
      const b = u / 4;
      return (
        <>
          <Outlined {...s} fill={mix(color, "#000000", 0.25)} />
          {/* clipPath children must be bare shapes: a <g> (what Shape returns) makes the clip empty */}
          <clipPath id={`${id}-clip`}>
            {(PIXEL_FONT[s.upper] ?? PIXEL_FONT.A).flatMap((r, j) =>
              [...r].map((ch, i) => (ch === "#" ? <rect key={`${i}-${j}`} x={-box.hw + i * u} y={GLYPH_TOP + j * u} width={u + 0.3} height={u + 0.3} /> : null)),
            )}
          </clipPath>
          <g clipPath={`url(#${id}-clip)`}>
            <Shape {...s} fill={mix(color, "#FFFFFF", 0.45)} dx={-b} dy={-b} />
            <Shape {...s} fill={color} dx={b * 0.3} dy={b * 0.3} />
          </g>
        </>
      );
    }
    case "sticker": {
      // a die-cut sticker: thick white border with a faint rim, lifted off the page by a soft shadow
      const border = Math.max(ow, 1) * 2;
      return (
        <>
          <filter id={`${id}-sh`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={1.2} />
          </filter>
          <g filter={`url(#${id}-sh)`} opacity={0.22}>
            <Shape {...s} fill="#3A2A20" stroke="#3A2A20" strokeWidth={border} dx={1.2} dy={2.4} />
          </g>
          <Shape {...s} fill="none" stroke="#D9D2C3" strokeWidth={border + 1.2} />
          <Shape {...s} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={border} />
          <Shape {...s} fill={color} />
          <Shine {...p} op={0.55} />
        </>
      );
    }
    case "soft":
      // cloud-soft pastel: light on top deepening downwards, a thin rim of its own tone, a hazy highlight
      return (
        <>
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1={0} y1={GLYPH_TOP} x2={0} y2={BASELINE}>
            <stop offset="0%" stopColor={mix(color, "#FFFFFF", 0.5)} />
            <stop offset="55%" stopColor={mix(color, "#FFFFFF", 0.12)} />
            <stop offset="100%" stopColor={mix(color, "#000000", 0.08)} />
          </linearGradient>
          <Shape {...s} fill={`url(#${id}-g)`} stroke={mix(color, "#000000", 0.28)} strokeWidth={Math.max(ow, 0.8) * 2} />
          <Shine {...p} op={0.45} />
        </>
      );
    case "comic": {
      // comic print: flat ink, heavy black line, halftone dots over the lower part, a sharp white glint
      const ink = style.outline;
      const midY = GLYPH_TOP + (BASELINE - GLYPH_TOP) * 0.55;
      return (
        <>
          <pattern id={`${id}-dots`} width={3.4} height={3.4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx={1.7} cy={1.7} r={0.85} fill={mix(color, "#000000", 0.35)} />
          </pattern>
          <clipPath id={`${id}-ht`}>
            <Shape {...s} />
          </clipPath>
          <Shape {...s} fill={color} stroke={ink} strokeWidth={ow * 2} />
          <g clipPath={`url(#${id}-ht)`}>
            <rect x={-60} y={midY} width={120} height={BASELINE - midY + 4} fill={`url(#${id}-dots)`} />
          </g>
          <Shape {...s} fill="none" stroke={ink} strokeWidth={ow * 2} />
          <Shine {...p} op={0.9} />
        </>
      );
    }
    case "chalk":
      // colored chalk on a board: grainy coverage (specks of board show through), a wobbly hand-drawn edge,
      // and a white chalk outline
      return (
        <>
          <filter id={`${id}-chalk`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency={1.4} numOctaves={2} seed={upper.charCodeAt(0)} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.4 2.05" result="grain" />
            <feComposite in="SourceGraphic" in2="grain" operator="in" result="g" />
            <feTurbulence type="fractalNoise" baseFrequency={0.5} numOctaves={1} seed={upper.charCodeAt(0) + 7} result="w" />
            <feDisplacementMap in="g" in2="w" scale={1.8} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <g filter={`url(#${id}-chalk)`}>
            <Shape {...s} fill={color} stroke={style.outline} strokeWidth={ow * 2} />
          </g>
        </>
      );
    default:
      return <Outlined {...s} fill={color} />;
  }
};
