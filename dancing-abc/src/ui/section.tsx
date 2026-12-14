// A part of a page in its own white box: its title (with a button beside it, if any), then what it holds; and the
// short line that says what an action in it did.
import type { ReactNode } from "react";
import { cn } from "cn";
import { Card, CardAction, CardContent, CardHeader } from "./components/card";

// size sm = a box of a narrow side column (smaller title, less room around it).
export function Section({
  title,
  action,
  size = "default",
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  size?: "default" | "sm";
  children?: ReactNode;
  className?: string;
}) {
  const sm = size === "sm";
  return (
    <Card
      data-section={size}
      className={cn(sm ? "gap-3 py-4.5 [--card-spacing:--spacing(5)]" : "gap-2.5 py-6 [--card-spacing:--spacing(7)]", className)}
    >
      <CardHeader className="items-center">
        <h2 className={cn("m-0 leading-tight font-bold", sm ? "text-[17px]" : "text-[21px]")}>{title}</h2>
        {action ? <CardAction className="row-span-1 self-center">{action}</CardAction> : null}
      </CardHeader>
      {children ? <CardContent className={sm ? "gap-3" : "gap-4"}>{children}</CardContent> : null}
    </Card>
  );
}

// What an action did, under it: ok = it went well (green), else a plain grey line. Read out when it appears.
export function Note({ ok = false, children, className }: { ok?: boolean; children: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("text-[15px]", ok ? "font-semibold text-success" : "text-muted-foreground", className)}>
      {children}
    </div>
  );
}
