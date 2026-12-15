// Daytime colours of the shared places of Indoor.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const INDOOR_DAY: Partial<Record<SharedPlace, Land>> = {
  classroom: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  bedroom: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  kitchen: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  bakery: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  toyRoom: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  library: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  rainy: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  lanternFest: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
};

export const INDOOR_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {};
