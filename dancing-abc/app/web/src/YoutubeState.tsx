// Where a video is on the channel, as a coloured strip that is seen at a glance: green = public, orange = has its time,
// plain = not public, yellow = YouTube is at work, red = refused. The words are stateText's (youtube.ts).
import { CircleCheckIcon, CircleXIcon, ClockIcon, LinkIcon, LoaderIcon, LockIcon, TriangleAlertIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/ui";
import { stateText, type ChannelVideo } from "./youtube";

const PLAIN = "border-border-strong bg-muted text-foreground";
const LOOK: Record<ChannelVideo["state"], { icon: LucideIcon; className: string }> = {
  public: { icon: CircleCheckIcon, className: "border-success/30 bg-success-soft text-success" },
  scheduled: { icon: ClockIcon, className: "border-primary/30 bg-accent text-accent-foreground" },
  private: { icon: LockIcon, className: PLAIN },
  unlisted: { icon: LinkIcon, className: PLAIN },
  processing: { icon: LoaderIcon, className: "border-warning/30 bg-warning-soft text-warning" },
  failed: { icon: TriangleAlertIcon, className: "border-destructive/30 bg-destructive-soft text-destructive" },
  gone: { icon: CircleXIcon, className: PLAIN },
};

// named = says it is about YouTube, where nothing around it does (a card of the board)
export function YoutubeState({ v, named }: { v: ChannelVideo; named?: boolean }) {
  const { icon: Icon, className } = LOOK[v.state];
  const [text, views] = stateText(v).split(" · ");
  const note = [named ? "Trên YouTube" : "", views ?? ""].filter(Boolean).join(" · ");
  return (
    <div className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-sm", className)}>
      <Icon aria-hidden className="mt-0.5 size-4.5 flex-none" />
      <div className="min-w-0">
        <div className="font-semibold">{text}</div>
        {note ? <div className="text-foreground">{note}</div> : null}
      </div>
    </div>
  );
}
