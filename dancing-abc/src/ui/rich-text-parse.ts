// The text of Claude's answers read as the little markdown it uses (rich-text.tsx draws it): blocks (paragraphs,
// lists, headings, quotes, rules, code, tables) and, within a block, spans (**bold**, *italic*, `code`, links).
// Plain data, no React: scripts/check-rich-text.mjs times it.
//
// The text comes from Claude, which may be led to write anything, and it is read again as it grows: every step here
// is linear in the text, with no pattern that can backtrack over a long run (a heading, an item, a table row are
// found by hand), and the text read again on each delta is only its unfinished end (parseMore).

export type Item = { level: number; ordered: boolean; num: number; text: string };
export type Block =
  | { kind: "para" | "heading" | "quote" | "rule"; src: string }
  | { kind: "code"; src: string; lang: string }
  | { kind: "list"; src: string; items: Item[] }
  | { kind: "table"; src: string; rows: string[][] };
export type Span =
  | { t: "text" | "code"; s: string }
  | { t: "strong" | "em"; c: Span[] }
  // href: an app page (#/…), followed; shown: another link, its text then where it points
  | { t: "link"; href: string; c: Span[] };

// A line longer than this starts no list, heading, table or code block: it is a paragraph line.
const LINE_CHARS = 2000;
// A block longer than this is shown as it is written, with no bold, code or links within.
const INLINE_CHARS = 20_000;
// The most of a link's text or address
const LINK_CHARS = 2000;

const isSpace = (c: string | undefined) => c === " " || c === "\t";
// leading spaces and tabs
function indentOf(line: string): number {
  let i = 0;
  while (isSpace(line[i])) i++;
  return i;
}

// ``` or ~~~ (3 or more) after at most 3 spaces: the mark and the language after it
const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([\w+-]*)/;
function fenceOf(line: string): { mark: string; lang: string } | null {
  if (line.length > LINE_CHARS) return null;
  const m = FENCE.exec(line);
  return m ? { mark: m[1], lang: m[2] } : null;
}

// "# Title ##" -> "Title": 1 to 6 #, then a space, at most 3 spaces before; the #s and spaces at its end go
function headingOf(line: string): string | null {
  if (line.length > LINE_CHARS) return null;
  let i = indentOf(line);
  if (i > 3) return null;
  let n = 0;
  while (line[i] === "#") {
    i++;
    n++;
  }
  if (n < 1 || n > 6 || !isSpace(line[i])) return null;
  let end = line.length;
  while (end > i && (isSpace(line[end - 1]) || line[end - 1] === "#")) end--;
  // a # kept when it is part of the last word ("C#")
  while (end < line.length && line[end] === "#" && end > i && !isSpace(line[end - 1])) end++;
  return line.slice(i, end).trim();
}

// "- a", "* a", "+ a", "1. a", "2) a": its indent, its mark and its text
const ITEM = /^([ \t]*)([-*+]|\d{1,4}[.)])[ \t]+/;
function itemOf(line: string): { indent: number; mark: string; text: string } | null {
  if (line.length > LINE_CHARS) return null;
  const m = ITEM.exec(line);
  return m ? { indent: m[1].replace(/\t/g, "    ").length, mark: m[2], text: line.slice(m[0].length) } : null;
}

// "---", "* * *", "___"
function isRule(line: string): boolean {
  const s = line.trim();
  if (s.length < 3 || s.length > LINE_CHARS || indentOf(line) > 3) return false;
  let marks = 0;
  for (const c of s) {
    if (c === s[0]) marks++;
    else if (!isSpace(c)) return false;
  }
  return (s[0] === "-" || s[0] === "*" || s[0] === "_") && marks >= 3;
}

const isTableRow = (line: string) => {
  const s = line.trim();
  return s.length >= 2 && s.length <= LINE_CHARS && s[0] === "|" && s[s.length - 1] === "|";
};
// "| --- | :-: |"
const isTableRule = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .every((cell) => /^:?-{2,}:?$/.test(cell.trim()));

const isQuote = (line: string) => indentOf(line) <= 3 && line[indentOf(line)] === ">";
// "> a" -> "a"
function unquote(line: string): string {
  const i = indentOf(line) + 1;
  return line.slice(line[i] === " " ? i + 1 : i);
}

// "| a | b |" -> ["a", "b"]; "\|" stays in its cell
function cells(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  const s = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (s[i] === "|") {
      out.push(cur.trim());
      cur = "";
    } else cur += s[i];
  }
  out.push(cur.trim());
  return out;
}

// The lines of text from `from` on (\n, \r\n or \r end a line), each with where it starts in text.
function linesOf(text: string, from: number): { lines: string[]; starts: number[] } {
  const lines: string[] = [];
  const starts: number[] = [];
  let at = from;
  for (let i = from; i <= text.length; i++) {
    const c = text[i];
    if (i < text.length && c !== "\n" && c !== "\r") continue;
    lines.push(text.slice(at, i));
    starts.push(at);
    if (c === "\r" && text[i + 1] === "\n") i++;
    at = i + 1;
  }
  return { lines, starts };
}

// A block as found: `next` = where the line after its last one starts; `done` = that line is whole (another line
// follows it), so text added at the end can no longer change this block or any before it.
type Found = { block: Block; next: number; done: boolean };

// The blocks of text from `from` on (the start of a line).
function blocksFrom(text: string, from: number): Found[] {
  const { lines, starts } = linesOf(text, from);
  const found: Found[] = [];
  const add = (block: Block, last: number) =>
    found.push({ block, next: last + 1 < lines.length ? starts[last + 1] : text.length, done: last + 2 < lines.length });
  // whether line j stops a paragraph, a quote or a list item's text
  const breaks = (j: number) => fenceOf(lines[j]) !== null || headingOf(lines[j]) !== null;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = fenceOf(line);
    if (fence) {
      const close = fence.mark[0].repeat(fence.mark.length);
      const body: string[] = [];
      i++;
      // without its closing line (still being written) the block runs to the end
      while (i < lines.length && !(lines[i].trim().startsWith(close) && !lines[i].trim().slice(fence.mark.length).trim())) {
        body.push(lines[i]);
        i++;
      }
      add({ kind: "code", lang: fence.lang, src: body.join("\n") }, Math.min(i, lines.length - 1));
      i++;
      continue;
    }
    const heading = headingOf(line);
    if (heading !== null) {
      add({ kind: "heading", src: heading }, i);
      i++;
      continue;
    }
    if (isRule(line)) {
      add({ kind: "rule", src: "" }, i);
      i++;
      continue;
    }
    if (isTableRow(line)) {
      const src: string[] = [];
      while (i < lines.length && isTableRow(lines[i])) src.push(lines[i++]);
      add({ kind: "table", src: src.join("\n"), rows: src.filter((l) => !isTableRule(l)).map(cells) }, i - 1);
      continue;
    }
    if (itemOf(line)) {
      const src: string[] = [];
      const items: Item[] = [];
      // indents seen so far, for the level of each item
      const indents: number[] = [];
      while (i < lines.length && lines[i].trim()) {
        const m = itemOf(lines[i]);
        if (m) {
          while (indents.length && indents[indents.length - 1] > m.indent) indents.pop();
          if (!indents.length || indents[indents.length - 1] < m.indent) indents.push(m.indent);
          const ordered = m.mark[0] >= "0" && m.mark[0] <= "9";
          items.push({ level: indents.length - 1, ordered, num: ordered ? parseInt(m.mark, 10) : 0, text: m.text });
        } else if (breaks(i)) break;
        else items[items.length - 1].text += "\n" + lines[i].trim();
        src.push(lines[i++]);
      }
      add({ kind: "list", src: src.join("\n"), items }, i - 1);
      continue;
    }
    const quote = isQuote(line);
    const src: string[] = [];
    while (i < lines.length && lines[i].trim() && isQuote(lines[i]) === quote) {
      if (src.length && (breaks(i) || isTableRow(lines[i]) || itemOf(lines[i]))) break;
      src.push(quote ? unquote(lines[i]) : lines[i]);
      i++;
    }
    add({ kind: quote ? "quote" : "para", src: src.join("\n") }, i - 1);
  }
  return found;
}

// The text as blocks, and what reading it again after more text needs.
export type Parsed = { text: string; found: Found[]; blocks: Block[] };

// The blocks of `text`. When it is `prev`'s text with more at its end (an answer being written), the blocks that more
// text can no longer change are kept as they were (the same objects) and only the rest is read.
export function parseMore(prev: Parsed | null, text: string): Parsed {
  let keep = 0;
  if (prev && text.length >= prev.text.length && text.startsWith(prev.text)) {
    while (keep < prev.found.length && prev.found[keep].done) keep++;
  }
  const kept = prev ? prev.found.slice(0, keep) : [];
  const found = kept.concat(blocksFrom(text, keep ? kept[keep - 1].next : 0));
  return { text, found, blocks: found.map((f) => f.block) };
}

export const blocksOf = (text: string): Block[] => parseMore(null, text).blocks;

// Only a link to one of the app's own pages is followed.
const APP_HASH = /^#\/[^\s"'<>`]*$/;
// a bare #/… in the text: where it ends
const BARE_HASH = /#\/[\w\-./%?=:&~]*[\w\-/%=~]/y;
const ESCAPABLE = "\\`*_[]()#+-.!|>~";

// **bold**, *italic*, `code`, [text](link) and #/… within one block's text.
export function spansOf(s: string): Span[] {
  if (s.length > INLINE_CHARS) return [{ t: "text", s }];
  const out: Span[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ t: "text", s: text });
    text = "";
  };
  // Where a search found nothing, nothing after is found either: each mark is looked for to the end at most once.
  const none = new Set<string>();
  const find = (mark: string, from: number) => {
    if (none.has(mark)) return -1;
    const at = s.indexOf(mark, from);
    if (at < 0) none.add(mark);
    return at;
  };
  // The next "]", "\n", ")" and "(" or space at or after a place: each moves only forward, so the many "[" of a text
  // share one scan of it.
  const next = { "]": -2, "\n": -2, ")": -2, bad: -2 };
  const BAD = /[(\s]/g;
  const nextOf = (k: keyof typeof next, from: number) => {
    if (next[k] !== -1 && next[k] < from) {
      if (k === "bad") {
        BAD.lastIndex = from;
        next.bad = BAD.exec(s)?.index ?? -1;
      } else next[k] = s.indexOf(k, from);
    }
    return next[k];
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "\\" && i + 1 < s.length && ESCAPABLE.includes(s[i + 1])) {
      text += s[i + 1];
      i += 2;
      continue;
    }
    if (c === "`") {
      let n = 1;
      while (s[i + n] === "`") n++;
      const tick = "`".repeat(n);
      const end = find(tick, i + n);
      if (end > i + n) {
        flush();
        out.push({ t: "code", s: s.slice(i + n, end).trim() || s.slice(i + n, end) });
        i = end + n;
        continue;
      }
      text += tick;
      i += n;
      continue;
    }
    if (c === "*" && s[i + 1] === "*" && s[i + 2] && s[i + 2] !== " ") {
      const end = find("**", i + 2);
      if (end > i + 2 && s[end - 1] !== " ") {
        flush();
        out.push({ t: "strong", c: spansOf(s.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (c === "*" && s[i + 1] !== "*" && s[i + 1] && s[i + 1] !== " " && s[i - 1] !== "*") {
      let end = s.indexOf("*", i + 1);
      while (end !== -1 && s[end + 1] === "*") end = s.indexOf("*", end + 2);
      if (end > i + 1 && s[end - 1] !== " " && s[end - 1] !== "\\") {
        flush();
        out.push({ t: "em", c: spansOf(s.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (c === "[") {
      // [text](link): text without "]" nor a line break, link without "(", ")" or spaces
      const close = nextOf("]", i + 1);
      const nl = nextOf("\n", i + 1);
      if (close > i + 1 && close - i <= LINK_CHARS && (nl < 0 || nl > close) && s[close + 1] === "(") {
        const end = nextOf(")", close + 2);
        const bad = nextOf("bad", close + 2);
        if (end >= 0 && end - close <= LINK_CHARS && (bad < 0 || bad > end)) {
          flush();
          const label = spansOf(s.slice(i + 1, close));
          const href = s.slice(close + 2, end);
          if (APP_HASH.test(href)) out.push({ t: "link", href, c: label });
          else {
            // another link is shown, not followed: its text, and where it points when that says more
            out.push(...label);
            if (href && href !== s.slice(i + 1, close)) out.push({ t: "text", s: ` (${href})` });
          }
          i = end + 1;
          continue;
        }
      }
    }
    if (c === "#" && s[i + 1] === "/" && (i === 0 || /[\s(]/.test(s[i - 1]))) {
      BARE_HASH.lastIndex = i;
      const m = BARE_HASH.exec(s);
      if (m) {
        flush();
        out.push({ t: "link", href: m[0], c: [{ t: "text", s: m[0] }] });
        i += m[0].length;
        continue;
      }
    }
    text += c;
    i++;
  }
  flush();
  return out;
}
