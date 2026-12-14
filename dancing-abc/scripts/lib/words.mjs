// The list of the words that have a picture (public/words/index.json = { "<word>": "<file>" }), read back from the folder.
// The videos and the app's pages look a word up there instead of searching the folder.
import fs from "node:fs";
import path from "node:path";
import { WORD_DIR, WORD_EXTS, WORD_INDEX, wordOfFile } from "../../src/kit/wordKey.ts";
import { writeAtomic } from "./files.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const dir = path.join(root, "public", WORD_DIR);
const indexFile = path.join(root, "public", WORD_INDEX);

/**
 * Writes public/words/index.json from the pictures in public/words: keys sorted, so the same folder always gives the same
 * file; it is only written when it changes. A file whose name breaks the naming rule is skipped and named in `skipped`,
 * as is the second picture of a word that has both (the .svg wins).
 */
export function writeWordIndex() {
  const index = new Map();
  const skipped = [];
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  for (const name of names) {
    if (name === path.basename(indexFile) || name.startsWith(".")) continue;
    const word = wordOfFile(name);
    if (!word) {
      skipped.push({ file: name, why: WORD_EXTS.some((e) => name.endsWith(e)) ? "tên không theo luật (chữ thường a–z và -, dài 1–24)" : "không phải hình .svg hoặc .png" });
      continue;
    }
    // a word with both a .svg and a .png keeps the .svg
    const had = index.get(word);
    if (had) {
      const keep = had.endsWith(".svg") ? had : name;
      skipped.push({ file: keep === had ? name : had, why: `từ "${word}" đã có hình ${keep}` });
      index.set(word, keep);
      continue;
    }
    index.set(word, name);
  }
  const sorted = Object.fromEntries([...index].sort(([a], [b]) => (a < b ? -1 : 1)));
  const text = JSON.stringify(sorted, null, 2) + "\n";
  const before = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, "utf8") : null;
  if (before !== text) {
    fs.mkdirSync(dir, { recursive: true });
    writeAtomic(indexFile, text);
  }
  return { index: sorted, skipped, changed: before !== text };
}
