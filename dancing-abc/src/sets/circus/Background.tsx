// Inside a circus big top: soft red-and-cream tent stripes fanning from the top centre, a scalloped valance with
// bunting, two spotlight cones that sway on the beat, a few stars and a sawdust ring with a red curb.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const CREAM = "#FFF3DC";
const RED = "#F2A29A";
const FLAGS = ["#FFD23F", "#4FC3E8", "#FF9F43", "#7ED36A", "#B48CF0"];

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  const sway = Math.sin(t * Math.PI) * 70; // spotlights swing once per two beats
  // bunting: little triangles hanging from a sagging string
  const sag = (x: number) => 150 + 46 * Math.sin((x / W) * Math.PI);
  const flags = Array.from({ length: 22 }, (_, k) => {
    const x = 60 + k * 84;
    const y = sag(x);
    return { x, y, c: FLAGS[k % FLAGS.length], s: 1 + 0.08 * pulse * (k % 2) };
  });
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: CREAM }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {/* tent stripes */}
        {Array.from({ length: 18 }, (_, k) => {
          const x0 = 960 + (k - 9) * 280;
          return <polygon key={k} points={`960,-260 ${x0},1260 ${x0 + 280},1260`} fill={k % 2 ? CREAM : RED} />;
        })}
        {/* soft veil so the middle stays calm */}
        <ellipse cx={960} cy={560} rx={900} ry={520} fill="#FFF8EA" opacity={0.45} />
        {/* spotlight cones from the top corners */}
        <polygon points={`0,-20 90,-20 ${760 + sway},900 ${360 + sway},900`} fill="#FFFFFF" opacity={0.2} />
        <polygon points={`${W},-20 ${W - 90},-20 ${W - 760 - sway},900 ${W - 360 - sway},900`} fill="#FFFFFF" opacity={0.2} />
        {/* stars */}
        {Array.from({ length: 9 }, (_, k) => {
          const left = k % 2 === 0;
          const x = left ? 60 + random(`sx${k}`) * 330 : W - 60 - random(`sx${k}`) * 330;
          const y = 270 + random(`sy${k}`) * 420;
          const r = 14 + random(`sr${k}`) * 10;
          const tw = 0.55 + 0.35 * Math.sin(t * 2.2 + k * 1.7);
          return <path key={k} d={`M0 ${-r} L${r * 0.3} ${-r * 0.3} L${r} 0 L${r * 0.3} ${r * 0.3} L0 ${r} L${-r * 0.3} ${r * 0.3} L${-r} 0 L${-r * 0.3} ${-r * 0.3} Z`} transform={`translate(${x} ${y})`} fill="#FFD23F" opacity={tw} />;
        })}
        {/* valance: scalloped band across the top */}
        <rect x={0} y={0} width={W} height={70} fill="#E8736B" />
        {Array.from({ length: 24 }, (_, k) => (
          <circle key={k} cx={40 + k * 80} cy={70} r={40} fill={k % 2 ? "#FFE9B8" : "#E8736B"} />
        ))}
        {/* bunting string and flags */}
        <path d={`M0 ${sag(0)} Q${W / 2} ${sag(W / 2) + 46} ${W} ${sag(W)}`} fill="none" stroke="#B3202A" strokeWidth={4} opacity={0.7} />
        {flags.map((f, k) => (
          <polygon key={k} points="-22,0 22,0 0,52" transform={`translate(${f.x} ${f.y}) scale(${f.s})`} fill={f.c} opacity={0.95} />
        ))}
        {/* sawdust ring floor with a red curb */}
        <ellipse cx={960} cy={1090} rx={1300} ry={200} fill="#B3202A" opacity={0.85} />
        <ellipse cx={960} cy={1100} rx={1280} ry={170} fill="#F5D98A" />
        <ellipse cx={960} cy={1100} rx={1280} ry={170} fill="none" stroke="#FFF3C8" strokeWidth={6} strokeDasharray="2 26" strokeLinecap="round" opacity={0.7} />
      </svg>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 820px 520px at 50% 62%, ${color}30 0%, ${color}00 100%)` }} />
    </AbsoluteFill>
  );
};
