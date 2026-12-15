// Shared by the scripts: option parsing, the letter sets that exist, finding a script file.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const root = path.resolve(import.meta.dirname, "../..");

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

/**
 * the mixed set (src/sets/mixed.ts): each letter from one of several sets, as a video's options say (`--mix-sets`,
 * `--mix-seed`). Not a folder: never in setIds() nor "all"; accepted wherever a set is named.
 */
export const MIX_ID = "mix";

/** "neon", "neon,chalk" or "all" -> set ids, each once, in the order asked; an unknown one is an error ("mix" is known, never in "all") */
export const expandSets = (arg, ids) => {
  if (arg.trim() === "all") return [...ids];
  const want = [...new Set(arg.split(",").map((s) => s.trim()).filter(Boolean))];
  const bad = want.filter((s) => !ids.includes(s) && s !== MIX_ID);
  if (!want.length || bad.length) throw new Error(`không có bộ chữ "${bad.join('", "')}". Các bộ đang có: ${ids.join(", ")}`);
  return want;
};

/** a set's title and character kind, read from the text of its set.ts (which imports TSX, so Node cannot load it) */
const setLabel = (id) => {
  const file = path.join(root, "src/sets", id, "set.ts");
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const title = /\btitle:\s*"([^"]*)"/.exec(text)?.[1] ?? id;
  const at = text.search(/\bcharacter:/);
  const kind = at >= 0 ? /\bkind:\s*"([^"]*)"/.exec(text.slice(at))?.[1] : undefined;
  return { title, kind: ["sprite", "glyph", "solid"].includes(kind) ? kind : "glyph" };
};

/**
 * every letter set, for the scripts (which cannot import the app's TSX):
 * words = the words its pictures were drawn for (null = code-drawn, shows any word); places = the places its backdrop can draw;
 * title = its name; kind = how its characters are drawn (sprite, glyph, solid); missing = letters it has no picture of
 */
export const setInfos = async () => {
  const out = [];
  for (const id of setIds()) {
    const wordsFile = path.join(root, "src/sets", id, "words.ts");
    const placesFile = path.join(root, "src/sets", id, "places.ts");
    const words = fs.existsSync(wordsFile) ? (await import(pathToFileURL(wordsFile).href)).WORDS : null;
    const places = fs.existsSync(placesFile) ? [...(await import(pathToFileURL(placesFile).href)).PLACES] : [];
    const label = setLabel(id);
    out.push({ id, words, places, ...label, missing: missingOf(id, label.kind) });
  }
  return out;
};

/** the letters (A–Z) a picture set has no picture of (its public/sets/<id>/meta.json); a code-drawn set draws every letter */
const missingOf = (id, kind) => {
  const file = path.join(root, "public/sets", id, "meta.json");
  if (kind !== "sprite" || !fs.existsSync(file)) return [];
  try {
    const meta = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)).filter((c) => !meta[c]);
  } catch {
    return [];
  }
};

/** the mixed set as the scripts see it: it draws any word, no place, and is drawn by the sets it mixes */
export const mixInfo = { id: MIX_ID, words: null, places: [], title: "Trộn bộ", kind: "glyph", missing: [] };

/** a set by id, the mixed set included (undefined = no such set) */
/** (the mixed set carries the words of every set, so a format can tell which word each of its letters was drawn for) */
export const setInfoOf = (infos, id) => (id === MIX_ID ? { ...mixInfo, wordsOf: Object.fromEntries(infos.map((s) => [s.id, s.words])) } : infos.find((s) => s.id === id));

/** the sets that can take part in the mixed set: every set with all 26 letters */
export const completeIds = (infos) => infos.filter((s) => !s.missing?.length).map((s) => s.id);

/**
 * the options of a video of `set`, with what the mixed set needs when it is that one: the sets it mixes (`--mix-sets`,
 * default every complete set; one unknown or incomplete is left out) and its seed (`--mix-seed`, default 0)
 */
export const withMix = (flags, set, infos) => {
  if (set !== MIX_ID) return flags;
  const ok = completeIds(infos);
  const typed = flags.opt("--mix-sets");
  const sets = typed === undefined ? ok : typed.split(",").filter((id) => ok.includes(id));
  return { ...flags, opt: (name) => (name === "--mix-sets" ? sets.join(",") : name === "--mix-seed" ? (flags.opt(name) ?? "0") : flags.opt(name)) };
};

/** the options typed on the command line, as a format's cli.ts reads them */
export const flagsOf = (argv, valued) => parseArgs(argv, valued);

/** file name -> script id: lower case latin letters, digits and dashes */
const idOf = (file) => path.basename(file, path.extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * The script a render is asked for: a name in the format's own folder, or the path of a JSON file anywhere.
 * Returns { scriptId, script } with the JSON as it is on disk (the format's schema judges it later).
 */
export const resolveScript = (cli, name) => {
  const inFolder = path.join(root, cli.scriptsDir, `${name}.json`);
  const file = fs.existsSync(inFolder) ? inFolder : /\.json$/i.test(name) && fs.existsSync(name) ? path.resolve(name) : null;
  if (!file) {
    const have = fs.existsSync(path.join(root, cli.scriptsDir))
      ? fs.readdirSync(path.join(root, cli.scriptsDir)).filter((f) => f.endsWith(".json") && !f.endsWith(".new.json")).map((f) => f.slice(0, -5))
      : [];
    throw new Error(`không thấy kịch bản "${name}": không có ${path.join(cli.scriptsDir, `${name}.json`)}, và đó cũng không phải đường dẫn một file .json. Đang có: ${have.join(", ") || "(chưa có gì)"}`);
  }
  let script;
  try {
    script = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`${path.relative(root, file)}: không đọc được JSON (${e.message})`);
  }
  return { scriptId: file === inFolder ? name : idOf(file), script };
};
