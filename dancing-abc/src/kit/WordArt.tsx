// A word's picture (an .svg or a .png from public/words), in a square of `size` px; nothing when the word has none.
// <Img> holds the frame until the picture has loaded, so a render never shows a frame without it.
import React from "react";
import { Img } from "remotion";
import { wordArtSrc } from "./wordArt.ts";

export const WordArt: React.FC<{ word: string; size: number; style?: React.CSSProperties }> = ({ word, size, style }) => {
  const src = wordArtSrc(word);
  if (!src) return null;
  return <Img src={src} style={{ display: "block", width: size, height: size, objectFit: "contain", ...style }} />;
};
