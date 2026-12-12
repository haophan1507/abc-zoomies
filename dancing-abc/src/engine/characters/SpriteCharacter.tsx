// A letter drawn from its cut pose images; pose changes cross-fade.
import React from "react";
import { Img, staticFile } from "remotion";
import type { PoseName } from "../poses";
import type { SpriteMeta } from "../types";
import type { CharacterProps } from "./Character";

type PoseImgProps = { meta: SpriteMeta; upper: string; pose: PoseName; x: number; footY: number; height: number; rot: number; sx: number; sy: number; opacity: number };

const PoseImg: React.FC<PoseImgProps> = ({ meta, upper, pose, x, footY, height, rot, sx, sy, opacity }) => {
  const m = meta[upper][pose];
  // scale so the standing pose of every letter has the same height on screen
  const s = height / meta[upper].stand.h;
  const h = m.h * s;
  return (
    <Img
      src={staticFile(m.file)}
      style={{
        position: "absolute",
        left: x - m.comX * s,
        top: footY - h,
        width: m.w * s,
        height: h,
        transformOrigin: `${m.comX * s}px ${h}px`,
        transform: `rotate(${rot}deg) scale(${sx}, ${sy})`,
        opacity,
      }}
    />
  );
};

export const SpriteCharacter: React.FC<CharacterProps & { meta: SpriteMeta }> = ({ meta, upper, look, x, footY, height, rot = 0, sx = 1, sy = 1, opacity = 1 }) => {
  const common = { meta, upper, x, footY, height, rot, sx, sy };
  if (look.fade >= 1 || look.prev === look.pose) return <PoseImg {...common} pose={look.pose} opacity={opacity} />;
  // old pose stays solid underneath while the new one fades in on top, then fades out
  return (
    <>
      <PoseImg {...common} pose={look.prev} opacity={opacity * (look.fade < 0.5 ? 1 : 2 * (1 - look.fade))} />
      <PoseImg {...common} pose={look.pose} opacity={opacity * look.fade} />
    </>
  );
};
