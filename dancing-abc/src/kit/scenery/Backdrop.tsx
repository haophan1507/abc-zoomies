// What is behind the characters: the set's own backdrop, or a shared place (places.ts) when the video is at one.
// With no shared place now or just before, this is exactly the set's Background as it always was (old videos unchanged).
// At a change of place the new one fades in over the old for one beat, whichever of the two draws each.
import React from "react";
import { AbsoluteFill } from "remotion";
import type { PlaceNow } from "../places";
import type { SetDef } from "../types";
import { isSharedPlace } from "./places";
import { SharedScenery } from "./Scenery";

type Props = { Background: SetDef["Background"]; beat: number; color: string; place: PlaceNow | null };

export const Backdrop: React.FC<Props> = ({ Background, beat, color, place }) => {
  const prevShared = Boolean(place?.prev && place.mix < 1 && isSharedPlace(place.prev.place));
  if (!place || (!isSharedPlace(place.place) && !prevShared)) return <Background beat={beat} color={color} place={place} />;
  const one = (p: { place: string; time: PlaceNow["time"] }) =>
    isSharedPlace(p.place) ? <SharedScenery place={p.place} time={p.time} beat={beat} color={color} /> : <Background beat={beat} color={color} place={{ ...p, prev: null, mix: 1 }} />;
  const fading = place.prev && place.mix < 1;
  return (
    <AbsoluteFill>
      {fading && place.prev ? one(place.prev) : null}
      <AbsoluteFill style={{ opacity: fading ? place.mix : 1 }}>{one(place)}</AbsoluteFill>
    </AbsoluteFill>
  );
};
