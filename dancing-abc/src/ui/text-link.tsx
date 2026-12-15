// A link inside a line of text ("Xem trong hàng đợi", "Cài đặt"): orange, underlined, with the kit's focus ring.
// A link that looks like a button is <Button asChild><a …></Button> instead.
import type { ComponentProps } from "react";
import { cn } from "cn";

export function TextLink({ className, ...props }: ComponentProps<"a">) {
  return (
    <a
      data-slot="text-link"
      className={cn(
        "rounded-sm font-semibold text-primary-strong underline underline-offset-3 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/35",
        className,
      )}
      {...props}
    />
  );
}
