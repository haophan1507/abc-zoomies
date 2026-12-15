// The dark 16:9 frame a video plays in, as wide as its column; with no video yet, it holds a line or two about why.
// asChild = the frame's look on the element inside (the <video> itself).
import type { ComponentProps } from "react";
import { cn } from "cn";
import { Slot } from "radix-ui";

const FRAME = "block aspect-video w-full rounded-lg bg-media";

export function Stand({ asChild = false, className, ...props }: ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="stand"
      className={cn(
        FRAME,
        !asChild && "flex flex-col items-center justify-center px-6 text-center text-lg font-medium text-media-foreground",
        className,
      )}
      {...props}
    />
  );
}
