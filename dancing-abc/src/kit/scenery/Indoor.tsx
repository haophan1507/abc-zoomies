// Shared places (classroom, bedroom, kitchen, bakery, toyRoom, library, rainy, lanternFest): not drawn yet.
import type React from "react";
import type { P } from "./parts";
import type { SharedPlace } from "./places";

export const INDOOR_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  classroom: () => null,
  bedroom: () => null,
  kitchen: () => null,
  bakery: () => null,
  toyRoom: () => null,
  library: () => null,
  rainy: () => null,
  lanternFest: () => null,
};
