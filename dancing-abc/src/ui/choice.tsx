// Choosing by pressing: a row of buttons side by side with one pressed (Segmented), and a grid of tiles, each a
// choice with its name and a line under it (ChoiceTile). Both are plain buttons with aria-pressed: Tab reaches each,
// Enter or Space presses it. A choice that waits for its save takes busy: it stays where the focus is, and ignores
// presses meanwhile.
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

export function Segmented({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex w-fit gap-1 rounded-[12px] bg-muted p-1", className)}>
      {children}
    </div>
  );
}

export function Segment({ pressed, className, ...props }: Omit<ComponentProps<"button">, "type"> & { pressed: boolean }) {
  return (
    <button
      type="button"
      data-slot="segment"
      aria-pressed={pressed}
      className={cn(
        "min-h-10 cursor-pointer rounded-[9px] px-4.5 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/35 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-[0_1px_3px_rgba(42,40,51,0.12)]",
        className,
      )}
      {...props}
    />
  );
}

export function ChoiceTile({
  pressed,
  busy = false,
  onClick,
  className,
  ...props
}: Omit<ComponentProps<"button">, "type"> & { pressed: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      data-slot="choice-tile"
      aria-pressed={pressed}
      aria-disabled={busy || undefined}
      onClick={busy ? undefined : onClick}
      className={cn(
        "flex min-h-16 min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-md border-2 border-border bg-card px-4 py-3 text-left text-foreground outline-none hover:border-[#d8cfc2] focus-visible:ring-3 focus-visible:ring-ring/35 disabled:cursor-default disabled:opacity-55 aria-disabled:cursor-default aria-disabled:opacity-55 aria-pressed:border-primary aria-pressed:bg-accent",
        className,
      )}
      {...props}
    />
  );
}

export function ChoiceTileTitle({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("font-bold", className)} {...props} />;
}

export function ChoiceTileHint({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("text-[15px] text-muted-foreground", className)} {...props} />;
}
