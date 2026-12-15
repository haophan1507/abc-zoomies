// A word's picture (an .svg or a .png from public/words), in a square of `size` px; nothing when the word has none.
// <Img> holds the frame until the picture has loaded, so a render never shows a frame without it. A picture that does
// not load (a broken or missing file) is dropped: the image unmounts, which lets the frame go on, and the word is drawn
// as if it had no picture, instead of the render or the preview failing.
import React, { useContext, useState } from "react";
import { Img } from "remotion";
import { wordArtSrc } from "./wordArt.ts";

/** the set of pictures the video being drawn asks for ("2", "3"); none = set 1 (kit/wordKey.ts WORD_SET_IDS) */
export const WordPictures = React.createContext<string | undefined>(undefined);

export const WordArt: React.FC<{ word: string; size: number; style?: React.CSSProperties }> = ({ word, size, style }) => {
  const src = wordArtSrc(word, useContext(WordPictures));
  // the address that failed to load; a new picture of the word has another one (its version) and is tried
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return null;
  return (
    <Img
      src={src}
      // a file on this machine does not get better by asking again
      maxRetries={0}
      onError={() => setFailed(src)}
      style={{ display: "block", width: size, height: size, objectFit: "contain", ...style }}
    />
  );
};
