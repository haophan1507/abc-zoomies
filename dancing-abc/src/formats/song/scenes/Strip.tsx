// Top strip: the 26 letters, each turning into its little character once its bar is done.
import React from "react";
import { mix } from "../../../kit/theme";
import { Character } from "../../../kit/characters/Character";
import { popIn, smooth, wobble } from "../../../kit/motion";
import { still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import type { StripPlan } from "../strip";
import { ICON_H, SLOT_W, slotX, STRIP_FOOT } from "../../../kit/stage";

export type { StripPlan };

/** how high (0..1) slot i is in a wave or in its own "sung again" hop at this beat */
const lift = (plan: StripPlan, i: number, beat: number) => {
  let v = 0;
  for (const w of plan.waves ?? []) {
    if (beat < w.from || beat > w.to) continue;
    // two sweeps A to Z across the window, each slot up for a third of a sweep
    const sweep = (w.to - w.from) / 2;
    const u = (((beat - w.from) % sweep) / sweep) * 1.35 - i / 26;
    if (u > 0 && u < 0.35) v = Math.max(v, Math.sin((Math.PI * u) / 0.35));
  }
  for (const a of plan.again ?? []) if (a.i === i && beat >= a.from && beat < a.to) v = Math.max(v, Math.abs(Math.sin(Math.PI * (beat - a.from))));
  return v;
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
        const up = lift(plan, i, beat) * 18;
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
                  translate: `0 ${-up}px`,
                }}
              >
                {L.upper}
              </div>
            ) : (
              <Character upper={L.upper} look={still("stand")} x={slotX(i)} footY={STRIP_FOOT - up} height={ICON_H * popIn(got, 0.5)} sy={1 + wobble(got, 0.2)} sx={1 - wobble(got, 0.2)} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
