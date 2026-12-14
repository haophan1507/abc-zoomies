// Render settings shared by the Remotion Studio (remotion.config.ts) and the render scripts.
export const RENDER = {
  gl: "angle",
  // Flat cartoon colors + gradients: higher JPEG quality avoids banding
  jpegQuality: 92,
  // Upload master for YouTube (it re-compresses anyway)
  crf: 18,
  imageFormat: "jpeg",
  // Draft renders: half size, smaller file
  draft: { scale: 0.5, crf: 28 },
};
