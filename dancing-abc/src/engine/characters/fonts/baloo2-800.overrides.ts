// Hand fixes to the measured Baloo 2 anchors (see ../fontMetrics.ts).
import type { AnchorOverrides } from "../fontMetrics";

export const overrides: AnchorOverrides = {
  // the stem is the only place: put the face in its upper middle instead of at the very top
  I: { face: [0, 38, 0.7] },
  // centre of the bowl instead of its left corner
  U: { face: [0, 71, 0.8] },
};
