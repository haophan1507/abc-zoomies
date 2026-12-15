// Shared places (zoo, stadium, station, airport, harbor, construction): not drawn yet.
import type React from "react";
import type { P } from "./parts";
import type { SharedPlace } from "./places";

export const TOWN1_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  zoo: () => null,
  stadium: () => null,
  station: () => null,
  airport: () => null,
  harbor: () => null,
  construction: () => null,
};
