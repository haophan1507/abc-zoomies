// Top strip: the 26 letters, each turning into its little character once its bar is done.
import React from "react";
import { mix } from "../../theme";
import { Character } from "../characters/Character";
import { popIn, smooth, wobble } from "../motion";
import { still } from "../poses";
import { useSet } from "../SetContext";
import { ICON_H, SLOT_W, slotX, STRIP_FOOT } from "../stage";

export type StripPlan = {
  /** beat the strip starts fading in / out */
  showFrom: number;
  hideFrom: number;
  /** per letter: beat its bar starts, beat it is done and becomes a character (null = never) */
  startOf: (number | null)[];
  doneAt: (number | null)[];
  /** windows during which the strip steps aside */
  hide?: { from: number; to: number }[];
};

export const Strip: React.FC<{ beat: number; plan: StripPlan }> = ({ beat, plan }) => {
  const { set, letters } = useSet();
  const fadeIn = smooth((beat - plan.showFrom) / 1.5);
  const fadeOut = smooth((beat - plan.hideFrom) / 1.5);
  const aside = (plan.hide ?? []).reduce((m, w) => Math.max(m, smooth((beat - w.from + 1) / 1) * (1 - smooth((beat - w.to) / 1))), 0);
  if (fadeIn <= 0 || fadeOut >= 1 || aside >= 1) return null;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fadeIn * (1 - fadeOut) * (1 - aside) }}>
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
        const got = beat - (plan.doneAt[i] ?? Infinity);
        const curAmt = smooth((beat - (plan.startOf[i] ?? Infinity) + 0.3) / 0.4) * (1 - smooth(got / 0.3));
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
