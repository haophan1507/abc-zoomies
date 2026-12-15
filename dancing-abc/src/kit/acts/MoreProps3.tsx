// Six more code-drawn extras for a move (ActProps.tsx): confetti, sparkles, raindrops, snowflakes, falling leaves, two
// balloons. Pure functions of the beats; their places come from the index, never from a random number. They stay
// above the head and to the right of the character, so beside a word card (on its left) they never cover it.
import React from "react";
import { clamp01, smooth } from "../motion";
import type { MoveOut } from "../moves";
import type { MoreProp3Kind } from "../moveNames";

const star4 = "M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z";
const leaf = "M50 4 C86 26 90 66 50 96 C10 66 14 26 50 4Z M50 12 L50 92";
const pos = (v: number, n: number) => ((v % n) + n) % n;
/** a steady 0..1 scatter for item k (golden ratio steps) */
const spread = (k: number, salt = 0) => pos(k * 0.618034 + salt, 1);
const COLORS = ["#FF5C8A", "#FFD23F", "#4CC9F0", "#7ED957", "#B388FF"];

type P = { kind: MoreProp3Kind; cx: number; footY: number; height: number; u: number; len: number; out: MoveOut; color: string; on: number };

/** items falling from above the head: k-th starts k*gap beats in, falls for `life` beats (0..1 = p), at a place across the top */
const falling = (u: number, count: number, gap: number, life: number) =>
  Array.from({ length: count }, (_, k) => {
    const t = pos(u - k * gap, count * gap);
    return { k, p: t / life, show: u >= k * gap && t < life, fx: spread(k) };
  });

export const MoreProp3: React.FC<P> = ({ kind, cx, footY, height, u, out, color, on }) => {
  const head = footY - height - out.m.h;
  // the fall: from above the head to about the middle of the body, to the right of centre
  const place = (fx: number, p: number, sway = 0) => ({
    x: cx - height * 0.1 + fx * height * 0.62 + sway,
    y: head - height * 0.25 + p * height * 0.95,
  });
  switch (kind) {
    case "confetti":
      return (
        <>
          {falling(u, 9, 0.25, 2).map(({ k, p, show, fx }) => {
            if (!show) return null;
            const w = height * 0.035;
            const { x, y } = place(fx, p, Math.sin(p * Math.PI * 2 + k) * height * 0.03);
            return <div key={k} style={{ position: "absolute", left: x, top: y, width: w, height: w * 1.8, background: COLORS[k % COLORS.length], borderRadius: w * 0.2, opacity: on * clamp01(p * 6) * (1 - smooth((p - 0.8) / 0.2)), rotate: `${k * 40 + p * 360}deg` }} />;
          })}
        </>
      );
    case "sparkles":
      return (
        <>
          {[0, 1, 2, 3].map((k) => {
            const tw = 0.5 + 0.5 * Math.sin(u * Math.PI + k * 1.7); // one soft twinkle every two beats
            const s = height * (0.1 + 0.05 * (k % 2)) * (0.5 + 0.5 * tw);
            const x = cx - height * 0.12 + spread(k, 0.2) * height * 0.62;
            const y = head - height * 0.05 + (k % 2) * height * 0.22 + spread(k, 0.6) * height * 0.1;
            return (
              <svg key={k} viewBox="0 0 100 100" width={s} height={s} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, opacity: on * (0.3 + 0.7 * tw), rotate: `${tw * 20}deg` }}>
                <path d={star4} fill={k % 2 ? "#FFD23F" : "#FFFFFF"} stroke={color} strokeWidth={4} strokeLinejoin="round" />
              </svg>
            );
          })}
        </>
      );
    case "raindrops":
      return (
        <>
          {falling(u, 8, 0.2, 0.9).map(({ k, p, show, fx }) => {
            if (!show) return null;
            const h = height * 0.07;
            const { x, y } = place(fx, p);
            return <div key={k} style={{ position: "absolute", left: x, top: y, width: h * 0.4, height: h, borderRadius: "50% 50% 50% 50% / 70% 70% 30% 30%", background: "#5BB8F5", border: "2px solid #FFFFFF", opacity: on * clamp01(p * 8) * (1 - smooth((p - 0.85) / 0.15)) }} />;
          })}
        </>
      );
    case "snowflakes":
      return (
        <>
          {falling(u, 6, 0.5, 3).map(({ k, p, show, fx }) => {
            if (!show) return null;
            const s = height * (0.07 + 0.03 * (k % 2));
            const { x, y } = place(fx, p, Math.sin(p * Math.PI * 3 + k) * height * 0.05);
            return (
              <svg key={k} viewBox="0 0 100 100" width={s} height={s} style={{ position: "absolute", left: x, top: y, opacity: on * clamp01(p * 6) * (1 - smooth((p - 0.8) / 0.2)), rotate: `${p * 120}deg` }}>
                {[0, 60, 120].map((a) => (
                  <line key={a} x1={50} y1={8} x2={50} y2={92} stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" transform={`rotate(${a} 50 50)`} />
                ))}
                {[0, 60, 120].map((a) => (
                  <line key={a} x1={50} y1={8} x2={50} y2={92} stroke="#9ED8FF" strokeWidth={4} strokeLinecap="round" transform={`rotate(${a} 50 50)`} />
                ))}
              </svg>
            );
          })}
        </>
      );
    case "leaves":
      return (
        <>
          {falling(u, 5, 0.6, 3).map(({ k, p, show, fx }) => {
            if (!show) return null;
            const s = height * 0.1;
            const { x, y } = place(fx, p, Math.sin(p * Math.PI * 2.5 + k) * height * 0.08);
            const c = ["#F4A03A", "#E0662B", "#8CC152", "#D9A441", "#C4452D"][k % 5];
            return (
              <svg key={k} viewBox="0 0 100 100" width={s} height={s} style={{ position: "absolute", left: x, top: y, opacity: on * clamp01(p * 6) * (1 - smooth((p - 0.8) / 0.2)), rotate: `${Math.sin(p * Math.PI * 2.5 + k) * 50}deg` }}>
                <path d={leaf} fill={c} stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
              </svg>
            );
          })}
        </>
      );
    case "balloons":
      // two small balloons drift up beside the head on their strings and fade near the top
      return (
        <>
          {[0, 1].map((k) => {
            const t = pos(u - k * 1.2, 4);
            const p = t / 4;
            if (u < k * 1.2) return null;
            const s = height * 0.15;
            const x = cx + height * (0.4 + 0.16 * k) + Math.sin(p * Math.PI * 2 + k * 2) * height * 0.04;
            const y = footY - height * (0.6 + 0.9 * p) - out.m.h - s;
            return (
              <svg key={k} viewBox="0 0 60 100" width={s} height={s * 1.6} style={{ position: "absolute", left: x - s / 2, top: y, opacity: on * clamp01(p * 6) * (1 - smooth((p - 0.8) / 0.2)) }}>
                <path d="M30 94 C26 80 34 76 30 66" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
                <ellipse cx={30} cy={32} rx={26} ry={30} fill={COLORS[(k * 2) % COLORS.length]} stroke="#FFFFFF" strokeWidth={5} />
                <ellipse cx={20} cy={20} rx={6} ry={9} fill="#FFFFFF" opacity={0.55} />
              </svg>
            );
          })}
        </>
      );
  }
};
