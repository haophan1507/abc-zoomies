// Render settings shared by the Remotion Studio (remotion.config.ts) and the render scripts.
export const RENDER = {
  gl: "angle",
  // Flat cartoon colors + gradients: higher JPEG quality avoids banding
  jpegQuality: 92,
  // Upload master for YouTube (it re-compresses anyway)
  crf: 18,
  imageFormat: "jpeg",
  // Draft renders: half size, smaller file, and half the frames a second. Drawing the frames is what takes the
  // time (measured: a lower jpeg quality, a smaller size or a faster x264 preset change nothing), so fewer frames
  // is the one setting that makes a draft quicker: about 1.6 times.
  draft: { scale: 0.5, crf: 28, fps: 15 },
};
