/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import { Config } from "@remotion/cli/config";
import { RENDER } from "./render.settings.mjs";
import { readMachine } from "./scripts/lib/machine.mjs";
import { writeWordIndex } from "./scripts/lib/words.mjs";

// The videos import the list of the word pictures, made on this machine: Studio, a still or a render from the command line.
writeWordIndex();

Config.setRspack(true);
Config.setVideoImageFormat(RENDER.imageFormat);
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

Config.setChromiumOpenGlRenderer(RENDER.gl);
Config.setJpegQuality(RENDER.jpegQuality);
Config.setCrf(RENDER.crf);
// Thread count is per machine: app/data/machine.json, default min(6, cores - 2).
// Benchmark on an Apple M2 (4 performance + 4 efficiency cores, 16 GB), 240 frames @1080p with ANGLE:
// 7.3s @3, 6.1s @4, 5.7s @6, 5.9s @8. On another machine change it in the app's settings page
// or in app/data/machine.json; --concurrency=<n> on a render command still wins.
Config.setConcurrency(readMachine().concurrency);
