// Daytime colours of the shared places of Town1.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one. Plain data. Each place has its own palette: the zoo a fresh lawn with a golden accent, the
// stadium a stripy pitch, the station warm stone and brick, the airport cool grey-blue, the harbour sea blues with warm
// timber, the building site sand and digger yellow. The floor and band stay light: words are written there.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const TOWN1_DAY: Partial<Record<SharedPlace, Land>> = {
  zoo: { far: "#CDEBC0", mid: "#B9E0A2", near: "#A3D79C", ground: "#D2E8B4", band: "#DFF0C6", accent: "#FFD08A" },
  stadium: { far: "#C9E8D2", mid: "#B0DEA8", near: "#98D49E", ground: "#CDEBB6", band: "#DCF1C8", accent: "#FFB5A8" },
  station: { far: "#DCE0EE", mid: "#CBD4EA", near: "#F0C6B4", ground: "#E8E0DA", band: "#F2EDE8", accent: "#FFD98A" },
  airport: { far: "#CDE3F2", mid: "#B8DCC4", near: "#F4C9B6", ground: "#DCE3EC", band: "#E8EDF4", accent: "#FF9F9A" },
  harbor: { far: "#C8E2EE", mid: "#A6D6E8", near: "#F0CBA2", ground: "#EADFC8", band: "#F3EBD7", accent: "#FF9C8C" },
  construction: { far: "#F1E4C6", mid: "#EAD3A8", near: "#FFD27A", ground: "#EBDDB8", band: "#F5EACD", accent: "#FFA672" },
};

export const TOWN1_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {};
