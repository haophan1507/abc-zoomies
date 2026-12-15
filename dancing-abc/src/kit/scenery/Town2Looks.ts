// Daytime colours of the shared places of Town2.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const TOWN2_DAY: Partial<Record<SharedPlace, Land>> = {
  market: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  raceTrack: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  village: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  lighthouse: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  camp: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  pirate: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
};

export const TOWN2_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {};
