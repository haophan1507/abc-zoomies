// The YouTube thumbnail of a video: a still of the composition `thumbnail` (src/formats/ThumbnailStill.tsx) at 3840x2160,
// kept beside the video as out/<format>-<script>-<set>.jpg. A 1080p render makes it from its own bundle; the app makes
// one alone with scripts/thumbnail.mjs.
import fs from "node:fs";
import path from "node:path";
import { renderStill, selectComposition } from "@remotion/renderer";
import { RENDER } from "../../render.settings.mjs";
import { root } from "./args.mjs";
import { retryHeld } from "./files.mjs";
import { dataDir } from "./machine.mjs";

/** its path from dancing-abc/; part = the name it has while this process writes it (a render and a job of its own may draw the same one at once) */
export const thumbnailOf = (format, scriptId, set, part = false) => `out/${format}-${scriptId}-${set}${part ? `.${process.pid}.part` : ""}.jpg`;

/** the script's name as the app shows it: the one the user gave it (app/data/names.json), else made from its id */
const nameOf = (format, scriptId) => {
  try {
    const own = JSON.parse(fs.readFileSync(path.join(dataDir, "names.json"), "utf8"))[`${format}/${scriptId}`];
    if (typeof own === "string" && own.trim()) return own.trim();
  } catch {
    // no name given on this machine
  }
  return scriptId.split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
};

/** draws it with a bundle that is ready, and gives its path from dancing-abc/; the old one stays until the new one is whole */
export const makeThumbnail = async ({ serveUrl, cli, scriptId, script, set, options, cancelSignal }) => {
  const out = thumbnailOf(cli.id, scriptId, set);
  const part = path.join(root, thumbnailOf(cli.id, scriptId, set, true));
  const inputProps = { format: cli.id, scriptId, name: nameOf(cli.id, scriptId), script, set, options };
  const chromiumOptions = { gl: RENDER.gl };
  try {
    const composition = await selectComposition({ serveUrl, id: "thumbnail", inputProps, chromiumOptions, logLevel: "warn" });
    // frame 20 of 60: the shell fades out at the end
    await renderStill({ serveUrl, composition, inputProps, frame: 20, output: part, imageFormat: "jpeg", jpegQuality: 88, scale: 2, chromiumOptions, overwrite: true, cancelSignal, logLevel: "warn" });
    retryHeld(() => fs.renameSync(part, path.join(root, out)));
  } finally {
    fs.rmSync(part, { force: true });
  }
  return out;
};
