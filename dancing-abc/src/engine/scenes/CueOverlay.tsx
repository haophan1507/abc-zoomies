// Studio-only helper: shows which cue segment is playing, to line cues up with the music.
import React from "react";
import { getRemotionEnvironment } from "remotion";
import type { Active } from "../timeline";

export const CueOverlay: React.FC<{ active: Active[]; beat: number }> = ({ active, beat }) => {
  if (getRemotionEnvironment().isRendering) return null;
  return (
    <div
      style={{
        position: "absolute",
        top: 24,
        right: 24,
        padding: "12px 20px",
        borderRadius: 12,
        background: "rgba(0,0,0,0.65)",
        color: "#FFFFFF",
        fontFamily: "monospace",
        fontSize: 30,
        lineHeight: 1.35,
        textAlign: "right",
      }}
    >
      {active.length === 0 ? <div>gap</div> : null}
      {active.map((a) => (
        <div key={`${a.kind}${a.index}`}>{`${a.kind} ${a.index} · t=${a.t.toFixed(1)}/${a.len}`}</div>
      ))}
      <div>{`beat ${beat.toFixed(1)}`}</div>
    </div>
  );
};
