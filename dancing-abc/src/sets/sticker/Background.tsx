// Sticker book page: cream grid paper with a red margin line, a faint pool of the current letter color,
// and little stickers (stars, hearts, smiley dots) stuck around the page that bounce on the beat.
import React from "react";
import { AbsoluteFill, random } from "remotion";

const W = 1920;
const H = 1080;
const PAPER = "#FFF8E7";
const GRID = 54;
const KINDS = ["star", "heart", "smile"] as const;
const TINTS = ["#FFC93C", "#FF6F91", "#4FC3F7", "#81C784", "#BA68C8", "#FF8A65"];

const Mark: React.FC<{ kind: (typeof KINDS)[number]; fill: string }> = ({ kind, fill }) => {
  const line = { stroke: "#FFFFFF", strokeWidth: 7, strokeLinejoin: "round" as const };
  if (kind === "star")
    return <path d="M0 -30 L9 -10 L30 -8 L14 6 L19 28 L0 17 L-19 28 L-14 6 L-30 -8 L-9 -10 Z" fill={fill} {...line} />;
  if (kind === "heart") return <path d="M0 26 C-30 4 -30 -22 -12 -24 C-4 -25 0 -18 0 -14 C0 -18 4 -25 12 -24 C30 -22 30 4 0 26 Z" fill={fill} {...line} />;
  return (
    <g>
      <circle r={24} fill={fill} {...line} />
      <circle cx={-8} cy={-5} r={3.4} fill="#2A2238" />
      <circle cx={8} cy={-5} r={3.4} fill="#2A2238" />
      <path d="M-10 6 Q0 15 10 6" fill="none" stroke="#2A2238" strokeWidth={3} strokeLinecap="round" />
    </g>
  );
};

export const Background: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const pulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 2); // 1 on the beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: PAPER }}>
      <AbsoluteFill
        style={{
          backgroundImage: "linear-gradient(rgba(90,150,220,0.16) 2px, transparent 2px), linear-gradient(90deg, rgba(90,150,220,0.16) 2px, transparent 2px)",
          backgroundSize: `${GRID}px ${GRID}px`,
        }}
      />
      <div style={{ position: "absolute", left: 150, top: 0, width: 4, height: H, background: "rgba(230,80,80,0.45)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 900px 560px at 50% 60%, ${color}2A 0%, ${color}00 100%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 12 }, (_, k) => {
          // stickers keep to the edges, clear of the stage in the middle
          const side = k % 2 === 0 ? 0 : 1;
          const x = side === 0 ? 70 + random(`sx${k}`) * 260 : W - 330 + random(`sx${k}`) * 260;
          const y = 90 + (k / 12) * (H - 200) + random(`sy${k}`) * 60;
          const hop = Math.max(0, Math.sin((t + random(`sp${k}`) * 4) * Math.PI)) ** 6 * 12;
          const s = (0.9 + random(`ss${k}`) * 0.6) * (1 + 0.06 * pulse * (k % 3 === Math.floor(t) % 3 ? 1 : 0));
          return (
            <g key={k} transform={`translate(${x} ${y - hop}) rotate(${(random(`sr${k}`) - 0.5) * 40}) scale(${s})`} style={{ filter: "drop-shadow(2px 4px 3px rgba(60,40,20,0.22))" }}>
              <Mark kind={KINDS[k % KINDS.length]} fill={TINTS[k % TINTS.length]} />
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
