// Claude's answers on the page: the plain text it writes, with the little markdown it uses (paragraphs, lists, **bold**,
// *italic*, `code`, code blocks, headings, tables) turned into React elements. Nothing is ever put in as HTML: a tag in
// the text shows as text. Links are shown, not followed, except the app's own pages (#/…). The text may still be being
// written: an unclosed ``` runs to the end, an unclosed ** stays as it is. Each block is drawn again only when its own
// text changed, so a long answer that grows at its end costs only its last block.
import { memo, useMemo } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";

type Item = { level: number; ordered: boolean; num: number; text: string };
type Block =
  | { kind: "para" | "heading" | "quote" | "rule"; src: string }
  | { kind: "code"; src: string; lang: string }
  | { kind: "list"; src: string; items: Item[] }
  | { kind: "table"; src: string; rows: string[][] };

const FENCE = /^\s{0,3}(`{3,}|~{3,})\s*([\w+-]*)/;
const ITEM = /^(\s*)([-*+]|\d{1,4}[.)])\s+(.*)$/;
const HEADING = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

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

// The text as blocks, each with its own source (what decides whether it is drawn again).
function blocksOf(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const mark = fence[1];
      const body: string[] = [];
      i++;
      // without its closing line (still being written) the block runs to the end
      while (i < lines.length && !(lines[i].trim().startsWith(mark[0].repeat(mark.length)) && !lines[i].trim().slice(mark.length).trim())) {
        body.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ kind: "code", lang: fence[2], src: body.join("\n") });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ kind: "heading", src: heading[1] });
      i++;
      continue;
    }
    if (RULE.test(line)) {
      blocks.push({ kind: "rule", src: "" });
      i++;
      continue;
    }
    if (TABLE_ROW.test(line)) {
      const src: string[] = [];
      while (i < lines.length && TABLE_ROW.test(lines[i])) src.push(lines[i++]);
      blocks.push({ kind: "table", src: src.join("\n"), rows: src.filter((l) => !TABLE_RULE.test(l)).map(cells) });
      continue;
    }
    if (ITEM.test(line)) {
      const src: string[] = [];
      const items: Item[] = [];
      // indents seen so far, for the level of each item
      const indents: number[] = [];
      while (i < lines.length && lines[i].trim()) {
        const m = ITEM.exec(lines[i]);
        if (m) {
          const indent = m[1].replace(/\t/g, "    ").length;
          while (indents.length && indents[indents.length - 1] > indent) indents.pop();
          if (!indents.length || indents[indents.length - 1] < indent) indents.push(indent);
          const ordered = /\d/.test(m[2][0]);
          items.push({ level: indents.length - 1, ordered, num: ordered ? parseInt(m[2], 10) : 0, text: m[3] });
        } else if (FENCE.test(lines[i]) || HEADING.test(lines[i])) break;
        else items[items.length - 1].text += "\n" + lines[i].trim();
        src.push(lines[i++]);
      }
      blocks.push({ kind: "list", src: src.join("\n"), items });
      continue;
    }
    const quote = /^\s{0,3}>/.test(line);
    const src: string[] = [];
    while (i < lines.length && lines[i].trim() && /^\s{0,3}>/.test(lines[i]) === quote) {
      if (src.length && (FENCE.test(lines[i]) || HEADING.test(lines[i]) || TABLE_ROW.test(lines[i]) || ITEM.test(lines[i]))) break;
      src.push(quote ? lines[i].replace(/^\s{0,3}>\s?/, "") : lines[i]);
      i++;
    }
    blocks.push({ kind: quote ? "quote" : "para", src: src.join("\n") });
  }
  return blocks;
}

// Only a link to one of the app's own pages is followed.
const APP_HASH = /^#\/[^\s"'<>`]*$/;
const BARE_HASH = /^#\/[\w\-./%?=:&~]*[\w\-/%=~]/;
const LINK = /^\[([^\]\n]+)\]\(([^()\s]*)\)/;
const ESCAPABLE = "\\`*_[]()#+-.!|>~";

function hashLink(href: string, label: ReactNode, key: number): ReactNode {
  return (
    <a
      key={key}
      href={href}
      className="rounded-sm font-semibold text-primary-strong underline underline-offset-3 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/35"
    >
      {label}
    </a>
  );
}

// **bold**, *italic*, `code`, [text](link) and #/… within one block's text.
function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push(text);
    text = "";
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
      const end = s.indexOf(tick, i + n);
      if (end > i + n) {
        flush();
        out.push(
          <code key={out.length} className="rounded-[5px] bg-muted px-1.5 py-px font-mono text-[0.88em]">
            {s.slice(i + n, end).trim() || s.slice(i + n, end)}
          </code>,
        );
        i = end + n;
        continue;
      }
      text += tick;
      i += n;
      continue;
    }
    if (c === "*" && s[i + 1] === "*" && s[i + 2] && s[i + 2] !== " ") {
      const end = s.indexOf("**", i + 2);
      if (end > i + 2 && s[end - 1] !== " ") {
        flush();
        out.push(<strong key={out.length}>{inline(s.slice(i + 2, end))}</strong>);
        i = end + 2;
        continue;
      }
    }
    if (c === "*" && s[i + 1] !== "*" && s[i + 1] && s[i + 1] !== " " && s[i - 1] !== "*") {
      let end = s.indexOf("*", i + 1);
      while (end !== -1 && s[end + 1] === "*") end = s.indexOf("*", end + 2);
      if (end > i + 1 && s[end - 1] !== " " && s[end - 1] !== "\\") {
        flush();
        out.push(<em key={out.length}>{inline(s.slice(i + 1, end))}</em>);
        i = end + 1;
        continue;
      }
    }
    if (c === "[") {
      const m = LINK.exec(s.slice(i, i + 2000));
      if (m) {
        flush();
        const [, label, href] = m;
        if (APP_HASH.test(href)) out.push(hashLink(href, inline(label), out.length));
        else {
          // another link is shown, not followed: its text, and where it points when that says more
          out.push(...inline(label));
          if (href && href !== label) out.push(` (${href})`);
        }
        i += m[0].length;
        continue;
      }
    }
    if (c === "#" && s[i + 1] === "/" && (i === 0 || /[\s(]/.test(s[i - 1]))) {
      const m = BARE_HASH.exec(s.slice(i, i + 500));
      if (m) {
        flush();
        out.push(hashLink(m[0], m[0], out.length));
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

const LIST_INDENT = 22;

function List({ items }: { items: Item[] }) {
  // runs of items of one level and kind, each its own list (a deeper run indented under the one before)
  const runs: Item[][] = [];
  for (const it of items) {
    const last = runs[runs.length - 1];
    if (last && last[0].level === it.level && last[0].ordered === it.ordered) last.push(it);
    else runs.push([it]);
  }
  return (
    <>
      {runs.map((run, k) => {
        const Tag = run[0].ordered ? "ol" : "ul";
        return (
          <Tag
            key={k}
            start={run[0].ordered ? run[0].num : undefined}
            className={cn("m-0 flex flex-col gap-1 pl-6", run[0].ordered ? "list-decimal" : "list-disc")}
            style={{ marginLeft: run[0].level * LIST_INDENT }}
          >
            {run.map((it, j) => (
              <li key={j} className="whitespace-pre-line">
                {inline(it.text)}
              </li>
            ))}
          </Tag>
        );
      })}
    </>
  );
}

const BlockView = memo(
  function BlockView({ block }: { block: Block }) {
    switch (block.kind) {
      case "para":
        return <p className="m-0 whitespace-pre-line">{inline(block.src)}</p>;
      case "heading":
        return <p className="m-0 font-bold">{inline(block.src)}</p>;
      case "quote":
        return <p className="m-0 border-l-4 border-border pl-3.5 whitespace-pre-line text-muted-foreground">{inline(block.src)}</p>;
      case "rule":
        return <hr className="my-1 border-border" />;
      case "code":
        return (
          <pre
            className="m-0 max-h-[480px] overflow-auto rounded-[8px] bg-muted px-3.5 py-2.5 font-mono text-[14px]/[1.5] whitespace-pre [overflow-wrap:normal]"
            tabIndex={0}
            aria-label={block.lang ? `Mã (${block.lang})` : "Mã"}
          >
            <code>{block.src}</code>
          </pre>
        );
      case "list":
        return <List items={block.items} />;
      case "table":
        return (
          <div className="max-h-[480px] overflow-auto rounded-[8px] border border-border" tabIndex={0} role="region" aria-label="Bảng">
            <table className="w-max min-w-full border-collapse text-[15px]">
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r} className={cn("border-b border-border last:border-b-0", r === 0 && "bg-muted font-semibold")}>
                    {row.map((cell, c) => (
                      <td key={c} className="max-w-[320px] px-3 py-1.5 align-top">
                        {inline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  },
  (a, b) => a.block.kind === b.block.kind && a.block.src === b.block.src,
);

// Claude's text, drawn safely; className for the box around the blocks.
export const RichText = memo(function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = useMemo(() => blocksOf(text), [text]);
  return (
    <div data-slot="rich-text" className={cn("flex min-w-0 flex-col gap-3 leading-[1.55] [overflow-wrap:anywhere]", className)}>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
});
