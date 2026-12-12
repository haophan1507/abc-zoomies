// Top strip: the 26 letters, each turning into its little character once its bar is done.
import React from "react";
import { mix } from "../../theme";
import { Character } from "../characters/Character";
import { popIn, smooth, wobble } from "../motion";
import { still } from "../poses";
import { useSet } from "../SetContext";
import { ICON_H, SLOT_W, slotX, STRIP_FOOT } from "../stage";
import type { Cues } from "../timeline";

export const Strip: React.FC<{ beat: number; cues: Cues }> = ({ beat, cues }) => {
  const { set, letters } = useSet();
  const firstLetter = Math.min(...cues.letters.map((l) => l.start));
  const fadeIn = smooth((beat - firstLetter + 1) / 1.5);
  const fadeOut = smooth((beat - cues.finale.start) / 1.5);
  if (fadeIn <= 0 || fadeOut >= 1) return null;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fadeIn * (1 - fadeOut) }}>
      <div
        style={{
          position: "absolute",
          left: slotX(0) - SLOT_W / 2 - 14,
          width: 26 * SLOT_W + 28,
          top: 34,
          height: 104,
          borderRadius: 52,
          background: "rgba(255,255,255,0.6)",
        }}
      />
      {letters.map((L, i) => {
        const seg = cues.letters[i];
        const got = beat - (seg.start + seg.beats);
        const curAmt = smooth((beat - seg.start + 0.3) / 0.4) * (1 - smooth(got / 0.3));
        return (
          <React.Fragment key={L.upper}>
            {got < 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: slotX(i) - 26,
                  top: 60,
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  background: mix("#FFFFFF", L.color, curAmt),
                  textAlign: "center",
                  fontFamily: set.font.family,
                  fontWeight: 700,
                  fontSize: 34,
                  lineHeight: "52px",
                  color: mix("#BCB2AA", "#FFFFFF", curAmt),
                  scale: 1 + 0.18 * curAmt,
                }}
              >
                {L.upper}
              </div>
            ) : (
              <Character upper={L.upper} look={still("stand")} x={slotX(i)} footY={STRIP_FOOT} height={ICON_H * popIn(got, 0.5)} sy={1 + wobble(got, 0.2)} sx={1 - wobble(got, 0.2)} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
