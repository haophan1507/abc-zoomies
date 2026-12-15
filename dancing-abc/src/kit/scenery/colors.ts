// Colours of the shared places by time of day. Plain data. Each place has its daytime colours; sunset and night are
// the same colours warmed or cooled, so the eight places stay one family. Everything is kept pale or soft (night is
// a dusky blue, never black) so the characters stay the brightest thing on screen, and the band under the floor stays
// light enough for the words written on it.
import type { TimeOfDay } from "../places";
import { mix } from "../theme";
import type { SharedPlace } from "./places";
import { NATURE1_DAY, NATURE1_SKY } from "./Nature1Looks";
import { NATURE2_DAY, NATURE2_SKY } from "./Nature2Looks";
import { TOWN1_DAY, TOWN1_SKY } from "./Town1Looks";
import { TOWN2_DAY, TOWN2_SKY } from "./Town2Looks";
import { INDOOR_DAY, INDOOR_SKY } from "./IndoorLooks";

/** sky = top and bottom of the sky (the water, under the sea); far/mid/near = the layers back to front; light = the one glowing accent */
export type Look = { skyTop: string; skyBot: string; far: string; mid: string; near: string; ground: string; band: string; accent: string; light: string };

export type Land = Omit<Look, "skyTop" | "skyBot" | "light">;
const L = (far: string, mid: string, near: string, ground: string, band: string, accent: string): Land => ({ far, mid, near, ground, band, accent });

const DAY = {
  garden: L("#CFEBC8", "#B5DFA6", "#9ED39A", "#C6E8B4", "#D5EEC6", "#FFC2D3"),
  beach: L("#BFE6F2", "#A6DAEC", "#9BD3A4", "#F6E3B8", "#F9ECCB", "#FFB9A0"),
  forest: L("#C4E2CC", "#A6D3B2", "#8CC4A0", "#CFE3BC", "#DCEBCC", "#F7A6A0"),
  snow: L("#E2ECF8", "#D0E0F1", "#A9CDB8", "#F2F6FB", "#FAFCFE", "#FFB0A8"),
  space: L("#9F92CC", "#B4A8DA", "#D7CFF0", "#C3BBE0", "#D3CDEA", "#FFC9A8"),
  city: L("#D6DDEE", "#C5CEE6", "#F2CDB8", "#DCD9E4", "#E8E6EE", "#FFD98A"),
  farm: L("#D8EBBE", "#C8E2A6", "#EBA79E", "#E9DDB0", "#F1E8C6", "#FFF1B8"),
  undersea: L("#A9DCE4", "#8FD0C2", "#F5B9C4", "#F2E2BE", "#F7ECD2", "#FFD6A0"),
  desert: L("#F3DDBB", "#EFCB9E", "#9FD0A0", "#F4E2BC", "#F8EBCF", "#F7A9A0"),
  mountain: L("#C9D4EC", "#B3C4E0", "#A9D3B0", "#CFE6C0", "#DCEDD0", "#FFC2D3"),
  candy: L("#F9D3E4", "#F6BFD8", "#C7E8F4", "#FBE3EE", "#FDEEF4", "#FFE08A"),
  castle: L("#D3DBEE", "#B8D8A8", "#E6DDEE", "#CDE8B8", "#DCEFCB", "#F59FB0"),
  playground: L("#CDEBC4", "#B8E0A8", "#F7B3A8", "#E6DDB8", "#F0E8C8", "#FFD36E"),
  rainbowSky: L("#EAF1FC", "#DDE8FA", "#F6E8F4", "#F2F0FB", "#F8F6FD", "#FFC2D3"),
  jungleRiver: L("#BFE2C4", "#9FD3B4", "#86C79C", "#CFE6BC", "#DDEECB", "#F7A6C0"),
  circus: L("#F6D0D6", "#F9E3B0", "#F2A8A8", "#F5E1C2", "#F9ECD6", "#9ED3F0"),
  ...NATURE1_DAY,
  ...NATURE2_DAY,
  ...TOWN1_DAY,
  ...TOWN2_DAY,
  ...INDOOR_DAY,
} as Record<SharedPlace, Land>;

/** sky colours by time; the sea and space have their own */
const SKY: Record<TimeOfDay, [string, string]> = { day: ["#BFE3FF", "#EDF7FF"], sunset: ["#C3A6DE", "#FFD9B0"], night: ["#4E5688", "#8E8CBE"] };
const OWN_SKY: Partial<Record<SharedPlace, Record<TimeOfDay, [string, string]>>> = {
  space: { day: ["#5C5CA0", "#9C8CCB"], sunset: ["#6A4F96", "#D695B4"], night: ["#33366C", "#605898"] },
  undersea: { day: ["#8FD3EA", "#D2F1F6"], sunset: ["#E7B3A6", "#B9E2E0"], night: ["#2F557E", "#5A8BA8"] },
  ...NATURE1_SKY,
  ...NATURE2_SKY,
  ...TOWN1_SKY,
  ...TOWN2_SKY,
  ...INDOOR_SKY,
};
const LIGHT: Record<TimeOfDay, string> = { day: "#FFF6C8", sunset: "#FFD9A0", night: "#FFF0A8" };

const warm = (c: string) => mix(mix(c, "#F4A68E", 0.24), "#6E5A86", 0.06);
const cool = (c: string, t: number) => mix(c, "#4F5A8E", t);

export const lookOf = (place: SharedPlace, time: TimeOfDay): Look => {
  const d = DAY[place];
  const [skyTop, skyBot] = (OWN_SKY[place] ?? SKY)[time];
  const base = { skyTop, skyBot, light: LIGHT[time] };
  if (time === "day") return { ...d, ...base };
  // space is dark already: night and sunset only shift it a little
  const k = place === "space" ? 0.25 : 0.5;
  const f = time === "sunset" ? warm : (c: string) => cool(c, k);
  // the floor and the band under it stay lighter than the rest, for the words written there
  const floor = time === "sunset" ? warm : (c: string) => cool(c, k * 0.72);
  return { ...base, far: f(d.far), mid: f(d.mid), near: f(d.near), ground: floor(d.ground), band: floor(d.band), accent: time === "night" ? cool(d.accent, 0.3) : d.accent };
};
