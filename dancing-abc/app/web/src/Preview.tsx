// A live preview of a video in the page: the format's own video component (FormatVideo) in Remotion's
// Player, so a change shows at once without a render. The Player, the formats and the letter sets are
// loaded only when a preview is first shown, so the page's main bundle stays small. The page lists the script's
// mistakes itself: the banner FormatVideo draws over renders is left out here.
import React, { Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";

export type PreviewHandle = {
  seek(sec: number): void;
  /** plays from `fromSec`; with `toSec`, pauses there by itself */
  play(fromSec: number, toSec?: number): void;
  pause(): void;
};

type Props = {
  format: string;
  script: unknown;
  set: string;
  options: Record<string, unknown>;
  onTime?: (sec: number) => void;
  /** a new value draws the video again (the word pictures changed) */
  stamp?: number;
  ref?: React.Ref<PreviewHandle>;
};

/** shows `fallback` once something below throws, until `resetKey` changes (a new script may draw fine) */
class Guard extends React.Component<{ resetKey: unknown; fallback: React.ReactNode; onError?: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  componentDidUpdate(prev: { resetKey: unknown }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// What stands in the player's place (16:9, dark, as wide as the player) while it loads or when it cannot draw.
function Stand({ children }: { children: string }) {
  return (
    <div
      data-ui
      className="flex aspect-video w-full flex-col items-center justify-center rounded-lg bg-[#1f1d26] px-6 text-center text-[19px] font-semibold text-[#f1eee8]"
    >
      <p>{children}</p>
    </div>
  );
}

const unreadable = <Stand>Không vẽ được video xem thử.</Stand>;

const Live = React.lazy(async () => {
  const [{ Player }, { FormatVideo }, { FPS, formatById }] = await Promise.all([
    import("@remotion/player"),
    import("../../../src/formats/FormatVideo"),
    import("../../../src/formats/registry"),
  ]);
  type PlayerRef = import("@remotion/player").PlayerRef;
  type VideoProps = React.ComponentProps<typeof FormatVideo>;

  // The Player catches a throw of its video itself and never recovers; caught here instead, it is told to the
  // preview, which swaps the Player for a plain box until the script changes.
  // stamp only makes the props new, so the Player draws the frame again
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- stamp is left out of what the video gets
  const GuardedVideo: React.FC<VideoProps & { onBroken: (script: unknown) => void; stamp?: number }> = ({ onBroken, stamp, ...props }) => (
    <Guard resetKey={props.script} fallback={null} onError={() => onBroken(props.script)}>
      <FormatVideo {...props} />
    </Guard>
  );

  const LivePreview: React.FC<Props> = ({ format, script, set, options, onTime, stamp, ref }) => {
    const player = useRef<PlayerRef>(null);
    // the frame a play(from, to) pauses at; null while playing on freely
    const stopAt = useRef<number | null>(null);
    const onTimeRef = useRef(onTime);
    onTimeRef.current = onTime;
    // the script the video threw on; a new script gets a new Player
    const [broken, setBroken] = useState<{ script: unknown } | null>(null);
    const isBroken = broken !== null && broken.script === script;

    const f = formatById(format);
    const inputProps = useMemo(() => ({ format, script, set, options: { ...f.defaultOptions, ...options }, debug: false, banner: false, stamp, onBroken: (s: unknown) => setBroken({ script: s }) }), [f, format, script, set, options, stamp]);
    // a script the format cannot time (mid-edit) still gets a player; FormatVideo shows what is wrong with it
    const durationInFrames = useMemo(() => {
      try {
        return Math.max(1, Math.round(f.durationFrames(script, FPS)));
      } catch {
        return FPS;
      }
    }, [f, script]);

    useImperativeHandle(
      ref,
      () => ({
        seek(sec) {
          stopAt.current = null;
          player.current?.seekTo(Math.round(sec * FPS));
        },
        play(fromSec, toSec) {
          const p = player.current;
          if (!p) return;
          stopAt.current = null;
          p.seekTo(Math.round(fromSec * FPS));
          // set after the seek: a seek clears it (below), so the user's own seeks end a ranged play
          stopAt.current = toSec === undefined ? null : Math.round(toSec * FPS);
          p.play();
        },
        pause() {
          stopAt.current = null;
          player.current?.pause();
        },
      }),
      [],
    );

    useEffect(() => {
      const p = player.current;
      if (!p) return;
      const onFrame = ({ detail }: { detail: { frame: number } }) => {
        onTimeRef.current?.(detail.frame / FPS);
        const stop = stopAt.current;
        if (stop !== null && detail.frame >= stop) {
          stopAt.current = null;
          p.pause();
          p.seekTo(stop);
        }
      };
      const clear = () => {
        stopAt.current = null;
      };
      p.addEventListener("frameupdate", onFrame);
      p.addEventListener("seeked", clear);
      p.addEventListener("pause", clear);
      return () => {
        p.removeEventListener("frameupdate", onFrame);
        p.removeEventListener("seeked", clear);
        p.removeEventListener("pause", clear);
      };
    }, [isBroken]);

    if (isBroken) return unreadable;
    return (
      <Player
        ref={player}
        component={GuardedVideo}
        inputProps={inputProps}
        durationInFrames={durationInFrames}
        fps={FPS}
        compositionWidth={1920}
        compositionHeight={1080}
        controls
        style={{ width: "100%", borderRadius: "var(--radius)", overflow: "hidden" }}
      />
    );
  };
  return { default: LivePreview };
});

export const Preview: React.FC<Props> = (props) => (
  <Suspense fallback={<Stand>Đang mở video xem thử…</Stand>}>
    <Guard resetKey={props.script} fallback={unreadable}>
      <Live {...props} />
    </Guard>
  </Suspense>
);
