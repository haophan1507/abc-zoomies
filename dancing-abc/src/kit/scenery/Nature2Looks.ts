// Daytime colours of the shared places of Nature2.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const NATURE2_DAY: Partial<Record<SharedPlace, Land>> = {
  orchard: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  pond: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  autumn: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  bamboo: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  savanna: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  dino: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  moon: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
};

export const NATURE2_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {};
