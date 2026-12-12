/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

// Tuned for this machine (Apple M2, 4 performance + 4 efficiency cores, 16 GB) — benchmark 2026-12-13,
// 240 frames @1080p with ANGLE: 7.3s @3, 6.1s @4, 5.7s @6, 5.9s @8. Six tabs is the sweet spot.
// On another machine pass --concurrency=<n> to the render command, or change this line.
Config.setChromiumOpenGlRenderer("angle");
Config.setConcurrency(6);
// Flat cartoon colors + gradients: higher JPEG quality avoids banding
Config.setJpegQuality(92);
// Upload master for YouTube (it re-compresses anyway)
Config.setCrf(18);
