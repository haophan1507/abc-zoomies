import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// Light only, and no keyboard shortcut of its own (sonner's default is Alt+T). Mounted once by the app's frame.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      hotkey={[]}
      containerAriaLabel="Thông báo"
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-5 text-success" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-5 text-destructive" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          "--width": "460px",
        } as React.CSSProperties
      }
      toastOptions={{
        closeButtonAriaLabel: "Đóng",
        classNames: {
          // the page's own text sizes: sonner's 13px is too small here
          toast: "cn-toast text-base! gap-3! shadow-dialog!",
          title: "font-semibold!",
          description: "text-sm! text-muted-foreground!",
          icon: "size-5!",
          actionButton: "h-9! flex-none! px-3! text-sm! font-semibold! bg-primary! text-primary-foreground!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
