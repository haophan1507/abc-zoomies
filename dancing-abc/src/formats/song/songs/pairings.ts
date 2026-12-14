// Which song plays with which letter set, staged by which choreography. Plain data: the app and the scripts both read it.
// Each pairing is the composition `song-<song>-<set>`; a song needs its map `<song>.json` in this folder (see registry.ts).
export const PAIRING_ROWS: { song: string; set: string; choreo: string }[] = [
  { song: "a-to-z-abc-song", set: "bubble", choreo: "mix" },
  { song: "our-alphabet-song", set: "jelly", choreo: "mix" },
  { song: "sing-the-letters", set: "neon", choreo: "mix" },
  { song: "zoomies-sing-it", set: "zoomies", choreo: "zoom" },
];
