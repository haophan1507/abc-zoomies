// The list of the words that have a picture (public/words/index.json = { "<word>": "<file under public/words>" }, e.g. "1/apple.svg"),
// read back from the two folders: the project's pictures in public/words/1 and this machine's in public/words/local,
// which win (a "<word>.none" there takes the project's picture away). The videos and the app's pages look a word up
// there instead of searching the folders. Git ignores the list: it is made here, on this machine, before anything
// bundles the videos (the app's server, render, stills, Studio, the page's build) and by `npm run lint`.
import fs from "node:fs";
import path from "node:path";
import { WORD_DIR, WORD_EXTS, WORD_FIRST, WORD_HIDDEN, WORD_INDEX, WORD_LOCAL, WORD_SET_IDS, WORD_SETS, wordKey, wordOfFile } from "../../src/kit/wordKey.ts";
import { writeAtomic } from "./files.mjs";

// remotion.config.ts is bundled as CommonJS, where import.meta is empty: it runs from the project root
const root = import.meta.dirname ? path.resolve(import.meta.dirname, "../..") : process.cwd();
const dir = path.join(root, "public", WORD_DIR);
const localDir = path.join(dir, WORD_LOCAL);
const indexFile = path.join(root, "public", WORD_INDEX);
const setsFile = path.join(root, "public", WORD_SETS);

/**
 * The pictures of one folder: word -> file name (a word with both a .svg and a .png keeps the .svg), the words taken
 * away (`marks`: only the local folder has them) and the files whose name breaks the rule, named from public/words.
 */
function readFolder(folder, local) {
  const pics = new Map();
  const marks = new Set();
  const skipped = [];
  const at = (name) => (local ? `${WORD_LOCAL}/${name}` : name);
  const entries = fs.existsSync(folder) ? fs.readdirSync(folder, { withFileTypes: true }) : [];
  for (const e of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const name = e.name;
    if (name.startsWith(".") || !e.isFile() || (!local && (name === path.basename(indexFile) || name === path.basename(setsFile)))) continue;
    if (local && name.endsWith(WORD_HIDDEN)) {
      const word = name.slice(0, -WORD_HIDDEN.length);
      if (wordKey(word) === word) marks.add(word);
      else skipped.push({ file: at(name), why: "tên không theo luật (chữ thường a–z và -, dài 1–24)" });
      continue;
    }
    const word = wordOfFile(name);
    if (!word) {
      skipped.push({ file: at(name), why: WORD_EXTS.some((x) => name.endsWith(x)) ? "tên không theo luật (chữ thường a–z và -, dài 1–24)" : "không phải hình .svg hoặc .png" });
      continue;
    }
    const had = pics.get(word);
    if (had) {
      const keep = had.endsWith(".svg") ? had : name;
      skipped.push({ file: at(keep === had ? name : had), why: `từ "${word}" đã có hình ${at(keep)}` });
      pics.set(word, keep);
      continue;
    }
    pics.set(word, name);
  }
  return { pics, marks, skipped };
}

/**
 * Writes public/words/index.json from both folders: keys sorted, so the same pictures always give the same file; it is
 * only written when it changes. A picture of this machine is listed as "local/<file>". A file whose name breaks the
 * naming rule is skipped and named in `skipped`, as is the second picture of a word that has both in one folder.
 */
export function writeWordIndex() {
  const shipped = readFolder(path.join(dir, WORD_FIRST), false);
  const local = readFolder(localDir, true);
  const index = new Map([...shipped.pics].map(([word, name]) => [word, `${WORD_FIRST}/${name}`]));
  for (const word of local.marks) index.delete(word);
  for (const [word, name] of local.pics) index.set(word, `${WORD_LOCAL}/${name}`);
  const sorted = Object.fromEntries([...index].sort(([a], [b]) => (a < b ? -1 : 1)));
  const text = JSON.stringify(sorted, null, 2) + "\n";
  const before = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, "utf8") : null;
  if (before !== text) {
    fs.mkdirSync(dir, { recursive: true });
    writeAtomic(indexFile, text);
  }
  // the further sets of pictures (public/words/2, /3): { "<set>": { "<word>": "<set>/<file>" } }, written the same way
  const sets = {};
  const setSkipped = [];
  for (const id of WORD_SET_IDS) {
    const read = readFolder(path.join(dir, id), false);
    sets[id] = Object.fromEntries([...read.pics].sort(([a], [b]) => (a < b ? -1 : 1)).map(([word, name]) => [word, `${id}/${name}`]));
    setSkipped.push(...read.skipped.map((s) => ({ ...s, file: `${id}/${s.file}` })));
  }
  const setsText = JSON.stringify(sets, null, 2) + "\n";
  if ((fs.existsSync(setsFile) ? fs.readFileSync(setsFile, "utf8") : null) !== setsText) writeAtomic(setsFile, setsText);
  return { index: sorted, skipped: [...shipped.skipped.map((s) => ({ ...s, file: `${WORD_FIRST}/${s.file}` })), ...local.skipped, ...setSkipped], changed: before !== text };
}
