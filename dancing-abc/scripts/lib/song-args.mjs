// Shared by the song scripts: ids, option parsing, what exists.
import fs from "node:fs";
import path from "node:path";

export const root = path.resolve(import.meta.dirname, "../..");

/** song id from --id or the file name: lower case latin letters, digits and dashes */
export const songIdOf = (file, id) => (id ?? path.basename(file, path.extname(file))).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** letter sets = folders of src/sets */
export const setIds = () =>
  fs
    .readdirSync(path.join(root, "src/sets"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

/** { opt(name), flag(name), rest } for `--name value` options listed in `valued` */
export const parseArgs = (argv, valued) => {
  const opt = (name) => {
    const k = argv.indexOf(name);
    return k >= 0 ? argv[k + 1] : undefined;
  };
  for (const v of valued) if (argv.includes(v) && (!opt(v) || opt(v).startsWith("--"))) throw new Error(`${v} cần một giá trị`);
  return { opt, flag: (name) => argv.includes(name), rest: argv.filter((a, k) => !a.startsWith("--") && !valued.includes(argv[k - 1])) };
};

/** "neon", "neon,chalk" or "all" -> set ids, each once, in the order asked; an unknown one is an error */
export const expandSets = (arg, ids) => {
  if (arg.trim() === "all") return [...ids];
  const want = [...new Set(arg.split(",").map((s) => s.trim()).filter(Boolean))];
  const bad = want.filter((s) => !ids.includes(s));
  if (!want.length || bad.length) throw new Error(`không có bộ chữ "${bad.join('", "')}". Các bộ đang có: ${ids.join(", ")}`);
  return want;
};

/**
 * every letter set, for the scripts (which cannot import the app's TSX):
 * words = the words its pictures were drawn for (null = code-drawn, shows any word);
 * shown = the 26 words it shows when a song names none; places = the places its backdrop can draw
 */
export const setInfos = async () => {
  const { basicWords } = await import(path.join(root, "src/sets/basicWords.ts"));
  const out = [];
  for (const id of setIds()) {
    const wordsFile = path.join(root, "src/sets", id, "words.ts");
    const placesFile = path.join(root, "src/sets", id, "places.ts");
    const words = fs.existsSync(wordsFile) ? (await import(wordsFile)).WORDS : null;
    const places = fs.existsSync(placesFile) ? [...(await import(placesFile)).PLACES] : [];
    out.push({ id, words, shown: words ?? basicWords.map((w) => w.word), places });
  }
  return out;
};

/** the pairings of src/songs/registry.ts, read from its source (the scripts cannot import the app's TypeScript) */
export const pairingRows = () => {
  const src = fs.readFileSync(path.join(root, "src/songs/registry.ts"), "utf8");
  return [...src.matchAll(/\{\s*song:\s*"([^"]+)"[^}]*?\bset:\s*"([^"]+)"[^}]*?\bchoreo:\s*"([^"]+)"/g)].map(([, song, set, choreo]) => ({ song, set, choreo }));
};

/** the choreography a song is staged by with a set: the one of their pairing, else "mix" */
export const choreoFor = (song, set) => pairingRows().find((p) => p.song === song && p.set === set)?.choreo ?? "mix";
