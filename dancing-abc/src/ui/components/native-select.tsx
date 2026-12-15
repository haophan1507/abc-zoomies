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
        // the browser's own arrow sits against the border: ours is drawn 12px in, and the text keeps clear of it
        "appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2016%2016%22%20fill=%22none%22%20stroke=%22%235b6472%22%20stroke-width=%221.75%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M4%206l4%204%204-4%22/%3E%3C/svg%3E')] bg-size-[16px_16px] bg-position-[right_12px_center] bg-no-repeat",
        "min-w-0 cursor-pointer rounded-md border border-input bg-card text-base text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-50",
        size === "sm" ? "h-10 pr-9 pl-2.5" : "h-11 pr-10 pl-3",
        className
      )}
      {...props}
    />
  )
}

export { NativeSelect }
