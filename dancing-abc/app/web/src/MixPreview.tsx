// The 26 letters of a mixed set (src/sets/mixed.ts) side by side, each drawn by the set it comes from, with that set's
// name under it: a still picture made in the page (Remotion's Thumbnail), no render. The player, the kit and the sets
// are loaded only when it is first shown, as for the video preview.
import React, { Suspense, useMemo } from "react";

type Props = { sets: string[]; seed: number; titles: Record<string, string> };

const COLS = 13;
const CELL_W = 1920 / COLS;
const CELL_H = 340;

const Live = React.lazy(async () => {
  const [{ Thumbnail }, { mixSet }, { setCtxOf, SetContext }, { Character }, { still }] = await Promise.all([
    import("@remotion/player"),
    import("../../../src/sets/mixed"),
    import("../../../src/kit/SetContext"),
    import("../../../src/kit/characters/Character"),
    import("../../../src/kit/poses"),
  ]);

  // the sheet itself, as a video frame: letters in two rows on a plain card
  const Sheet: React.FC<Props> = ({ sets, seed, titles }) => {
    const set = mixSet({ sets, seed });
    return (
      <SetContext.Provider value={setCtxOf(set)}>
        <div style={{ position: "absolute", inset: 0, background: "#FFF8EE" }}>
          {Array.from({ length: 26 }, (_, i) => {
            const upper = String.fromCharCode(65 + i);
            const x = (i % COLS) * CELL_W + CELL_W / 2;
            const top = Math.floor(i / COLS) * CELL_H;
            const from = set.from?.[i]?.id ?? "";
            return (
              <React.Fragment key={upper}>
                <Character upper={upper} look={still("stand")} x={x} footY={top + 240} height={180} />
                <div
                  style={{ position: "absolute", left: x - CELL_W / 2, width: CELL_W, top: top + 252, padding: "0 4px", textAlign: "center", font: "600 24px sans-serif", color: "#5A5068", lineHeight: 1.1 }}
                >
                  {titles[from] ?? from}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </SetContext.Provider>
    );
  };

  const MixSheet: React.FC<Props> = (props) => {
    const inputProps = useMemo(() => props, [props]);
    return (
      <Thumbnail
        component={Sheet}
        inputProps={inputProps}
        compositionWidth={1920}
        compositionHeight={CELL_H * 2}
        frameToDisplay={0}
        durationInFrames={1}
        fps={30}
        style={{ width: "100%", borderRadius: "var(--radius)", overflow: "hidden" }}
      />
    );
  };
  return { default: MixSheet };
});

/** shows what goes wrong instead of the sheet (a set that cannot be mixed) */
class Guard extends React.Component<{ resetKey: string; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? <p className="m-0 text-sm text-muted-foreground">Chưa xem trước được cách trộn này.</p> : this.props.children;
  }
}

export const MixPreview: React.FC<Props> = (props) => (
  <Suspense fallback={<p className="m-0 text-sm text-muted-foreground">Đang vẽ 26 chữ…</p>}>
    <Guard resetKey={`${props.sets.join(",")}/${props.seed}`}>
      <Live {...props} />
    </Guard>
  </Suspense>
);
