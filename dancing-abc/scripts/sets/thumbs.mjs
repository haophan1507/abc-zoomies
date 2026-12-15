// The small picture of each letter set (public/choices/sets/<id>.webp, 320x180): its backdrop with three of its letters
// standing on it, shown on the set's tile in the app. Bundles once (and removes that bundle at the end), so all sets are quick.
//   node scripts/sets/thumbs.mjs            every set of src/sets/registry.ts
//   node scripts/sets/thumbs.mjs <id> ...   only those sets
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { writeWordIndex } from "../lib/words.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const outDir = path.join(root, "public/choices/sets");
// the registry has extensionless imports Node cannot load: its sets are read from the lines `import { x } from "./<id>/set"`
// (a set lives in the folder of its id)
const all = [...fs.readFileSync(path.join(root, "src/sets/registry.ts"), "utf8").matchAll(/from "\.\/([^/"]+)\/set"/g)].map((m) => m[1]);
const ids = process.argv.slice(2);
const wanted = ids.length ? ids : all;
const unknown = wanted.filter((id) => !all.includes(id));
if (unknown.length) {
  console.error(`Không có bộ chữ: ${unknown.join(", ")}. Các bộ đang có: ${all.join(", ")}`);
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });
writeWordIndex();
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
try {
  for (const id of wanted) {
    const inputProps = { set: id };
    const composition = await selectComposition({ serveUrl, id: "set-thumb", inputProps });
    // frame 20 of 60: the shell fades out over the last 20; 1/6 of 1920x1080 is 320x180; Remotion awaits the sprite images
    const output = path.join(outDir, `${id}.webp`);
    await renderStill({ serveUrl, composition, inputProps, frame: 20, output, imageFormat: "webp", scale: 1 / 6, chromiumOptions: { gl: "angle" } });
    console.log(`${id} → ${path.relative(root, output)} (${Math.round(fs.statSync(output).size / 1024)} kB)`);
  }
} finally {
  // the bundle is a ~130 MB folder in the temp dir
  fs.rmSync(serveUrl, { recursive: true, force: true });
}
