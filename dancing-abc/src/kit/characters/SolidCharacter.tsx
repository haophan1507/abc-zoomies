// A solid 3D letter character: a puffy letter with a face and limbs, drawn by the shared WebGL renderer into
// this character's own 2D canvas. Placed and transformed exactly like the flat glyph characters.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { drawSolid, loadSolidFont, SOLID_BOX, solidFontReady } from "../solid/solidRenderer";
import { turnFor } from "../solid/turn";
import type { SolidStyle } from "../types";
import type { CharacterProps } from "./Character";
import { lerpRig, rigFor } from "./glyphPoses";

const TOP = SOLID_BOX.y + SOLID_BOX.h; // character units above the feet

export const SolidCharacter: React.FC<CharacterProps & { style: SolidStyle; color: string }> = ({ style, color, upper, look, x, footY, height, rot = 0, sx = 1, sy = 1, opacity = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(() => solidFontReady(style.fontFile));
  const [handle] = useState(() => (ready ? null : delayRender(`solid font ${style.fontFile}`)));
  const released = useRef(false);
  useEffect(() => {
    let live = true;
    if (!ready) loadSolidFont(style.fontFile).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [ready, style.fontFile]);
  useEffect(
    () => () => {
      if (handle !== null && !released.current) continueRender(handle);
    },
    [handle],
  );

  const s = height / 100;
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const pxW = Math.max(1, Math.round(SOLID_BOX.w * s * dpr));
  const pxH = Math.max(1, Math.round(SOLID_BOX.h * s * dpr));
  const rig = look.prev === look.pose ? rigFor(look.pose) : lerpRig(rigFor(look.prev), rigFor(look.pose), look.fade);
  const turn = turnFor(look, frame / fps, (upper.charCodeAt(0) - 65) * 1.7);
  const visible = height > 0.5;

  // no dependency list: the picture depends on every prop and on the frame, and must be redrawn before each screenshot
  useLayoutEffect(() => {
    if (!ready) return;
    const g = visible ? ref.current?.getContext("2d") : null;
    if (g) drawSolid(g, { upper, color, style, rig, turn, pxW, pxH });
    if (handle !== null && !released.current) {
      released.current = true;
      continueRender(handle);
    }
  });

  if (!visible) return null;
  return (
    <canvas
      ref={ref}
      width={pxW}
      height={pxH}
      style={{
        position: "absolute",
        left: x + SOLID_BOX.x * s,
        top: footY - TOP * s,
        width: SOLID_BOX.w * s,
        height: SOLID_BOX.h * s,
        transformOrigin: `${-SOLID_BOX.x * s}px ${TOP * s}px`,
        transform: `rotate(${rot}deg) scale(${sx}, ${sy})`,
        opacity,
      }}
    />
  );
};
