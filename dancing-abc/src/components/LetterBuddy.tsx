// A letter character: glyph body + googly eyes + mouth + arms + legs.
// Pure render from a Pose — no frame hooks here, so it is cheap to reuse.
import React, { useId } from "react";
import { loadFont } from "@remotion/google-fonts/Fredoka";
import { darken, lighten, theme } from "../theme";
import type { Pose } from "../dance";

const { fontFamily } = loadFont("normal", {
  weights: ["700"],
  subsets: ["latin"],
});

// Approximate advance widths (em) for Fredoka Bold — used to attach arms.
const UPPER_W: Record<string, number> = {
  A: 0.68, B: 0.62, C: 0.64, D: 0.68, E: 0.55, F: 0.53, G: 0.68, H: 0.7,
  I: 0.28, J: 0.5, K: 0.63, L: 0.5, M: 0.82, N: 0.7, O: 0.74, P: 0.6,
  Q: 0.74, R: 0.62, S: 0.57, T: 0.58, U: 0.68, V: 0.66, W: 0.92, X: 0.64,
  Y: 0.62, Z: 0.58,
};
const LOWER_W: Record<string, number> = {
  a: 0.56, b: 0.6, c: 0.52, d: 0.6, e: 0.56, f: 0.38, g: 0.6, h: 0.58,
  i: 0.26, j: 0.28, k: 0.54, l: 0.26, m: 0.86, n: 0.58, o: 0.58, p: 0.6,
  q: 0.6, r: 0.4, s: 0.48, t: 0.4, u: 0.58, v: 0.54, w: 0.8, x: 0.54,
  y: 0.54, z: 0.5,
};
const DESCENDERS = new Set(["g", "j", "p", "q", "y"]);

// Hip x-positions (svg units) for letters whose bottom is not two-footed,
// so legs come out of real strokes instead of thin air.
const HIPS: Record<string, [number, number]> = {
  F: [-19, -7], P: [-19, -7], T: [-6, 6], I: [-5, 5], J: [-4, 8], Y: [-6, 6],
  V: [-6, 6], f: [-4, 7], i: [-4, 4], l: [-4, 4], j: [-12, -2], r: [-12, -3],
  t: [-4, 7], y: [-14, -4], v: [-6, 6], p: [-20, -9], q: [9, 20], g: [-6, 6],
};

// Glyph geometry in svg units (font-size 100, baseline at y=35)
const BASELINE = 35;
const LEG_LEN = 26;

export const footOffset = (char: string) =>
  (DESCENDERS.has(char) ? BASELINE + 21 : BASELINE) + LEG_LEN;

type Props = {
  char: string;
  color: string;
  /** px per 100 svg units (≈ font size in px) */
  size: number;
  /** position of the feet in px (composition space) */
  x: number;
  y: number;
  pose: Pose;
  opacity?: number;
  /** extra uniform scale around the feet */
  scale?: number;
};

export const LetterBuddy: React.FC<Props> = ({
  char,
  color,
  size,
  x,
  y,
  pose,
  opacity = 1,
  scale = 1,
}) => {
  const rawId = useId();
  const gid = `g${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const isLower = char === char.toLowerCase();
  const w = (isLower ? LOWER_W[char] : UPPER_W[char]) ?? 0.6;
  const bottom = DESCENDERS.has(char) ? BASELINE + 21 : BASELINE;
  const footY = bottom + LEG_LEN;
  const faceY = isLower ? 12 : -4;
  // Face scale: smaller on narrow letters, and on lowercase so the glyph stays readable
  const fs = Math.max(0.62, Math.min(1, w / 0.55)) * (isLower ? 0.74 : 1);
  const eyeGap = Math.max(7, Math.min(14, (w * 100) / 2 - 7)) * fs;
  const shoulderX = Math.max(8, (w * 100) / 2 - 7);
  const shoulderY = faceY + 12;
  const outline = darken(color, 0.45);
  const s = (size / 100) * scale;

  const arm = (side: -1 | 1, angle: number) => {
    const a = (angle * Math.PI) / 180;
    const len = 30;
    const sx = side * shoulderX;
    const ex = sx + side * Math.sin(a) * len;
    const ey = shoulderY + Math.cos(a) * len;
    const mx = sx + side * Math.sin(a * 0.6) * len * 0.55;
    const my = shoulderY + Math.cos(a * 0.6) * len * 0.55 + 4;
    return (
      <g key={`arm${side}`}>
        <path
          d={`M ${sx} ${shoulderY} Q ${mx} ${my} ${ex} ${ey}`}
          stroke={outline}
          strokeWidth={6}
          strokeLinecap="round"
          fill="none"
        />
        <circle cx={ex} cy={ey} r={7} fill={theme.colors.white} stroke={outline} strokeWidth={3} />
      </g>
    );
  };

  const leg = (side: -1 | 1, spread: number) => {
    const a = (spread * Math.PI) / 180;
    const hips = HIPS[char];
    const hx = hips ? hips[side === -1 ? 0 : 1] : side * Math.min(13, shoulderX * 0.7);
    const fx = hx + side * Math.sin(a) * LEG_LEN;
    const fy = bottom + Math.cos(a) * LEG_LEN - 2;
    return (
      <g key={`leg${side}`}>
        <path
          d={`M ${hx} ${bottom - 4} L ${fx} ${fy}`}
          stroke={outline}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <ellipse cx={fx + side * 5} cy={fy + 1} rx={10} ry={6} fill={theme.colors.ink} />
      </g>
    );
  };

  const eyeRy = 11 * fs * Math.max(0.12, 1 - pose.blink);
  const shadowK = Math.max(0.45, 1 + pose.y / 70);

  return (
    <svg
      width={240 * s}
      height={260 * s}
      viewBox="-120 -130 240 260"
      style={{
        position: "absolute",
        left: x - 120 * s,
        top: y - (footY + 130) * s,
        overflow: "visible",
        opacity,
      }}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lighten(color, 0.38)} />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor={darken(color, 0.12)} />
        </linearGradient>
      </defs>
      {/* ground shadow */}
      <ellipse
        cx={pose.x}
        cy={footY + 4}
        rx={Math.max(22, w * 55) * shadowK}
        ry={7 * shadowK}
        fill="rgba(43,35,80,0.22)"
      />
      <g transform={`translate(${pose.x} ${pose.y}) rotate(${pose.rot} 0 ${faceY + 6})`}>
        <g transform={`translate(0 ${footY}) scale(${pose.sx} ${pose.sy}) translate(0 ${-footY})`}>
          {leg(-1, pose.legL)}
          {leg(1, pose.legR)}
          {arm(-1, pose.armL)}
          {arm(1, pose.armR)}
          <text
            x={0}
            y={BASELINE}
            textAnchor="middle"
            fontFamily={fontFamily}
            fontWeight={700}
            fontSize={100}
            fill={`url(#${gid})`}
            stroke={outline}
            strokeWidth={7}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {char}
          </text>
          {/* face */}
          <g transform={`translate(0 ${faceY})`}>
            <circle cx={-eyeGap - 7 * fs} cy={11 * fs} r={4.5 * fs} fill={theme.colors.cheek} opacity={0.75} />
            <circle cx={eyeGap + 7 * fs} cy={11 * fs} r={4.5 * fs} fill={theme.colors.cheek} opacity={0.75} />
            {[-1, 1].map((side) => (
              <g key={side} transform={`translate(${side * eyeGap} ${-4 * fs})`}>
                <ellipse rx={9 * fs} ry={eyeRy} fill={theme.colors.white} stroke={theme.colors.ink} strokeWidth={2.5} />
                {pose.blink < 0.5 ? (
                  <>
                    <circle cx={pose.eyeDx * 3 * fs} cy={1.5 * fs} r={5 * fs} fill={theme.colors.ink} />
                    <circle cx={pose.eyeDx * 3 * fs + 1.8 * fs} cy={-0.8 * fs} r={1.7 * fs} fill={theme.colors.white} />
                  </>
                ) : null}
              </g>
            ))}
            <path
              d={`M ${-8 * fs} ${9 * fs} Q 0 ${(9 + 8 + 16 * pose.mouth) * fs} ${8 * fs} ${9 * fs} Z`}
              fill={theme.colors.mouth}
              stroke={theme.colors.ink}
              strokeWidth={2.2}
              strokeLinejoin="round"
            />
            {pose.mouth > 0.45 ? (
              <ellipse cx={0} cy={(9 + (4 + 8 * pose.mouth) * 0.62) * fs} rx={3.6 * fs} ry={2 * fs} fill={theme.colors.tongue} />
            ) : null}
          </g>
        </g>
      </g>
    </svg>
  );
};
