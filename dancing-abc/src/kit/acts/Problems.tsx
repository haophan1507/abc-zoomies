// A red banner over the video while its script has mistakes (a song map with overlapping or too-short lines, a file that cannot be read).
// It is drawn in renders too, on purpose: a video made from a broken script must not pass for a finished one.
import React from "react";
import { AbsoluteFill } from "remotion";

export const Problems: React.FC<{ title: string; problems: string[]; solid?: boolean }> = ({ title, problems, solid }) => {
  if (!problems.length) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", padding: 40, backgroundColor: solid ? "#3B0A0A" : undefined }}>
      <div style={{ maxWidth: 1700, padding: "24px 36px", borderRadius: 18, background: "rgba(170,0,0,0.92)", color: "#FFFFFF", fontFamily: "monospace", fontSize: 34, lineHeight: 1.4 }}>
        <div style={{ fontWeight: 700 }}>{title}</div>
        {problems.slice(0, 8).map((p) => (
          <div key={p}>{`• ${p}`}</div>
        ))}
        {problems.length > 8 ? <div>{`… và ${problems.length - 8} lỗi nữa`}</div> : null}
      </div>
    </AbsoluteFill>
  );
};
