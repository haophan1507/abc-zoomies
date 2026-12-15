// Shared places (island, arctic, volcano, cave, waterfall, flowerField, riceField): not drawn yet.
import type React from "react";
import type { P } from "./parts";
import type { SharedPlace } from "./places";

export const NATURE1_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  island: () => null,
  arctic: () => null,
  volcano: () => null,
  cave: () => null,
  waterfall: () => null,
  flowerField: () => null,
  riceField: () => null,
};
