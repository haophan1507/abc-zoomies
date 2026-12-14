// Contact sheets into out/sheets/:  node scripts/art/sheets.mjs <setId> | font:<fontId> | hand:<fontId> ...
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("usage: sheets.mjs <setId> | font:<fontId> | hand:<fontId> ...");
  process.exit(1);
}
const root = path.resolve(import.meta.dirname, "../..");
const outDir = path.join(root, "out/sheets");
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(root, "src/tools/index.ts"), publicDir: path.join(root, "public") });
for (const a of args) {
  const [kind, id] = a.includes(":") ? a.split(":") : ["set", a];
  const inputProps = kind === "set" ? { setId: id } : { fontId: id, hand: kind === "hand" };
  const composition = await selectComposition({ serveUrl, id: "FontSheet", inputProps });
  const output = path.join(outDir, kind === "set" ? `${id}.png` : `${kind}-${id}.png`);
  await renderStill({ serveUrl, composition, output, inputProps });
  console.log(path.relative(root, output));
}
