// Six more code-drawn extras for a move (ActProps.tsx): hearts, music notes, stars, bubbles, sun rays, wind lines.
// They stay above the head or on the character's right, so beside a word card (on its left) they never cover it.
import React from "react";
import { clamp01, smooth } from "../motion";
import type { MoveOut } from "../moves";
import type { MorePropKind } from "../moveNames";

const heart = "M50 88 C20 66 4 48 4 30 C4 14 16 4 30 4 C40 4 47 10 50 18 C53 10 60 4 70 4 C84 4 96 14 96 30 C96 48 80 66 50 88Z";
const note = "M38 8 L86 0 L86 64 A14 12 0 1 1 74 52 L74 22 L50 26 L50 72 A14 12 0 1 1 38 60Z";
const star5 = "M50 4 L62 36 L96 38 L69 59 L79 92 L50 73 L21 92 L31 59 L4 38 L38 36Z";
const pos = (v: number, n: number) => ((v % n) + n) % n;

type P = { kind: MorePropKind; cx: number; footY: number; height: number; u: number; len: number; out: MoveOut; color: string; on: number };

/** things that rise from beside the head and fade: k-th starts k * gap beats in, each lasts `life` beats */
const rising = (u: number, count: number, gap: number, life: number) =>
  Array.from({ length: count }, (_, k) => {
    const t = pos(u - k * gap, count * gap);
    return { k, p: t / life, show: u >= k * gap && t < life };
  });

export const MoreProp: React.FC<P> = ({ kind, cx, footY, height, u, out, color, on }) => {
  const head = footY - height - out.m.h;
  switch (kind) {
    case "hearts":
    case "notes":
      return (
        <>
          {rising(u, 3, 0.5, 1.5).map(({ k, p, show }) => {
            if (!show) return null;
            const s = height * (kind === "hearts" ? 0.16 : 0.15) * (0.8 + 0.3 * p);
            const x = cx + height * (0.38 + 0.1 * k) + Math.sin(p * Math.PI * 2 + k) * height * 0.05;
            const y = head + height * (0.35 - 0.45 * p);
            return (
              <svg key={k} viewBox="-6 -6 112 112" width={s} height={s} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, opacity: on * clamp01(p * 6) * (1 - smooth((p - 0.6) / 0.4)), rotate: `${(k % 2 ? 1 : -1) * 12}deg` }}>
                <path d={kind === "hearts" ? heart : note} fill={kind === "hearts" ? "#FF5C8A" : color} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
              </svg>
            );
          })}
        </>
      );
    case "stars": {
      // three small stars going slowly round above the head, one turn every four beats
      return (
        <>
          {[0, 1, 2].map((k) => {
            const a = (u / 4) * Math.PI * 2 + (k * Math.PI * 2) / 3;
            const s = height * 0.12 * (0.85 + 0.15 * Math.sin(a));
            const x = cx + Math.cos(a) * height * 0.36;
            const y = head - height * 0.04 + Math.sin(a) * height * 0.07;
            return (
              <svg key={k} viewBox="-6 -6 112 112" width={s} height={s} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, opacity: on }}>
                <path d={star5} fill={k === 1 ? "#FFD23F" : color} stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
              </svg>
            );
          })}
        </>
      );
    }
    case "bubbles":
      return (
        <>
          {rising(u, 4, 0.45, 1.8).map(({ k, p, show }) => {
            if (!show) return null;
            const d = height * (0.07 + 0.03 * (k % 2)) * (1 + 0.4 * p);
            const x = cx + height * (0.34 + 0.08 * (k % 3)) + Math.sin(p * Math.PI * 3 + k) * height * 0.04;
            const y = footY - height * (0.55 + 0.6 * p) - out.m.h;
            return (
              <div
                key={k}
                style={{
                  position: "absolute",
                  left: x - d / 2,
                  top: y - d / 2,
                  width: d,
                  height: d,
                  borderRadius: "50%",
                  border: `${Math.max(3, d * 0.08)}px solid #FFFFFF`,
                  background: `radial-gradient(circle at 32% 30%, #FFFFFFDD 0 14%, ${color}33 30%, ${color}22 100%)`,
                  opacity: on * clamp01(p * 6) * (1 - smooth((p - 0.75) / 0.25)),
                }}
              />
            );
          })}
        </>
      );
    case "rays": {
      // a little sun of soft rays at the top right of the head, glowing on each beat
      const glow = 0.6 + 0.4 * Math.pow(Math.cos(Math.PI * u), 2);
      const s = height * 0.42;
      return (
        <svg viewBox="0 0 100 100" width={s} height={s} style={{ position: "absolute", left: cx + height * 0.3 - s / 2, top: head + height * 0.02 - s / 2, opacity: on * glow, rotate: `${u * 15}deg` }}>
          {Array.from({ length: 8 }, (_, k) => (
            <line key={k} x1={50} y1={20} x2={50} y2={6} stroke="#FFC93C" strokeWidth={7} strokeLinecap="round" transform={`rotate(${k * 45} 50 50)`} />
          ))}
          <circle cx={50} cy={50} r={20} fill="#FFD84D" stroke="#FFFFFF" strokeWidth={5} />
        </svg>
      );
    }
    case "wind": {
      // three curly lines that blow past the right side, one after another
      return (
        <>
          {[0, 1, 2].map((k) => {
            const t = pos(u - k * 0.33, 1);
            const w = height * 0.5;
            const x = cx + height * 0.32 + t * height * 0.35;
            const y = footY - height * (0.3 + 0.22 * k) - out.m.h * 0.6;
            return (
              <svg key={k} viewBox="0 0 100 40" width={w} height={w * 0.4} style={{ position: "absolute", left: x, top: y, opacity: on * Math.sin(Math.PI * t) * (u >= k * 0.33 ? 1 : 0) }}>
                <path d="M4 24 C30 24 50 24 70 22 C86 20 90 8 80 6 C72 4 68 12 74 16" fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" />
                <path d="M4 24 C30 24 50 24 70 22" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" opacity={0.5} />
              </svg>
            );
          })}
        </>
      );
    }
  }
};
