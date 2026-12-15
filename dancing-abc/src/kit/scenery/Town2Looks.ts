// Daytime colours of the shared places of Town2.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
// Each place keeps its own palette: market = peach and mint, raceTrack = lavender hills and a grey-green infield,
// village = hay yellow and fresh green with red roofs, lighthouse = a sea-blue bay with a sage meadow, camp = dusty
// forest greens with an orange tent, pirate = turquoise sea with a sand island.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const TOWN2_DAY: Partial<Record<SharedPlace, Land>> = {
  market: { far: "#FBE2CC", mid: "#F6D3B8", near: "#C8E6B0", ground: "#EBE0C6", band: "#F5EDD8", accent: "#F6A9B2" },
  raceTrack: { far: "#D6E3F4", mid: "#C2DAB8", near: "#B0D8B0", ground: "#E2E8D2", band: "#EDF1E0", accent: "#F59FA6" },
  village: { far: "#D8EBC2", mid: "#C6E4A6", near: "#A8D898", ground: "#E3EAC0", band: "#EEF2D2", accent: "#EE8E8A" },
  lighthouse: { far: "#CBE9F3", mid: "#9DD4E6", near: "#B9DDA8", ground: "#E4ECD2", band: "#EFF3E1", accent: "#F28E8E" },
  camp: { far: "#BAD9C6", mid: "#A0CBB0", near: "#88BC9E", ground: "#D8E6C0", band: "#E4EED2", accent: "#F7A97F" },
  pirate: { far: "#BEE6EE", mid: "#8CD0DF", near: "#F5DDAA", ground: "#F3E5BF", band: "#F8EFD3", accent: "#F29A8A" },
};

export const TOWN2_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {
  // a camp wants a starrier, deeper night than the common one
  camp: { day: ["#BFE3FF", "#EDF7FF"], sunset: ["#B79ADA", "#FFD2A8"], night: ["#3C4684", "#7177B4"] },
};
