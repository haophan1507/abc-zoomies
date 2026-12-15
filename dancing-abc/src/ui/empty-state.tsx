// A place with nothing in it yet: a mark, one line saying so, a hint and the step that fills it.
import type { ReactNode } from "react";
import { cn } from "cn";

export function EmptyState({
  mark,
  title,
  children,
  action,
  big = false,
  className,
}: {
  // a short sign (an emoji, a letter or an icon), shown large and hidden from screen readers
  mark?: ReactNode;
  title: string;
  // the hint under the title
  children?: ReactNode;
  action?: ReactNode;
  // the page's main empty state (more room around it)
  big?: boolean;
  className?: string;
}) {
  return (
    <div data-slot="empty-state" className={cn("flex flex-col items-center px-7 text-center", big ? "py-14" : "py-10", className)}>
      {mark ? (
        <div className="mb-3 grid size-12 place-items-center rounded-lg bg-secondary text-2xl text-muted-foreground" aria-hidden>
          {mark}
        </div>
      ) : null}
      <p className="mb-1 text-lg font-semibold">{title}</p>
      {children ? <div className="mx-auto mb-5 max-w-115 text-muted-foreground">{children}</div> : null}
      {action}
    </div>
  );
}
