// Developer tools (not part of the videos): font measuring and contact sheets.
import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { FontSheet, type SheetProps } from "./FontSheet";
import { measureFont, type MeasureResult } from "./measure";

type MeasureProps = { fontId: string; result?: MeasureResult };

const MeasureView: React.FC<MeasureProps> = ({ fontId, result }) => (
  <AbsoluteFill style={{ background: "#fff", fontFamily: "monospace", fontSize: 20, padding: 40 }}>
    {fontId}: {result ? `cap ${result.metrics.cap}, misfits ${result.misfits.join(" ") || "none"}` : "not measured"}
  </AbsoluteFill>
);

export const ToolsRoot: React.FC = () => (
  <>
    <Composition
      id="MeasureFont"
      component={MeasureView}
      durationInFrames={1}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ fontId: "fredoka-700" } as MeasureProps}
      calculateMetadata={async ({ props }) => ({ props: { ...props, result: await measureFont(props.fontId) } })}
    />
    <Composition id="FontSheet" component={FontSheet} durationInFrames={1} fps={30} width={1920} height={1080} defaultProps={{ fontId: "fredoka-700" } as SheetProps} />
  </>
);
