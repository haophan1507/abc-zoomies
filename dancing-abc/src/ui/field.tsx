// One form field: its label, the box, a hint under it and, when the value is refused, why.
import { cloneElement, useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "cn";
import { Label } from "./components/label";

// What the control needs to be tied to its label, hint and error.
export type FieldControl = { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean };

// children = the one control (an Input, a Textarea, a Checkbox): it gets the id the label points to, and
// aria-describedby / aria-invalid for the hint and the error. When the control is inside another element (a
// SelectTrigger inside its Select), pass a function instead: (control) => <Select><SelectTrigger {...control} />…
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactElement<Partial<FieldControl>> | ((control: FieldControl) => ReactNode);
  className?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control: FieldControl = {
    id,
    "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
    "aria-invalid": error ? true : undefined,
  };
  return (
    <div data-slot="field" className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {typeof children === "function" ? children(control) : cloneElement(children, control)}
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
