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

// Tuned for this laptop (i5-10210U 4C/8T, 8 GB RAM, Intel UHD) — benchmark 2026-12-07:
// 240 frames @1080p: default GL 38–43s at any concurrency; ANGLE (iGPU) 35s @ 3.
// More threads don't help (thermal-limited CPU) and cost RAM, so 3 + ANGLE.
Config.setChromiumOpenGlRenderer("angle");
Config.setConcurrency(3);
// Flat cartoon colors + gradients: higher JPEG quality avoids banding
Config.setJpegQuality(92);
// Upload master for YouTube (it re-compresses anyway)
Config.setCrf(18);
