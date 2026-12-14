import * as React from "react"
import { cn } from "cn"

// The browser's own list in the kit's look. Its choices stay in the page's text and its keys work as ever, and many
// of them (a row each) cost nothing; the kit's Select is for a list that should look like a menu. A list that waits
// for its change to be saved takes aria-disabled (it keeps the focus) and ignores changes meanwhile.
function NativeSelect({
  className,
  size = "default",
  ...props
}: Omit<React.ComponentProps<"select">, "size"> & { size?: "default" | "sm" }) {
  return (
    <select
      data-slot="native-select"
      data-size={size}
      className={cn(
        "min-w-0 cursor-pointer rounded-md border border-input bg-card text-base text-foreground shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-50",
        size === "sm" ? "h-10 px-2.5" : "h-11 px-3.5",
        className
      )}
      {...props}
    />
  )
}

export { NativeSelect }
