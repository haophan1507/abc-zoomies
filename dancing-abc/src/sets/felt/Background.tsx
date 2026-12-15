// Patchwork quilt: big soft pastel squares with dashed stitch lines between them, sewn-on buttons and a spool
// of thread near the edges. Buttons bob and turn a little on the beat; a faint pool of the letter color sits behind the stage.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const S = 240; // patch size
const FLOOR = 950;
const PASTELS = ["#F6E6D2", "#F3D9DC", "#DCEBDD", "#D9E7F2", "#F7ECC8", "#E6DDF0"];

const BUTTONS = [
  { x: 120, y: 160, r: 40, c: "#E2574C" },
  { x: 1800, y: 190, r: 34, c: "#3F7FA6" },
  { x: 90, y: 700, r: 30, c: "#D9822B" },
  { x: 1830, y: 640, r: 44, c: "#B94C84" },
  { x: 1560, y: 70, r: 26, c: "#5E9A4A" },
];

const Button: React.FC<{ x: number; y: number; r: number; c: string; rot: number; dy: number }> = ({ x, y, r, c, rot, dy }) => (
  <g transform={`translate(${x} ${y + dy}) rotate(${rot})`}>
    <circle r={r} cy={4} fill="#5A4636" opacity={0.15} />
    <circle r={r} fill={c} />
    <circle r={r * 0.72} fill="none" stroke="#FFF6E0" strokeOpacity={0.55} strokeWidth={3} />
    {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], k) => (
      <circle key={k} cx={a * r * 0.2} cy={b * r * 0.2} r={r * 0.11} fill="#4A3A2C" />
    ))}
  </g>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#F6E6D2" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 5 * 9 }, (_, i) => {
          const cx = i % 9;
          const cy = Math.floor(i / 9);
          return <rect key={i} x={cx * S - 60} y={cy * S - 40} width={S} height={S} fill={PASTELS[Math.floor(random(`q${i}`) * PASTELS.length)]} />;
        })}
        {/* dashed stitches along every seam */}
        {Array.from({ length: 10 }, (_, k) => (
          <line key={`v${k}`} x1={k * S - 60} y1={0} x2={k * S - 60} y2={H} stroke="#FFF6E0" strokeWidth={4} strokeDasharray="14 12" strokeLinecap="round" opacity={0.9} />
        ))}
        {Array.from({ length: 6 }, (_, k) => (
          <line key={`h${k}`} x1={0} y1={k * S - 40} x2={W} y2={k * S - 40} stroke="#FFF6E0" strokeWidth={4} strokeDasharray="14 12" strokeLinecap="round" opacity={0.9} />
        ))}
        <rect width={W} height={H} fill={`url(#pool)`} />
        <defs>
          <radialGradient id="pool" cx="50%" cy="62%" r="45%">
            <stop offset="0%" stopColor={color} stopOpacity={0.16} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </radialGradient>
        </defs>
        {/* felt ground strip with a stitched edge */}
        <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill="#C9A98A" />
        <rect x={0} y={FLOOR} width={W} height={8} fill="#B8957A" />
        <line x1={0} y1={FLOOR + 24} x2={W} y2={FLOOR + 24} stroke="#FFF6E0" strokeWidth={4} strokeDasharray="14 12" strokeLinecap="round" />
        {BUTTONS.map((b, k) => (
          <Button key={k} {...b} rot={Math.sin(t * Math.PI * 2 + k) * 8 * pulse} dy={-5 * pulse * (k % 2 ? 1 : -1)} />
        ))}
        {/* spool of thread, bottom left */}
        <g transform="translate(250 905)">
          <rect x={-34} y={-62} width={68} height={14} rx={5} fill="#C9A06A" />
          <rect x={-34} y={48} width={68} height={14} rx={5} fill="#C9A06A" />
          <rect x={-28} y={-48} width={56} height={96} fill="#E2574C" />
          {Array.from({ length: 6 }, (_, k) => (
            <line key={k} x1={-28} y1={-40 + k * 16} x2={28} y2={-32 + k * 16} stroke="#B8413A" strokeWidth={3} />
          ))}
          <path d="M28 40 C70 50 80 70 130 62" fill="none" stroke="#E2574C" strokeWidth={4} strokeLinecap="round" />
        </g>
      </svg>
    </AbsoluteFill>
  );
};
