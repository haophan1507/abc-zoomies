// Daytime colours of the shared places of Town1.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const TOWN1_DAY: Partial<Record<SharedPlace, Land>> = {
  zoo: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  stadium: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  station: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  airport: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  harbor: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
  construction: { far: "#CFEBC8", mid: "#B5DFA6", near: "#9ED39A", ground: "#C6E8B4", band: "#D5EEC6", accent: "#FFC2D3" },
};

export const TOWN1_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {};
