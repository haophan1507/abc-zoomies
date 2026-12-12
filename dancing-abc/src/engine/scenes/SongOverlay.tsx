// Studio-only helper: which line of the song map is playing. Guessed lines show red.
import React from "react";
import { getRemotionEnvironment } from "remotion";
import type { Shot } from "../song/plan";

export const SongOverlay: React.FC<{ active: { shot: Shot; t: number }[]; beat: number; sec: number }> = ({ active, beat, sec }) => {
  if (getRemotionEnvironment().isRendering) return null;
  return (
    <div style={{ position: "absolute", bottom: 24, left: 24, maxWidth: 1500, fontFamily: "monospace", fontSize: 28, lineHeight: 1.35, color: "#FFFFFF" }}>
      {active.map(({ shot, t }) => (
        <div key={shot.id} style={{ padding: "8px 16px", borderRadius: 10, marginTop: 6, background: shot.status === "guess" ? "rgba(200,0,0,0.75)" : "rgba(0,0,0,0.65)" }}>
          {`${shot.kind} · ${shot.scene}${shot.letter !== undefined ? ` · ${String.fromCharCode(65 + shot.letter)}` : ""}${shot.word ? ` · ${shot.word}` : ""} · t=${t.toFixed(1)}/${shot.beats.toFixed(1)}${shot.status === "guess" ? " · ĐOÁN" : ""}`}
          {shot.text ? <div style={{ opacity: 0.85 }}>{shot.text}</div> : null}
        </div>
      ))}
      <div style={{ padding: "4px 16px" }}>{`${sec.toFixed(2)}s · beat ${beat.toFixed(1)}`}</div>
    </div>
  );
};
