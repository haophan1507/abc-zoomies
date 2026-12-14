// Checks of how Claude's answers are read (src/ui/rich-text-parse.ts): a few shapes, the same blocks whether the text
// is read at once or as it grows, and the time it takes on texts made to be slow (each must stay under 100 ms at
// 100,000 characters). Run: npm run rich-text:check
import { blocksOf, parseMore, spansOf } from "../src/ui/rich-text-parse.ts";

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};
const kinds = (text) => blocksOf(text).map((b) => b.kind).join(",");

// --- shapes ---
check("heading, its closing #s gone", JSON.stringify(blocksOf("## Bước 1 ##")) === JSON.stringify([{ kind: "heading", src: "Bước 1" }]));
check("C# keeps its #", blocksOf("# Học C#")[0].src === "Học C#");
check("# with no space is a paragraph", kinds("#abc") === "para");
check("heading + long spaces", blocksOf("# a" + " ".repeat(1500) + "x")[0].src === "a" + " ".repeat(1500) + "x");
check("a line over 2,000 chars is a paragraph", kinds("# a" + " ".repeat(3000) + "x") === "para");
check("paragraph, list, table, code, quote, rule", kinds("Mở đầu\n- một\n  - hai\n1. ba\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js\nx\n```\n> trích\n\n---") === "para,list,table,code,quote,rule");
check("unclosed ``` runs to the end", JSON.stringify(blocksOf("```\na\n\nb")) === JSON.stringify([{ kind: "code", lang: "", src: "a\n\nb" }]));
check("list levels", JSON.stringify(blocksOf("- a\n  - b\n- c")[0].items.map((i) => i.level)) === "[0,1,0]");
check("bold, code, app link, other link", JSON.stringify(spansOf("**đậm** `mã` [Hàng đợi](#/queue) [x](https://a.b)")) === JSON.stringify([
  { t: "strong", c: [{ t: "text", s: "đậm" }] },
  { t: "text", s: " " },
  { t: "code", s: "mã" },
  { t: "text", s: " " },
  { t: "link", href: "#/queue", c: [{ t: "text", s: "Hàng đợi" }] },
  { t: "text", s: " " },
  { t: "text", s: "x" },
  { t: "text", s: " (https://a.b)" },
]));
check("unclosed ** stays", JSON.stringify(spansOf("a **b")) === JSON.stringify([{ t: "text", s: "a **b" }]));
check("bare #/ link", spansOf("xem #/settings.")[1]?.href === "#/settings");

// --- read as it grows = read at once, at every length ---
const sample = [
  "Đây là **câu trả lời** có `mã`.\nDòng hai của đoạn.\n|a|b\n",
  "# Tiêu đề #\n- một\n- hai\n  - ba\n\n| a | b |\n|---|---|\n| 1 | 2 |\nsau bảng\n\n",
  "```ts\nconst a = 1;\n\nconst b = 2;\n```\n> trích\n> tiếp\n\n---\n1. một\n2) hai\r\nđoạn\r\rcuối [Cài đặt](#/settings) #/queue",
].join("");
let prev = null;
let same = true;
let at = -1;
for (let n = 0; n <= sample.length && same; n++) {
  prev = parseMore(prev, sample.slice(0, n));
  same = JSON.stringify(prev.blocks) === JSON.stringify(blocksOf(sample.slice(0, n)));
  if (!same) at = n;
}
check(`streamed one character at a time (${sample.length} lengths)`, same, same ? "" : `differs at ${at}: ${JSON.stringify(sample.slice(0, at).slice(-30))}`);
// in pieces of 1 to 9 characters, and text that is not an extension starts over
prev = null;
same = true;
for (let n = 0; n < sample.length; n += 1 + (n % 9)) {
  prev = parseMore(prev, sample.slice(0, n));
  if (JSON.stringify(prev.blocks) !== JSON.stringify(blocksOf(sample.slice(0, n)))) same = false;
}
check("streamed in uneven pieces", same);
check("a different text is read from the start", JSON.stringify(parseMore(parseMore(null, "a\n\nb\n\nc"), "x\n\ny").blocks) === JSON.stringify(blocksOf("x\n\ny")));

// --- time on texts made to be slow ---
const ms = (f) => {
  const s = performance.now();
  f();
  return performance.now() - s;
};
const N = 100_000;
const slow = {
  "heading, spaces, x": "# a" + " ".repeat(N) + "x",
  "heading, tabs then #s, x": "# a" + "\t#".repeat(N / 2) + "x",
  "item, spaces, a, U+2028": "- " + " ".repeat(N) + "a b",
  "item, a, spaces, U+2028": "1. a" + " ".repeat(N) + " ",
  "table row, U+2028 inside": "|" + "a".repeat(N) + " |x",
  "table rule, spaces, x": "|--" + " ".repeat(N) + "x",
  "rule, spaced dashes, x": "- ".repeat(N / 2) + "x",
  "quote, spaces": ">" + " ".repeat(N),
  "fence, spaces": "```" + " ".repeat(N) + "x",
  "many short lines of #": "#\n".repeat(N / 2),
  "stars": "*".repeat(N),
  "star, letter": "*a".repeat(N / 2),
  "bold opens": "**a ".repeat(N / 4),
  "backticks": "`".repeat(N),
  "backtick runs of every length": Array.from({ length: 440 }, (_, k) => "`".repeat(k + 1) + "x").join(""),
  "pipes": "|".repeat(N),
  "open brackets": "[".repeat(N),
  "[a](": "[a](".repeat(N / 4),
  "[a](x": "[a](x".repeat(N / 5),
  "[a] spaces": "[a](" + " ".repeat(N),
  "#/ after spaces": " #/".repeat(N / 3),
  "**a": "**a".repeat(N / 3),
  "escapes": "\\*".repeat(N / 2),
  "deep list": Array.from({ length: N / 20 }, (_, k) => " ".repeat(k % 40) + "- a").join("\n"),
};
// The same texts cut into lines and blocks short enough to be read in full (lines under 2,000 characters, paragraphs
// under 20,000), so the time is that of the reading itself, not of the limits.
const cut = (text) => {
  let out = "";
  for (let k = 0; k * 1990 < text.length; k++) out += (k ? (k % 9 ? "\n" : "\n\n") : "") + text.slice(k * 1990, (k + 1) * 1990);
  return out;
};
for (const [name, text] of Object.entries({ ...slow })) slow[`${name}, in short lines`] = cut(text);
const BOUND = 100;
for (const [name, text] of Object.entries(slow)) {
  // the page reads the blocks, then the spans of each block
  const t = ms(() => {
    for (const b of blocksOf(text)) {
      if (b.kind === "list") b.items.forEach((i) => spansOf(i.text));
      else if (b.kind === "table") b.rows.forEach((r) => r.forEach(spansOf));
      else if (b.kind !== "code") spansOf(b.src);
    }
  });
  check(`${name} (${text.length.toLocaleString("en")} chars): ${t.toFixed(1)} ms`, t < BOUND);
}

// --- an answer being written: the cost of one more delta at its start and at its end ---
const para = "Đây là một đoạn trả lời khá dài, có **chữ đậm** và `mã`.\n- một mục\n- mục nữa\n\n";
let answer = "";
while (answer.length < 20_000) answer += para;
// the last 50 deltas of 20 characters before `len`, each read in full or from what was read before it
const perDelta = (len, incremental) => {
  const runs = 50;
  let p = parseMore(null, answer.slice(0, len - runs * 20));
  const t = ms(() => {
    for (let k = runs - 1; k >= 0; k--) p = parseMore(incremental ? p : null, answer.slice(0, len - k * 20));
  });
  return t / runs;
};
perDelta(20_000, false);
perDelta(20_000, true);
const [a0, a1, b0, b1] = [perDelta(1000, false), perDelta(20_000, false), perDelta(1000, true), perDelta(20_000, true)];
console.log(`per delta, read in full: ${a0.toFixed(3)} ms at 1,000 chars, ${a1.toFixed(3)} ms at 20,000`);
console.log(`per delta, read as it grows: ${b0.toFixed(3)} ms at 1,000 chars, ${b1.toFixed(3)} ms at 20,000`);
check("a delta at 20,000 chars costs about what it costs at 1,000", b1 < Math.max(4 * b0, 0.05));

console.log(failed ? `${failed} failed` : "all ok");
process.exit(failed ? 1 : 0);
