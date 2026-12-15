// A party room: a nearly plain pale wall, two garlands of triangle pennants swinging a little on the beat,
// paper streamers in the top corners, wrapped gift boxes in the bottom corners and a pastel floor.
import React from "react";
import { AbsoluteFill } from "remotion";

const W = 1920;
const H = 1080;
const FLOOR = 940;
const PENNANTS = ["#FF9AB8", "#FFD166", "#8FD4F2", "#A8E08A", "#C7A8F5"];

const Gift: React.FC<{ x: number; w: number; h: number; box: string; ribbon: string; lift: number }> = ({ x, w, h, box, ribbon, lift }) => {
  const y = FLOOR + 90 - h; // sits on the floor
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={box} />
      <rect x={x + w / 2 - 14} y={y} width={28} height={h} fill={ribbon} />
      <g transform={`translate(0 ${-lift})`}>
        <rect x={x - 12} y={y - 36} width={w + 24} height={38} rx={10} fill={box} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={3} />
        <rect x={x + w / 2 - 14} y={y - 36} width={28} height={38} fill={ribbon} />
        <ellipse cx={x + w / 2 - 26} cy={y - 52} rx={28} ry={18} fill={ribbon} />
        <ellipse cx={x + w / 2 + 26} cy={y - 52} rx={28} ry={18} fill={ribbon} />
        <circle cx={x + w / 2} cy={y - 44} r={12} fill={ribbon} />
      </g>
    </g>
  );
};

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  const swing = Math.sin(t * Math.PI) * 5; // garland swings a few pixels
  const garland = (y0: number, dip: number, phase: number, off: number) => {
    const sag = (x: number) => y0 + dip * Math.sin((x / W) * Math.PI) + swing * Math.sin((x / W) * Math.PI * 2 + phase);
    const flags = Array.from({ length: 19 }, (_, k) => {
      const x = 50 + k * 100;
      return <polygon key={k} points="-30,0 30,0 0,70" transform={`translate(${x} ${sag(x)})`} fill={PENNANTS[(k + off) % PENNANTS.length]} />;
    });
    const d = Array.from({ length: 25 }, (_, k) => `${k ? "L" : "M"}${(k * W) / 24} ${sag((k * W) / 24)}`).join(" ");
    return (
      <g key={y0}>
        <path d={d} fill="none" stroke="#9A86B8" strokeWidth={4} opacity={0.6} />
        {flags}
      </g>
    );
  };
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "linear-gradient(180deg, #FFF3F0 0%, #FFF0F6 100%)" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {garland(18, 70, 0, 0)}
        {garland(100, 60, 1.7, 2)}
        {/* streamers in the top corners */}
        {[0, 1, 2].map((k) => (
          <g key={k}>
            <path d={`M${40 + k * 36} 0 q${24 + swing} 90 0 180 t0 180`} fill="none" stroke={PENNANTS[k]} strokeWidth={10} strokeLinecap="round" opacity={0.75} />
            <path d={`M${W - 40 - k * 36} 0 q${-24 - swing} 90 0 180 t0 180`} fill="none" stroke={PENNANTS[k + 2]} strokeWidth={10} strokeLinecap="round" opacity={0.75} />
          </g>
        ))}
        {/* floor with a soft edge line */}
        <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill="#F7DDE6" />
        <rect x={0} y={FLOOR} width={W} height={8} fill="#EFC6D6" />
        <Gift x={70} w={190} h={150} box="#8FD4F2" ribbon="#FF9AB8" lift={36 * pulse} />
        <Gift x={W - 250} w={170} h={130} box="#C7A8F5" ribbon="#FFD166" lift={0} />
      </svg>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 820px 520px at 50% 62%, ${color}26 0%, ${color}00 100%)` }} />
    </AbsoluteFill>
  );
};
