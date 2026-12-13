// The places the Zoomies backdrop can draw, and their colours by time of day. Plain data (no React).
// Every colour here is paler than the palest character, so the characters stay the brightest thing on screen
// (test/scenery.test.ts holds that line). `light` is the one small glowing accent of a place.
import type { TimeOfDay } from "../../engine/song/types";

export const PLACES = ["park", "jungle", "road", "stars", "party"] as const;
export type PlaceName = (typeof PLACES)[number];
export const isPlace = (s: string): s is PlaceName => (PLACES as readonly string[]).includes(s);

export type SceneryColors = { skyTop: string; skyBot: string; far: string; mid: string; near: string; ground: string; band: string; light: string };

const C = (skyTop: string, skyBot: string, far: string, mid: string, near: string, ground: string, band: string, light: string): SceneryColors => ({ skyTop, skyBot, far, mid, near, ground, band, light });

const DAY: Record<PlaceName, SceneryColors> = {
  park: C("#CDEBFF", "#EEF8FF", "#CFEBC8", "#BCE3B0", "#FFFFFF", "#C6E8B4", "#B5DDA3", "#FFF6C8"),
  jungle: C("#CFF1E6", "#EEFAF4", "#BFE6D2", "#A5D9B9", "#8FCBA6", "#C2E6BC", "#AFD9A9", "#FFF6C8"),
  road: C("#FFE0C4", "#FFF2E4", "#F4CDBD", "#EDBFAE", "#C9A090", "#EAD5C9", "#DEC5B7", "#FFF1B8"),
  stars: C("#4A4E82", "#7F78AE", "#565A90", "#4C4F86", "#FFF3C4", "#62629A", "#56568C", "#FFF6C8"),
  party: C("#8A78B4", "#E3B6CC", "#9C88BE", "#B8A0CC", "#CDB6DA", "#B49CC4", "#A48DB6", "#FFE9A0"),
};
const NIGHT: Record<PlaceName, SceneryColors> = {
  park: C("#6F7BA6", "#A9A6C9", "#7E93AE", "#6F88A6", "#C9CEE0", "#7A93A8", "#6C8499", "#FFE9A0"),
  jungle: C("#5F8590", "#93B3AE", "#6B9398", "#5A8488", "#4E7678", "#668E8C", "#5A807E", "#F6F3A8"),
  road: C("#6D6A99", "#B598B4", "#76719E", "#68638F", "#504C78", "#7C779F", "#6E6991", "#FFE08A"),
  stars: DAY.stars, // the bridge is soft and dark whenever it is sung
  party: DAY.party, // the party is an evening party
};

export const sceneryColors = (place: PlaceName, time: TimeOfDay): SceneryColors => (time === "night" ? NIGHT : DAY)[place];
