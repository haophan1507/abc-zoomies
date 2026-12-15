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

/** The rows the face takes, top and bottom, for details that must stay off it. */
const faceBand = (face: [number, number, number]): [number, number] => [face[1] - 8 * face[2], face[1] + 17 * face[2]];

/** A fixed number in 0..1 for n: the same letter always gets the same details. */
const rnd = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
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
    case "clay": {
      // modelling clay: a matte lump with a hand-pressed, slightly uneven edge, thumb dents and soft light from the top left
      const seed = upper.charCodeAt(0);
      const [top, bottom] = faceBand(p.face);
      const dents = [1, 2, 3, 4]
        .map((k) => ({ x: (rnd(seed * 3 + k) * 2 - 1) * box.hw * 0.75, y: GLYPH_TOP + 8 + rnd(seed * 7 + k) * (GLYPH_H - 16), r: rnd(seed + k) * 60 - 30 }))
        .filter((d) => d.y < top - 4 || d.y > bottom + 4);
      return (
        <>
          <filter id={`${id}-lump`} x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence type="fractalNoise" baseFrequency={0.07} numOctaves={1} seed={seed} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={3.2} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1={-box.hw} y1={GLYPH_TOP} x2={box.hw} y2={BASELINE}>
            <stop offset="0%" stopColor={mix(color, "#FFFFFF", 0.22)} />
            <stop offset="50%" stopColor={color} />
            <stop offset="100%" stopColor={mix(color, "#000000", 0.16)} />
          </linearGradient>
          <clipPath id={`${id}-clip`}>
            <Shape {...s} />
          </clipPath>
          <g filter={`url(#${id}-lump)`}>
            <Shape {...s} fill={`url(#${id}-g)`} stroke={mix(color, "#000000", 0.3)} strokeWidth={Math.max(ow, 1) * 2} />
            <g clipPath={`url(#${id}-clip)`}>
              {/* a white line pushed down-right shows only along the inside of the top-left edges */}
              <Shape {...s} fill="none" stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={4.5} dx={1.7} dy={1.7} />
              {dents.map((d, k) => (
                <g key={k} transform={`rotate(${d.r} ${d.x} ${d.y})`}>
                  <ellipse cx={d.x} cy={d.y} rx={5} ry={3.4} fill={mix(color, "#000000", 0.16)} />
                  <path d={`M${d.x - 4.2} ${d.y + 1.6} Q${d.x} ${d.y + 5} ${d.x + 4.2} ${d.y + 1.6}`} fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1} strokeLinecap="round" />
                </g>
              ))}
            </g>
          </g>
        </>
      );
    }
    case "felt": {
      // felt cut-out: fuzzy fibres, a soft edge of its own tone, and a running stitch just inside the edge
      const seed = upper.charCodeAt(0);
      const inset = 2.8;
      const thread = 1.2;
      return (
        <>
          <filter id={`${id}-felt`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency={0.9} numOctaves={1} seed={seed} result="w" />
            <feDisplacementMap in="SourceGraphic" in2="w" scale={1.3} xChannelSelector="R" yChannelSelector="G" result="soft" />
            <feTurbulence type="fractalNoise" baseFrequency={1.3} numOctaves={2} seed={seed + 5} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 0.78" result="fibre" />
            <feComposite in="fibre" in2="soft" operator="in" result="fibres" />
            <feMerge>
              <feMergeNode in="soft" />
              <feMergeNode in="fibres" />
            </feMerge>
          </filter>
          <clipPath id={`${id}-clip`}>
            <Shape {...s} />
          </clipPath>
          <g filter={`url(#${id}-felt)`}>
            <Shape {...s} fill={color} stroke={mix(color, "#000000", 0.3)} strokeWidth={Math.max(ow, 0.8) * 2} />
            {/* inside the letter: a dashed band from the edge inwards, then the body color over its outer part */}
            <g clipPath={`url(#${id}-clip)`}>
              <Shape {...s} fill="none" stroke={style.outline} strokeWidth={(inset + thread) * 2} strokeDasharray="3.4 2.8" />
              <Shape {...s} fill="none" stroke={color} strokeWidth={inset * 2} />
            </g>
          </g>
        </>
      );
    }
    case "paper": {
      // cut paper in three sheets: a wider dark sheet behind, the letter, and a smaller light sheet on top,
      // each lifted off the one below by a short shadow
      const rim = 3.4;
      const all = { x: -110, y: -60, width: 220, height: 220 };
      return (
        <>
          <filter id={`${id}-sh`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={0.9} />
          </filter>
          <clipPath id={`${id}-clip`}>
            <Shape {...s} />
          </clipPath>
          {/* the letter shrunk by rim: white letter, black line over its edge */}
          <mask id={`${id}-in`} maskUnits="userSpaceOnUse" {...all}>
            <Shape {...s} fill="#FFFFFF" />
            <Shape {...s} fill="none" stroke="#000000" strokeWidth={rim * 2} />
          </mask>
          <g filter={`url(#${id}-sh)`} opacity={0.26}>
            <Shape {...s} fill="#2A1A10" stroke="#2A1A10" strokeWidth={6} dx={1.4} dy={2.6} />
          </g>
          <Shape {...s} fill={mix(color, "#000000", 0.3)} stroke={mix(color, "#000000", 0.3)} strokeWidth={6} />
          <g filter={`url(#${id}-sh)`} opacity={0.3}>
            <Shape {...s} fill="#000000" dx={0.9} dy={1.5} />
          </g>
          <Shape {...s} fill={color} />
          <g clipPath={`url(#${id}-clip)`}>
            <g filter={`url(#${id}-sh)`} opacity={0.3}>
              <g mask={`url(#${id}-in)`} transform="translate(0.9 1.4)">
                <rect {...all} fill="#000000" />
              </g>
            </g>
            <g mask={`url(#${id}-in)`}>
              <rect {...all} fill={mix(color, "#FFFFFF", 0.32)} />
            </g>
          </g>
        </>
      );
    }
    case "metal": {
      // painted toy metal: a chrome-like band of light, a dark steel edge, and riveted seams clear of the face
      const [top, bottom] = faceBand(p.face);
      const seams = [GLYPH_TOP + 11, BASELINE - 11].filter((y) => y < top - 3 || y > bottom + 3);
      const rivets = Array.from({ length: Math.floor((box.hw * 2 - 6) / 8) + 1 }, (_, k) => -box.hw + 3 + k * 8);
      return (
        <>
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1={0} y1={GLYPH_TOP} x2={0} y2={BASELINE}>
            <stop offset="0%" stopColor={mix(color, "#FFFFFF", 0.65)} />
            <stop offset="30%" stopColor={mix(color, "#FFFFFF", 0.12)} />
            <stop offset="54%" stopColor={mix(color, "#000000", 0.26)} />
            <stop offset="60%" stopColor={mix(color, "#FFFFFF", 0.1)} />
            <stop offset="100%" stopColor={mix(color, "#FFFFFF", 0.42)} />
          </linearGradient>
          <clipPath id={`${id}-clip`}>
            <Shape {...s} />
          </clipPath>
          <Shape {...s} fill={`url(#${id}-g)`} stroke={style.outline} strokeWidth={Math.max(ow, 1.2) * 2} />
          <g clipPath={`url(#${id}-clip)`}>
            {seams.map((y) => (
              <g key={y}>
                <line x1={-box.hw - 2} y1={y} x2={box.hw + 2} y2={y} stroke={mix(color, "#000000", 0.5)} strokeWidth={0.9} />
                <line x1={-box.hw - 2} y1={y + 0.9} x2={box.hw + 2} y2={y + 0.9} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={0.6} />
                {rivets.map((x) => (
                  <circle key={x} cx={x} cy={y - 3.2} r={1.25} fill={mix(color, "#FFFFFF", 0.6)} stroke={style.outline} strokeWidth={0.45} />
                ))}
              </g>
            ))}
          </g>
          <Shine {...p} op={0.5} />
        </>
      );
    }
    case "fur": {
      // shaggy monster fur: a ragged edge with a darker rim, darker spots and little tufts, clear of the face
      const seed = upper.charCodeAt(0);
      const dark = mix(color, "#000000", 0.32);
      const [top, bottom] = faceBand(p.face);
      const spots = [1, 2, 3, 4, 5]
        .map((k) => ({ x: (rnd(seed * 5 + k) * 2 - 1) * box.hw * 0.8, y: GLYPH_TOP + 6 + rnd(seed * 11 + k) * (GLYPH_H - 12), r: 2.6 + rnd(seed + k * 3) * 2.6 }))
        .filter((d) => d.y + d.r < top - 3 || d.y - d.r > bottom + 3);
      return (
        <>
          <filter id={`${id}-fur`} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency={0.5} numOctaves={2} seed={seed} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={4.2} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <clipPath id={`${id}-clip`}>
            <Shape {...s} />
          </clipPath>
          <g filter={`url(#${id}-fur)`}>
            <Shape {...s} fill={dark} stroke={dark} strokeWidth={5.6} />
          </g>
          <g filter={`url(#${id}-fur)`}>
            <Shape {...s} fill={color} stroke={color} strokeWidth={2.2} />
          </g>
          <g clipPath={`url(#${id}-clip)`}>
            {spots.map((d, k) => (
              <g key={k}>
                <circle cx={d.x} cy={d.y} r={d.r} fill={mix(color, "#000000", 0.17)} />
                <path d={`M${d.x - 7} ${d.y + d.r + 3} l1.6 -2.6 l1.6 2.6 l1.6 -2.6 l1.6 2.6`} fill="none" stroke={dark} strokeOpacity={0.55} strokeWidth={0.8} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ))}
          </g>
        </>
      );
    }
    case "bulbs": {
      // a fairground sign: a frame around the letter (style.outline) with a row of lit bulbs along it
      const dots = { strokeDasharray: "0.01 5.6", strokeLinecap: "round" as const };
      return (
        <>
          <filter id={`${id}-glow`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation={1.3} />
          </filter>
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1={0} y1={GLYPH_TOP} x2={0} y2={BASELINE}>
            <stop offset="0%" stopColor={mix(color, "#FFFFFF", 0.18)} />
            <stop offset="100%" stopColor={mix(color, "#000000", 0.14)} />
          </linearGradient>
          <Shape {...s} fill="none" stroke={mix(style.outline, "#000000", 0.35)} strokeWidth={10.4} />
          <Shape {...s} fill={`url(#${id}-g)`} stroke={style.outline} strokeWidth={8.6} />
          <Shape {...s} fill="none" stroke={style.outline} strokeWidth={3.2} />
          <g filter={`url(#${id}-glow)`} opacity={0.9}>
            <Shape {...s} fill="none" stroke="#FFD86B" strokeWidth={4.2} {...dots} />
          </g>
          <Shape {...s} fill="none" stroke="#FFFBE8" strokeWidth={2.5} {...dots} />
        </>
      );
    }
    case "pattern": {
      // printed fabric: each letter one of five prints in its color and a lighter tone of it
      const light = mix(color, "#FFFFFF", 0.52);
      const print = upper.charCodeAt(0) % 5;
      return (
        <>
          {print === 0 ? (
            <pattern id={`${id}-p`} width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width={9} height={9} fill={color} />
              <circle cx={4.5} cy={4.5} r={2.3} fill={light} />
            </pattern>
          ) : print === 1 ? (
            <pattern id={`${id}-p`} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
              <rect width={8} height={8} fill={color} />
              <rect width={8} height={3.4} fill={light} />
            </pattern>
          ) : print === 2 ? (
            <pattern id={`${id}-p`} width={11} height={11} patternUnits="userSpaceOnUse">
              <rect width={11} height={11} fill={color} />
              <rect width={5.5} height={5.5} fill={light} />
              <rect x={5.5} y={5.5} width={5.5} height={5.5} fill={light} />
            </pattern>
          ) : print === 3 ? (
            <pattern id={`${id}-p`} width={10} height={8} patternUnits="userSpaceOnUse">
              <rect width={10} height={8} fill={color} />
              <path d="M-1 6.8 L5 2 L11 6.8" fill="none" stroke={light} strokeWidth={2.3} strokeLinejoin="round" />
            </pattern>
          ) : (
            <pattern id={`${id}-p`} width={11} height={11} patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
              <rect width={11} height={11} fill={color} />
              <path d="M5.5 1.8 L6.6 4.4 L9.2 5.5 L6.6 6.6 L5.5 9.2 L4.4 6.6 L1.8 5.5 L4.4 4.4 Z" fill={light} />
            </pattern>
          )}
          <Outlined {...s} fill={`url(#${id}-p)`} />
        </>
      );
    }
    default:
      return <Outlined {...s} fill={color} />;
  }
};
