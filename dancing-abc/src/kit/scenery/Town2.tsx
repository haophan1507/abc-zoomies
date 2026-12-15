// Shared places (market, raceTrack, village, lighthouse, camp, pirate): not drawn yet.
import type React from "react";
import type { P } from "./parts";
import type { SharedPlace } from "./places";

export const TOWN2_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  market: () => null,
  raceTrack: () => null,
  village: () => null,
  lighthouse: () => null,
  camp: () => null,
  pirate: () => null,
};
