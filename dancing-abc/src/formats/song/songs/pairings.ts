// Which song plays with which letter set, staged by which choreography. Plain data: the app and the scripts both read it.
// Each pairing is the composition `song-<song>-<set>`; a song needs its map `<song>.json` in this folder (see registry.ts).
export const PAIRING_ROWS: { song: string; set: string; choreo: string }[] = [
  { song: "zoomies-sing-it", set: "zoomies", choreo: "zoom" },
];
