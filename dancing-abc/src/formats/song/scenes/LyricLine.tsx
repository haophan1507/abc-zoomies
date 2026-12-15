// The line being sung, along the bottom of the frame, for grown-ups singing along: small, calm, below the feet of the
// characters and the word band of the act scenes. A line shows while it is sung and fades between lines; a shot
// that holds several lines shows them one after another.
import React from "react";
import { smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import type { Shot } from "../plan";

const FADE = 0.3; // beats
const SIZE = 40;
const MAX_W = 1640;
const TOP = 1030;

/** A shot's text holds the song's lines joined by " / ": each gets a share of the shot as long as its text */
const partsOf = (shot: Shot) => {
  const parts = (shot.text ?? "").split(" / ").map((p) => p.trim()).filter(Boolean);
  const total = parts.reduce((n, p) => n + p.length, 0);
  let at = 0;
  return parts.map((text) => {
    const start = at;
    at += (text.length / total) * shot.beats;
    return { text, start, beats: at - start };
  });
};

export const LyricLine: React.FC<{ shots: Shot[]; beat: number }> = ({ shots, beat }) => {
  const { set } = useSet();
  const shot = shots.find((s) => s.text && beat >= s.start && beat < s.start + s.beats);
  if (!shot) return null;
  const t = beat - shot.start;
  const parts = partsOf(shot);
  const k = parts.findIndex((p) => t < p.start + p.beats);
  const part = parts[k < 0 ? parts.length - 1 : k];
  if (!part) return null;
  const u = t - part.start;
  const last = part === parts[parts.length - 1];
  const opacity = smooth(u / FADE) * (last && shot.kind === "finale" ? 1 : smooth((part.beats - u) / FADE));
  // a long line gets smaller rather than leaving the frame
  const size = Math.min(SIZE, Math.floor(MAX_W / (part.text.length * 0.52)));
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: TOP, height: 44, display: "flex", justifyContent: "center", opacity }}>
      <div
        style={{
          maxWidth: MAX_W + 48,
          padding: "0 24px",
          borderRadius: 22,
          background: "rgba(255,255,255,0.82)",
          fontFamily: set.font.family,
          fontWeight: 700,
          fontSize: size,
          lineHeight: "44px",
          color: set.palette.ink,
          boxShadow: `0 4px 0 ${rgba(set.palette.ink, 0.08)}`,
          whiteSpace: "nowrap",
          overflow: "hidden",
        }}
      >
        {part.text}
      </div>
    </div>
  );
};
