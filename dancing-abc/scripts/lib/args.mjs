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

/** "neon", "neon,chalk" or "all" -> set ids, each once, in the order asked; an unknown one is an error */
export const expandSets = (arg, ids) => {
  if (arg.trim() === "all") return [...ids];
  const want = [...new Set(arg.split(",").map((s) => s.trim()).filter(Boolean))];
  const bad = want.filter((s) => !ids.includes(s));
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
 * title = its name; kind = how its characters are drawn (sprite, glyph, solid)
 */
export const setInfos = async () => {
  const out = [];
  for (const id of setIds()) {
    const wordsFile = path.join(root, "src/sets", id, "words.ts");
    const placesFile = path.join(root, "src/sets", id, "places.ts");
    const words = fs.existsSync(wordsFile) ? (await import(pathToFileURL(wordsFile).href)).WORDS : null;
    const places = fs.existsSync(placesFile) ? [...(await import(pathToFileURL(placesFile).href)).PLACES] : [];
    out.push({ id, words, places, ...setLabel(id) });
  }
  return out;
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
