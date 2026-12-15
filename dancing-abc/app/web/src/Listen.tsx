// Hearing a sound before choosing it: the player and the play/stop button the pages share (the list of scripts to make a
// video from, the page of scripts, the file about to be added).
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, cn } from "@/ui";

// One sound at a time, heard before choosing: `player` is its element, `playing` the key of what plays.
// It stops when the component that holds it goes away (another branch, another format, another page).
export function useListen() {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const stop = useCallback(() => {
    ref.current?.pause();
    setPlaying(null);
  }, []);
  useEffect(() => {
    const a = ref.current;
    return () => a?.pause();
  }, []);
  const toggle = (key: string, src: string) => {
    const a = ref.current;
    if (!a) return;
    if (playing === key) {
      stop();
      return;
    }
    a.src = src;
    setPlaying(key);
    // a sound that cannot play leaves the button as it was (unless another one was asked for since)
    a.play().catch(() => setPlaying((p) => (p === key && a.paused ? null : p)));
  };
  // a page of the app, not a video: the plain element is what plays here
  // eslint-disable-next-line @remotion/warn-native-media-tag
  const player = <audio ref={ref} preload="none" hidden onEnded={() => setPlaying(null)} />;
  return { player, playing, toggle, stop };
}

// The sound's play/stop beside a choice: a small button, pressed while it plays.
export function ListenButton({ on, name, onClick, className }: { on: boolean; name: string; onClick: () => void; className?: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("font-medium aria-pressed:border-primary aria-pressed:bg-accent", className)}
      aria-pressed={on}
      aria-label={`${on ? "Dừng" : "Nghe thử"}: ${name}`}
      onClick={onClick}
    >
      <span aria-hidden>{on ? "■" : "▶"}</span> {on ? "Dừng" : "Nghe thử"}
    </Button>
  );
}
