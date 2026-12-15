// Shared places (orchard, pond, autumn, bamboo, savanna, dino, moon): not drawn yet.
import type React from "react";
import type { P } from "./parts";
import type { SharedPlace } from "./places";

export const NATURE2_DRAW: Partial<Record<SharedPlace, React.FC<P>>> = {
  orchard: () => null,
  pond: () => null,
  autumn: () => null,
  bamboo: () => null,
  savanna: () => null,
  dino: () => null,
  moon: () => null,
};
