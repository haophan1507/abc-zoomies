// Daytime colours of the shared places of Nature2.tsx (colors.ts makes sunset and night from them), and a sky of their own
// for the places that need one: autumn and the savanna have a warmer sky, the dinosaur land a minty one, the moon the dark
// sky of space (kept dusky and soft). Plain data.
import type { TimeOfDay } from "../places";
import type { Land } from "./colors";
import type { SharedPlace } from "./places";

export const NATURE2_DAY: Partial<Record<SharedPlace, Land>> = {
  orchard: { far: "#CDEBC0", mid: "#B3DDA0", near: "#92CD8E", ground: "#CBE8B2", band: "#DAF0C6", accent: "#F59A94" },
  pond: { far: "#C6E7D6", mid: "#A9DACB", near: "#8FCB9A", ground: "#CDE8B8", band: "#DCEFCB", accent: "#FFD870" },
  autumn: { far: "#F7DFB6", mid: "#F3CB92", near: "#EBAA86", ground: "#EBD8B0", band: "#F3E6C6", accent: "#EA8A72" },
  bamboo: { far: "#D6ECD2", mid: "#BFE0BE", near: "#9CCFA2", ground: "#D0E8BF", band: "#DDF0CF", accent: "#F2E8A6" },
  savanna: { far: "#F7E4B2", mid: "#F0D28E", near: "#CFCB8C", ground: "#EFDEAA", band: "#F7ECC6", accent: "#F4AA70" },
  dino: { far: "#CBE9C8", mid: "#A9DCB2", near: "#80C89C", ground: "#CEE7B2", band: "#DDF0C8", accent: "#F8B88C" },
  moon: { far: "#BDB8DB", mid: "#CDC8E6", near: "#DEDAF0", ground: "#DAD6EB", band: "#E7E4F3", accent: "#8CC8F2" },
};

export const NATURE2_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {
  autumn: { day: ["#C9E3F6", "#FFEFD2"], sunset: ["#CFA2C6", "#FFD3A0"], night: ["#4E5688", "#8E8CBE"] },
  savanna: { day: ["#BDE0F8", "#FFF0CC"], sunset: ["#E0A2B8", "#FFD08E"], night: ["#4E5688", "#8E8CBE"] },
  dino: { day: ["#BDE8DC", "#FFF3D2"], sunset: ["#D6A4C0", "#FFD2A0"], night: ["#4A5A88", "#86A0BE"] },
  moon: { day: ["#5C5CA0", "#9C8CCB"], sunset: ["#6A4F96", "#C48BB0"], night: ["#33366C", "#605898"] },
};
