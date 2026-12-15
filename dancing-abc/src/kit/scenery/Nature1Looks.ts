// Daytime colours of the shared places of Nature1.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
//   island: far/mid = the two blues of the sea, near = palm green, ground = the pale lagoon in front (sand is mixed in the drawing)
//   arctic: far/mid = ice sea and ice ridges, near = ice white, accent = scarf pink
//   volcano: far/mid = rock, near = fern green, accent = pale lava orange
//   cave: far/mid/near = the rock wall in three lilacs, accent = crystal pink
//   waterfall: far/mid = cliff greys, near = tree green, accent = lily flower pink
//   flowerField: far/mid/near = meadow greens, accent = the pink of the biggest flowers
//   riceField: far/mid = misty mountains, near = young rice green, accent = rice-grain gold
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const NATURE1_DAY: Partial<Record<SharedPlace, Land>> = {
  island: { far: "#BDE8EE", mid: "#9ED9E6", near: "#A8DBA0", ground: "#D6F0EE", band: "#E6F7F4", accent: "#FFB7A0" },
  arctic: { far: "#E2EFFA", mid: "#CFE4F6", near: "#F4F9FE", ground: "#EEF6FC", band: "#F7FBFF", accent: "#F6A9C2" },
  volcano: { far: "#E4CFD0", mid: "#D9BBB0", near: "#A8D79A", ground: "#EBDDC6", band: "#F3E9D6", accent: "#FFB78A" },
  cave: { far: "#DCD3EC", mid: "#CBBFE2", near: "#B9AAD8", ground: "#E8E0F2", band: "#F1EBF8", accent: "#FFB6D6" },
  waterfall: { far: "#CFE0EC", mid: "#B9CCDC", near: "#98D2A4", ground: "#D8EBCB", band: "#E3F1D9", accent: "#FFC2D8" },
  flowerField: { far: "#D6EBC0", mid: "#C4E4A8", near: "#9FD79A", ground: "#D2EBB2", band: "#E0F2C4", accent: "#FF9FC0" },
  riceField: { far: "#C9DCE8", mid: "#B6D3DA", near: "#B5E09A", ground: "#E2EBB6", band: "#EBF2C9", accent: "#FFE08A" },
};

export const NATURE1_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {
  arctic: { day: ["#CFE6FA", "#F3F9FF"], sunset: ["#BFA8E2", "#FFD4C4"], night: ["#3C4A86", "#7C8AC0"] },
  volcano: { day: ["#C2DFF8", "#FFF1DE"], sunset: ["#C7A4D6", "#FFCFA8"], night: ["#4C4E88", "#9A8CBE"] },
};
