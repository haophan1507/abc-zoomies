// Small code-drawn extras that go with an action move: glints above a reach, dust under a landing, sleepy z's,
// a ripple of water, robot beeps. Only for what the character art does not already show.
import React from "react";
import { Puff } from "../fx/Puff";
import { clamp01, smooth } from "../motion";
import type { MoveOut, PropKind } from "../moves";
import { useSet } from "../SetContext";
import { MoreProp } from "./MoreProps";
import { MoreProp3 } from "./MoreProps3";
import { isProp3 } from "../moveNames";

const star4 = "M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z";

/**
 * x / footY / height = the character's spot and size, u = beats since the action began, len = beats it lasts,
 * out = its move right now, color = the letter's color.
 */
export const ActProp: React.FC<{ kind: PropKind; x: number; footY: number; height: number; u: number; len: number; out: MoveOut; color: string }> = ({ kind, x, footY, height, u, len, out, color }) => {
  const { set } = useSet();
  if (u < 0 || u > len + 0.7) return null;
  const on = smooth(u / 0.2) * (1 - smooth((u - len) / 0.3));
  const cx = x + out.dx;
  switch (kind) {
    case "glint":
      return (
        <>
          {[-1, -0.5, 0, 0.5, 1].map((k, j) => {
            const tw = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 + j * 1.9);
            const s = height * (0.13 + 0.06 * (j % 2)) * (0.6 + 0.4 * tw);
            const px = cx + k * height * 0.42;
            const py = footY - height * 1.12 - (1 - Math.abs(k)) * height * 0.12 - out.m.h;
            return (
              <svg key={j} viewBox="0 0 100 100" width={s} height={s} style={{ position: "absolute", left: px - s / 2, top: py - s / 2, opacity: on * (0.35 + 0.65 * tw) }}>
                <path d={star4} fill={j % 2 ? color : "#FFFFFF"} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
              </svg>
            );
          })}
        </>
      );
    case "dust":
      return (
        <>
          {out.hits.map((h) => (
            <Puff key={h} x={cx} y={footY} t={u - h} spread={height * 0.5} />
          ))}
        </>
      );
    case "zz":
      return (
        <>
          {[0, 1, 2].map((k) => {
            const t = (((u - k * 0.55) % 1.65) + 1.65) % 1.65;
            const p = t / 1.65;
            if (u < k * 0.55) return null;
            return (
              <div
                key={k}
                style={{
                  position: "absolute",
                  left: cx + height * (0.3 + 0.16 * p),
                  top: footY - height * (0.72 + 0.4 * p),
                  fontFamily: set.font.family,
                  fontWeight: 700,
                  fontSize: height * (0.1 + 0.07 * p),
                  color: "#FFFFFF",
                  WebkitTextStroke: `${height * 0.012}px ${color}`,
                  paintOrder: "stroke fill",
                  opacity: on * clamp01(p * 5) * (1 - smooth((p - 0.6) / 0.4)),
                  rotate: `${-12 + 20 * p}deg`,
                }}
              >
                z
              </div>
            );
          })}
        </>
      );
    case "wave": {
      const w = height * 1.5;
      const ph = u * 2.2;
      let d = "";
      for (let k = 0; k <= 30; k++) d += `${k ? "L" : "M"}${((k / 30) * w).toFixed(1)} ${(16 + 9 * Math.sin((k / 30) * Math.PI * 6 + ph)).toFixed(1)}`;
      return (
        <svg width={w} height={36} style={{ position: "absolute", left: cx - w / 2, top: footY - 8, opacity: on }}>
          <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" />
          <path d={d} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
        </svg>
      );
    }
    case "beep": {
      // a flash of three short rays beside the head on each stomp
      const since = Math.min(...out.hits.map((h) => u - h).filter((v) => v >= 0), Infinity);
      const flash = since < 0.45 ? 1 - since / 0.45 : 0;
      if (flash <= 0) return null;
      return (
        <svg width={height * 0.36} height={height * 0.36} viewBox="0 0 100 100" style={{ position: "absolute", left: cx + height * 0.3, top: footY - height * 1.08 - out.m.h, opacity: flash, scale: 0.8 + 0.4 * (1 - flash) }}>
          {[-35, 0, 35].map((a) => (
            <line key={a} x1={22} y1={78} x2={70} y2={30} stroke={color} strokeWidth={11} strokeLinecap="round" transform={`rotate(${a} 14 86)`} />
          ))}
        </svg>
      );
    }
    default:
      if (isProp3(kind)) return <MoreProp3 kind={kind} cx={cx} footY={footY} height={height} u={u} len={len} out={out} color={color} on={on} />;
      return <MoreProp kind={kind} cx={cx} footY={footY} height={height} u={u} len={len} out={out} color={color} on={on} />;
  }
};
