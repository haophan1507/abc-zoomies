// Cut-paper collage landscape: a pale sky sheet, a paper sun, paper clouds and layered paper hills, each sheet
// with a small drop shadow under its edge. Clouds drift slowly, the sun's rays and the hills sway on the beat.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;
const SH = "drop-shadow(0 5px 4px rgba(60,40,80,0.22))";

const Cloud: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} style={{ filter: SH }}>
    <path d="M-90 20 Q-96 -14 -60 -14 Q-52 -50 -16 -42 Q8 -66 40 -40 Q84 -40 82 -6 Q104 12 80 24 L-76 24 Q-92 26 -90 20 Z" fill="#FFFFFF" />
  </g>
);

const Hill: React.FC<{ d: string; fill: string; dx: number }> = ({ d, fill, dx }) => (
  <path d={d} fill={fill} transform={`translate(${dx} 0)`} style={{ filter: SH }} />
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  const sway = Math.sin(t * Math.PI * 0.5); // slow sway
  const drift = (k: number, speed: number) => ((t * speed + k * 700) % (W + 600)) - 300;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#CFE9F7" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 820px 520px at 50% 62%, ${color}24 0%, ${color}00 100%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {/* paper sun with zigzag rays */}
        <g transform="translate(1680 190)" style={{ filter: SH }}>
          <g transform={`rotate(${sway * 5})`}>
            {Array.from({ length: 12 }, (_, k) => (
              <path key={k} d="M-16 -92 L0 -128 L16 -92 Z" fill="#FFD76A" transform={`rotate(${k * 30}) scale(${1 + 0.1 * pulse})`} />
            ))}
          </g>
          <circle r={74} fill="#FFC93C" />
          <circle r={52} fill="#FFDB6E" />
        </g>
        <Cloud x={drift(0, 18)} y={150} s={1.2} />
        <Cloud x={drift(1, 12)} y={330} s={0.9} />
        <Cloud x={drift(2, 24)} y={90} s={0.7} />
        {/* hills, back to front */}
        <Hill dx={sway * 6} fill="#BFE3B4" d={`M-40 760 Q300 600 640 720 T1320 700 T1960 740 L1960 ${H} L-40 ${H} Z`} />
        <Hill dx={-sway * 8} fill="#9FD39A" d={`M-40 820 Q200 720 520 800 T1100 790 T1700 780 T1960 800 L1960 ${H} L-40 ${H} Z`} />
        <Hill dx={sway * 10} fill="#F6D58E" d={`M-40 880 Q300 820 700 880 T1400 870 T1960 880 L1960 ${H} L-40 ${H} Z`} />
        {/* front ground sheet the letters stand on */}
        <path d={`M-40 945 L1960 945 L1960 ${H} L-40 ${H} Z`} fill="#8FC98A" style={{ filter: SH }} />
        <rect x={0} y={945} width={W} height={8} fill="#A9D8A2" />
      </svg>
    </AbsoluteFill>
  );
};
