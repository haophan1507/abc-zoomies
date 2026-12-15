// Every problem shown to the user: what happened, and what to do next; the technical text only behind "chi tiết".
import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { Button } from "./components/button";

// "chi tiết": a log or error text, hidden until asked for.
export function Details({ text, className }: { text: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div data-slot="details" className={className}>
      <Button variant="link" size="inline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "ẩn chi tiết" : "chi tiết"}
      </Button>
      {open ? (
        <pre
          data-slot="details-text"
          className="mt-2.5 max-h-80 overflow-auto rounded-md bg-media px-3 py-3 font-mono text-xs leading-normal break-words whitespace-pre-wrap text-media-foreground"
        >
          {text}
        </pre>
      ) : null}
    </div>
  );
}

// action = a button or link for the next step, beside "chi tiết"; children = what is listed between what happened
// and what to do next (the places to fix), for a problem that is a list.
export function Problem({
  what,
  next,
  detail,
  action,
  children,
  className,
}: {
  what: string;
  next?: string;
  detail?: string;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="problem"
      role="alert"
      className={cn("flex gap-3 rounded-md border border-destructive/25 bg-destructive-soft px-4 py-4 text-left", className)}
    >
      {/* the "!" is text, as it always was, so the page's text stays the same */}
      <span className="grid size-7 flex-none place-items-center rounded-full bg-destructive font-semibold text-white" aria-hidden>
        !
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{what}</div>
        {children}
        {next ? <p className="mt-0.5">{next}</p> : null}
        {action || detail ? (
          <div className="mt-3 flex items-center gap-3">
            {action}
            {detail ? <Details text={detail} /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
