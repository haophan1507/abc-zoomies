// Toy-robot workshop: a light blue-grey wall with panel lines and rivets, big gears in the corners that turn in
// steps on the beat, a row of lights along the top that blink in turn, two pipes, a metal floor plate, and a
// faint pool of the current letter color behind the stage.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;
const FLOOR = 940;
const LIGHTS = ["#FF6B6B", "#FFC83D", "#5BD67A", "#4DB8FF", "#B58CFF"];

/** a gear with `n` teeth, centred on 0,0 */
const gearPath = (n: number, r: number, depth: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < n * 4; i++) {
    const a = (i / (n * 4)) * Math.PI * 2;
    const rr = i % 4 === 1 || i % 4 === 2 ? r + depth : r;
    pts.push(`${i ? "L" : "M"}${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`);
  }
  return pts.join(" ") + " Z";
};

const GEARS = [
  { x: 110, y: 130, r: 120, n: 12, dir: 1, c: "#F2B84B" },
  { x: 1810, y: 150, r: 100, n: 10, dir: -1, c: "#6FB6E8" },
  { x: 80, y: 860, r: 90, n: 9, dir: -1, c: "#7CCB8A" },
  { x: 1850, y: 820, r: 130, n: 13, dir: 1, c: "#F29A9A" },
];

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const step = Math.floor(t) + Math.min(1, (t % 1) * 3); // eases in a short turn at the start of each beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#DCE6F0" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 820px 520px at 50% 62%, ${color}38 0%, ${color}00 100%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {/* wall panels: faint lines and rivets */}
        {[0, 1, 2, 3].map((i) => (
          <line key={`v${i}`} x1={i * 640 - 160 + 320} y1={80} x2={i * 640 - 160 + 320} y2={FLOOR} stroke="#B9C7D6" strokeWidth={4} />
        ))}
        <line x1={0} y1={80} x2={W} y2={80} stroke="#B9C7D6" strokeWidth={4} />
        {[320, 960, 1600].flatMap((x) => [110, 910].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={7} fill="#B0BFCF" />))}
        {/* top bar of lights, blinking in turn */}
        <rect x={420} y={22} width={1080} height={44} rx={22} fill="#9FB0C2" />
        {Array.from({ length: 14 }, (_, k) => {
          const on = Math.floor(t) % 14 === k || (Math.floor(t) + 7) % 14 === k;
          return <circle key={k} cx={470 + k * 76} cy={44} r={13} fill={LIGHTS[k % 5]} opacity={on ? 1 : 0.3} />;
        })}
        {/* pipes */}
        <path d="M230 0 V190 Q230 230 270 230 H420" fill="none" stroke="#9FB0C2" strokeWidth={26} strokeLinecap="round" />
        <path d="M1700 940 V640 Q1700 600 1660 600 H1560" fill="none" stroke="#9FB0C2" strokeWidth={26} strokeLinecap="round" />
        {/* gears, turning a step per beat */}
        {GEARS.map((g, k) => (
          <g key={k} transform={`translate(${g.x} ${g.y}) rotate(${g.dir * step * (360 / g.n / 2)})`} opacity={0.85}>
            <path d={gearPath(g.n, g.r, 18)} fill={g.c} stroke="#7C8CA0" strokeWidth={5} strokeLinejoin="round" />
            <circle r={g.r * 0.55} fill="#DCE6F0" opacity={0.55} />
            <circle r={g.r * 0.22} fill="#7C8CA0" />
          </g>
        ))}
        {/* metal floor plate */}
        <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill="#A9B8C8" />
        <rect x={0} y={FLOOR} width={W} height={10} fill="#6E7D90" />
        {Array.from({ length: 9 }, (_, k) => (
          <line key={k} x1={k * 240} y1={FLOOR + 10} x2={k * 240 - 40} y2={H} stroke="#93A3B5" strokeWidth={3} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
