// The YouTube thumbnail of a video (the `thumbnail` composition of Root.tsx, taken by scripts/lib/thumbnail.mjs): the
// letter set's backdrop, with the format's own layout on it.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Problems } from "../kit/acts/Problems";
import { Show } from "../kit/Show";
import { thumbLook } from "../sets/thumbs";
import { resolveVideo } from "./registry";

export type ThumbnailStillProps = { format: string; scriptId: string; name: string; script: unknown; set: string; options: Record<string, unknown> };

export const ThumbnailStill: React.FC<ThumbnailStillProps> = ({ format: id, scriptId, name, script, set: setId, options: given }) => {
  const { format, set, options } = resolveVideo(id, { script, set: setId, options: given, debug: false });
  const { Thumbnail } = format;
  if (!Thumbnail) return <Problems solid title="Dạng video này không có ảnh bìa:" problems={[id]} />;
  const look = thumbLook(set);
  const stage = set.palette.neutralStage;
  return (
    <Show set={set} bpm={120} firstBeatSec={0} stageColor={() => stage}>
      <AbsoluteFill style={{ filter: look.filter }}>
        <set.Background beat={3} color={stage} place={null} />
      </AbsoluteFill>
      <Thumbnail script={script} scriptId={scriptId} name={name} set={set} options={options} look={look} />
    </Show>
  );
};
