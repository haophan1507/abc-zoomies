import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"
import { Loader2Icon } from "lucide-react"

// The app's buttons: 44px high, the orange one for the main step (one per part of the page), white with a line for the others, a soft red for what cannot be undone. A disabled
// button still shows its title on hover (no pointer-events-none). busy = an action runs: a spinner, no clicks; the
// button stays focusable (aria-disabled, not disabled), so the focus is still on it when the action ends or asks a
// question.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-base font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/35 active:not-aria-[haspopup]:translate-y-px disabled:cursor-default disabled:opacity-55 disabled:active:translate-y-0 aria-disabled:cursor-default aria-disabled:opacity-55 aria-disabled:active:translate-y-0 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "border border-primary bg-primary text-primary-foreground hover:border-primary-strong hover:bg-primary-strong disabled:hover:border-primary disabled:hover:bg-primary aria-disabled:hover:border-primary aria-disabled:hover:bg-primary",
        outline:
          "border border-border-strong bg-card text-foreground hover:bg-muted aria-expanded:bg-muted disabled:hover:bg-card aria-disabled:hover:bg-card",
        secondary:
          "border border-transparent bg-secondary text-secondary-foreground hover:bg-border aria-expanded:bg-border",
        ghost:
          "border border-transparent text-foreground hover:bg-muted aria-expanded:bg-muted",
        destructive:
          "border border-transparent bg-destructive-soft text-destructive hover:bg-destructive/15 focus-visible:ring-destructive/30",
        "destructive-outline":
          "border border-transparent bg-destructive-soft text-destructive hover:bg-destructive/15 focus-visible:ring-destructive/30",
        link: "font-medium text-muted-foreground underline underline-offset-3 hover:text-foreground",
      },
      size: {
        default: "h-11 px-4",
        xs: "h-7 gap-1 rounded-sm px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 px-3 text-sm",
        lg: "h-12 px-5",
        // a link-looking button in a line of text ("chi tiết", "Đổi tên")
        inline: "h-8 px-1",
        icon: "size-11",
        "icon-xs": "size-7 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  busy = false,
  disabled,
  type,
  onClick,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    busy?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      // a plain button, not a form's submit, unless asked for
      type={asChild ? type : (type ?? "button")}
      disabled={disabled}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      // while busy a press does nothing, a form's submit included
      onClick={busy ? (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault() : onClick}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {busy ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
