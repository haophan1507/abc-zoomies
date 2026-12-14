// Claude's answers on the page: the plain text it writes, with the little markdown it uses (paragraphs, lists, **bold**,
// *italic*, `code`, code blocks, headings, tables) turned into React elements (read by rich-text-parse.ts). Nothing is
// ever put in as HTML: a tag in the text shows as text. Links are shown, not followed, except the app's own pages
// (#/…). The text may still be being written: an unclosed ``` runs to the end, an unclosed ** stays as it is. As the
// text grows only its unfinished end is read again, and each block is drawn again only when its own text changed, so
// a long answer that grows at its end costs about what its last block costs.
import { memo, useRef } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { parseMore, spansOf, type Block, type Item, type Parsed, type Span } from "./rich-text-parse";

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

// One block's spans as elements.
function inline(s: string): ReactNode[] {
  return spans(spansOf(s));
}

function spans(list: Span[]): ReactNode[] {
  return list.map((sp, k) => {
    switch (sp.t) {
      case "text":
        return sp.s;
      case "code":
        return (
          <code key={k} className="rounded-[5px] bg-muted px-1.5 py-px font-mono text-[0.88em]">
            {sp.s}
          </code>
        );
      case "strong":
        return <strong key={k}>{spans(sp.c)}</strong>;
      case "em":
        return <em key={k}>{spans(sp.c)}</em>;
      case "link":
        return hashLink(sp.href, spans(sp.c), k);
    }
  });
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
  // what was read last time: text added at its end is read from the first block it can still change
  const parsed = useRef<Parsed | null>(null);
  if (parsed.current?.text !== text) parsed.current = parseMore(parsed.current, text);
  const blocks = parsed.current.blocks;
  return (
    <div data-slot="rich-text" className={cn("flex min-w-0 flex-col gap-3 leading-[1.55] [overflow-wrap:anywhere]", className)}>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
});
