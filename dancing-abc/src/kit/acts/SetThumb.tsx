// A still of a letter set: its backdrop with three friends standing on it. Not a video: scripts/sets/thumbs.mjs takes
// a still of it for the small picture the app shows on the set's tile.
import React from "react";
import { Actor } from "../characters/Character";
import { REST } from "../motion";
import { still } from "../poses";
import { Show } from "../Show";
import { FOOT_Y } from "../stage";
import type { SetDef } from "../types";

const X = [440, 960, 1480];

export const SetThumb: React.FC<{ set: SetDef }> = ({ set }) => (
  <Show set={set} bpm={120} firstBeatSec={0} stageColor={() => set.palette.neutralStage}>
    {set.texts.introCast.map((u, k) => (
      <Actor key={u} upper={u} look={still(k === 1 ? "wave" : "stand")} x={X[k]} footY={FOOT_Y - 40} height={580} m={REST} />
    ))}
  </Show>
);
