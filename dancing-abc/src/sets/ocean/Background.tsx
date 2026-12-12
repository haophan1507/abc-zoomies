// Soft underwater scene for Under the Sea ABC: light-blue water, slow light rays from the top,
// bubbles rising with the beat, and a sandy seabed with shells and swaying seaweed.
// Water stays mid/light blue so navy characters (anchor, dolphin) remain readable.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;

const seabed = (baseY: number, amp: number, phase: number) => {
  let d = `M0 ${H} L0 ${baseY}`;
  for (let x = 0; x <= W; x += 40) {
    d += ` L${x} ${(baseY + Math.sin(x / 300 + phase) * amp + Math.sin(x / 120 + phase) * amp * 0.3).toFixed(1)}`;
  }
  return `${d} L${W} ${H} Z`;
};

const Seaweed: React.FC<{ x: number; h: number; t: number; seed: number; color: string }> = ({ x, h, t, seed, color }) => {
  const sway = Math.sin(t * 0.35 + seed) * 22;
  const sway2 = Math.sin(t * 0.35 + seed + 1) * 30;
  return (
    <path
      d={`M${x} 0 C ${x - 26 + sway} ${-h * 0.35}, ${x + 26 + sway2} ${-h * 0.7}, ${x + sway2 * 1.2} ${-h}`}
      fill="none"
      stroke={color}
      strokeWidth={16}
      strokeLinecap="round"
    />
  );
};

const Shell: React.FC<{ x: number; y: number; s: number; rot: number; fill: string }> = ({ x, y, s, rot, fill }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d="M-24 0 Q-24 -34 0 -34 Q24 -34 24 0 Z" fill={fill} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={2} />
    <path d="M0 -34 L0 0 M-12 -30 L-12 0 M12 -30 L12 0" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2.5} fill="none" />
  </g>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat }) => {
  const t = Math.max(0, beat);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #BEE8F8 0%, #8FD0EE 55%, #6DBBE4 100%)" }} />

      {/* light rays */}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        {[0, 1, 2, 3, 4, 5].map((k) => {
          const x0 = 150 + k * 330 + Math.sin(t * 0.04 + k * 1.7) * 60;
          const wTop = 60 + (k % 3) * 25;
          const lean = 260 + (k % 2) * 80;
          return (
            <polygon
              key={k}
              points={`${x0},0 ${x0 + wTop},0 ${x0 + wTop - lean + 120},${H * 0.85} ${x0 - lean},${H * 0.85}`}
              fill="#FFFFFF"
              opacity={0.16 + 0.05 * Math.sin(t * 0.07 + k)}
            />
          );
        })}
      </svg>

      {/* bubbles */}
      {Array.from({ length: 28 }, (_, k) => {
        const size = 14 + random(`bs${k}`) * 40;
        const span = H + 200;
        const speed = 6 + random(`bv${k}`) * 9;
        const y = H + 100 - ((random(`by${k}`) * span + t * speed) % span);
        const x = random(`bx${k}`) * W + Math.sin(t * 0.25 + k) * 24;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.18) 45%, rgba(255,255,255,0.1) 100%)",
              border: "2px solid rgba(255,255,255,0.7)",
              boxSizing: "border-box",
            }}
          />
        );
      })}

      {/* seabed */}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={seabed(900, 10, 0.5)} fill="#EBD9A6" />
        <g transform="translate(0 925)">
          {[110, 330, 1560, 1790].map((x, k) => (
            <Seaweed key={x} x={x} h={150 + (k % 2) * 60} t={t} seed={k * 1.3} color="#3FAE82" />
          ))}
          {[160, 1700].map((x, k) => (
            <Seaweed key={x} x={x} h={110} t={t} seed={k + 4} color="#5BC59A" />
          ))}
        </g>
        <path d={seabed(960, 12, 2)} fill="#F3E5BA" />
        <Shell x={260} y={1010} s={1.1} rot={-12} fill="#FFB3C7" />
        <Shell x={760} y={1035} s={0.8} rot={8} fill="#FFD98A" />
        <Shell x={1180} y={1020} s={1} rot={-6} fill="#FFC49B" />
        <Shell x={1640} y={1030} s={1.2} rot={14} fill="#D6C2FF" />
        {Array.from({ length: 14 }, (_, k) => (
          <circle key={k} cx={40 + k * 140 + random(`sd${k}`) * 60} cy={985 + random(`se${k}`) * 85} r={4 + random(`sf${k}`) * 4} fill="#DCC78E" opacity={0.7} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
