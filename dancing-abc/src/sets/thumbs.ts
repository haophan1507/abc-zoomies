// The look of each letter set on a YouTube thumbnail: two colors of its own, so that the thumbnails of one song differ
// from set to set at a glance. A new set without a line here gets the color of its stage.
import type { SetDef } from "../kit/types";
import { SETS } from "./registry";

/** sky = background colors (upper left, lower right, and a third one); badge = the set's name as the thumbnail shows it */
export type ThumbLook = { sky: [string, string, string]; badge: string; /** css filter of the backdrop */ filter: string };

const SKY: Record<string, [string, string]> = {
  sprout: ["#2FA84F", "#B4E84A"], zoomies: ["#0A84F0", "#35DDF0"], ocean: ["#00708F", "#1FE0C4"], neon: ["#14083F", "#6A1FC0"], pixel: ["#3346E0", "#7DB2FF"],
  jelly: ["#E83E8C", "#FFB3D1"], balloon: ["#1F8FFF", "#A8E4FF"], crayon: ["#FF9F1C", "#FFE27A"], blocks: ["#B5651D", "#FFC876"], rainbow: ["#7A4DFF", "#FF8FD0"],
  bubble: ["#19B5C9", "#B8F5EE"], sticker: ["#FF7A59", "#FFD3A0"], cloud: ["#5AA9F0", "#E4F4FF"], comic: ["#FFB000", "#FFE94A"], chalk: ["#12422F", "#3E9468"],
  puffy: ["#9A5BEA", "#FFC2E6"], clay: ["#2A9D8F", "#A9E5C9"], felt: ["#6C7A1E", "#D6DC6A"], paper: ["#3C9D5B", "#BFEBC0"], robot: ["#34557F", "#9CC2E8"],
  monster: ["#3A1A8C", "#9A62F0"], circus: ["#C2185B", "#FF9A76"], pattern: ["#0E8F9E", "#FF9FC4"],
  mix: ["#00A37A", "#FFD84D"],
};
const THIRD = ["#FF5C9E", "#FFC800", "#FF7A45", "#19B5FE", "#3CCB6B"];

export const thumbLook = (set: SetDef): ThumbLook => {
  const [a, b] = SKY[set.id] ?? [set.palette.neutralStage, "#FFE27A"];
  return {
    sky: [a, b, THIRD[Math.max(0, SETS.findIndex((s) => s.id === set.id)) % THIRD.length]],
    // Zoomies' own title is "Zoom Zoom…", said twice beside the name of its song
    badge: set.id === "zoomies" ? "Zoomies ABC" : set.title,
    // neon glows on black: more color only dirties it
    filter: set.id === "neon" ? "none" : "saturate(1.45) contrast(1.06)",
  };
};
