// The set's title riding on top of the first scene, for songs that start singing right away.
import React from "react";
import { drop, DROP_TOTAL, idle, REST, smooth } from "../motion";
import { useSet } from "../SetContext";
import { outlineText, W } from "../stage";

/** b = beats since the banner started, hold = beats it stays */
export const TitleBanner: React.FC<{ b: number; hold: number }> = ({ b, hold }) => {
  const { set, letters } = useSet();
  const up = smooth((b - (hold - 1.1)) / 0.9);
  if (up >= 1) return null;
  const size = Math.min(150, Math.floor(1700 / (set.title.length * 0.62)));
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: 40, textAlign: "center", whiteSpace: "nowrap", translate: `0 ${-up * 260}px`, opacity: 1 - up }}>
      {set.title.split("").map((ch, k) => {
        const t = b + 0.4 - k * 0.1;
        if (ch === " ") return <span key={k} style={{ display: "inline-block", width: size * 0.3 }} />;
        const m = t < 0 ? { ...REST, h: 2000 } : t < DROP_TOTAL ? drop(t, 320) : idle(b + k * 0.15, 8);
        return (
          <span
            key={k}
            style={{
              display: "inline-block",
              fontSize: size,
              ...outlineText(set.font.family, set.palette.ink, letters[(k * 5) % 26].color, size * 0.1),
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
