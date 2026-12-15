// Daytime colours of the shared places of Nature1.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const NATURE1_DAY: Partial<Record<SharedPlace, Land>> = {
  island: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  arctic: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  volcano: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  cave: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  waterfall: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  flowerField: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  riceField: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
};

export const NATURE1_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {};
