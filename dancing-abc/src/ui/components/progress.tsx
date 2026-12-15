import * as React from "react"
import { cn } from "cn"
import { Progress as ProgressPrimitive } from "radix-ui"

// value 0..100; without one (null or undefined) the bar runs with no figure.
function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  const known = typeof value === "number" && Number.isFinite(value)
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn(
        "relative flex h-2 w-full items-center overflow-hidden rounded-full bg-secondary",
        className
      )}
      value={known ? value : null}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          "h-full rounded-full bg-primary",
          known
            ? "w-full transition-transform duration-400 ease-out"
            : "w-[35%] animate-[progress-slide_1.3s_ease-in-out_infinite]"
        )}
        style={known ? { transform: `translateX(-${100 - value}%)` } : undefined}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
