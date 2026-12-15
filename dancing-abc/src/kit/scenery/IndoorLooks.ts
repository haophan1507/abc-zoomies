// Daytime colours of the shared places of Indoor.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const INDOOR_DAY: Partial<Record<SharedPlace, Land>> = {
  // the five rooms: far = the wall, mid = the lower panel or second tone, near = the big furniture, ground/band = the common floor
  classroom: { far: "#FBF0D4", mid: "#CFE6C8", near: "#A9D4B2", ground: "#EFDFBC", band: "#F7ECD3", accent: "#FFB8C2" },
  bedroom: { far: "#E7E0F7", mid: "#D6CDEE", near: "#F8C9D8", ground: "#EADFEA", band: "#F4EBF3", accent: "#FFD98A" },
  kitchen: { far: "#FFF1D6", mid: "#C3E6E0", near: "#F3CDA4", ground: "#F2E5CC", band: "#F9F0DC", accent: "#F8A69C" },
  bakery: { far: "#FCE5D6", mid: "#F7CCC4", near: "#EEC594", ground: "#F4E0C8", band: "#FAEEDD", accent: "#F6A8BA" },
  toyRoom: { far: "#FFF3C4", mid: "#C4E2F4", near: "#F7BBAA", ground: "#F3E4BC", band: "#F9EFD2", accent: "#A6DBAE" },
  library: { far: "#F2E4CE", mid: "#C9DDEB", near: "#EAB98E", ground: "#EADBC0", band: "#F4E9D3", accent: "#BBA9E6" },
  // outdoors
  rainy: { far: "#C9D5DD", mid: "#B8CCCB", near: "#A9CFBA", ground: "#DDE5EB", band: "#E9EEF3", accent: "#FFB5A8" },
  lanternFest: { far: "#EBD9EF", mid: "#F5D6C6", near: "#F3BCAA", ground: "#EDE1CF", band: "#F5EDDF", accent: "#FF9F96" },
};

export const INDOOR_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {
  rainy: { day: ["#C3CFDB", "#E4EAF1"], sunset: ["#BDA9CC", "#F0D0C6"], night: ["#4A5580", "#7C84AB"] },
};
