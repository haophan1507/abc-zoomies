// Which song plays with which letter set, staged by which choreography. Plain data: the app and the scripts both read it.
// Each pairing is the composition `song-<song>-<set>`; a song needs its map `<song>.json` in this folder (see registry.ts).
export const PAIRING_ROWS: { song: string; set: string; choreo: string }[] = [
  { song: "zoomies-theme", set: "sticker", choreo: "mix" },
  { song: "zoomies-song", set: "zoomies", choreo: "mix" },
  // the looped long version of Zoomies Sing It, made by `npm run loop -- zoomies-sing-it`
  { song: "zoomies-sing-it-x2", set: "zoomies", choreo: "zoom" },
];
