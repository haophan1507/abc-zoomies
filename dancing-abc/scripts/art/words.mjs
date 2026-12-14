// npm run words: rewrites public/words/index.json, the list of the words that have a picture, from public/words and
// public/words/local (this machine's pictures). Run it after adding, replacing or removing a picture by hand.
import { writeWordIndex } from "../lib/words.mjs";

const { index, skipped, changed } = writeWordIndex();
for (const s of skipped) console.warn(`bỏ qua ${s.file}: ${s.why}`);
console.log(`${Object.keys(index).length} từ có hình — public/words/index.json ${changed ? "đã ghi lại" : "không đổi"}`);
