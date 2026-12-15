// The set's title for the newer intros: its letters drop in one by one from `from`, `step` beats apart, bob, and the
// whole title flies up as the intro ends (as the "title" intro does). b = beats since the intro started, len = its length.
import React from "react";
import { drop, DROP_TOTAL, idle, REST, smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { outlineText, W } from "../../../kit/stage";

export const DropTitle: React.FC<{ b: number; len: number; from: number; step: number; top?: number }> = ({ b, len, from, step, top = 150 }) => {
  const { set, letters } = useSet();
  const up = smooth((b - (len - 1.1)) / 0.9);
  if (up >= 1) return null;
  // a long title gets smaller rather than leaving the frame
  const size = Math.min(210, Math.floor(1760 / (set.title.length * 0.62)));
  return (
    <div style={{ position: "absolute", left: 0, width: W, top, textAlign: "center", whiteSpace: "nowrap", translate: `0 ${-up * 320}px`, opacity: 1 - up }}>
      {set.title.split("").map((ch, k) => {
        const t = b - from - k * step;
        if (ch === " ") return <span key={k} style={{ display: "inline-block", width: size * 0.3 }} />;
        const m = t < 0 ? { ...REST, h: 2000 } : t < DROP_TOTAL ? drop(t, 420) : idle(b + k * 0.15, 10);
        return (
          <span
            key={k}
            style={{
              display: "inline-block",
              fontSize: size,
              ...outlineText(set.font.family, set.palette.ink, letters[(k * 5) % 26].color, size * 0.095),
              translate: `0 ${-m.h}px`,
              transformOrigin: "50% 100%",
              scale: `${m.sx} ${m.sy}`,
              opacity: t < 0 ? 0 : 1,
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
};
