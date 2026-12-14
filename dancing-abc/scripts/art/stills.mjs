// Reference-still tool for visual regression checks.
//   node scripts/art/stills.mjs render <compositionId> <outDir> <frame...>
//   node scripts/art/stills.mjs compare <dirA> <dirB> [--min=0.995]
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [cmd, ...rest] = process.argv.slice(2);

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

function render(id, outDir, frames) {
  if (!id || !outDir || frames.length === 0) fail("usage: render <compositionId> <outDir> <frame...>");
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of frames) {
    const out = path.join(outDir, `f${f}.png`);
    execFileSync("npx", ["remotion", "still", id, out, `--frame=${f}`, "--scale=0.5"], { stdio: "inherit" });
  }
}

function ssim(a, b) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-i", a, "-i", b, "-lavfi", "ssim", "-f", "null", "-"], { encoding: "utf8" });
  const m = /All:([0-9.]+)/.exec(r.stderr || "");
  if (!m) fail(`ssim failed for ${a} vs ${b}:\n${r.stderr}`);
  return parseFloat(m[1]);
}

function compare(args) {
  const minArg = args.find((a) => a.startsWith("--min="));
  const min = minArg ? parseFloat(minArg.slice(6)) : 0.995;
  const [dirA, dirB] = args.filter((a) => !a.startsWith("--"));
  if (!dirA || !dirB) fail("usage: compare <dirA> <dirB> [--min=0.995]");
  const files = fs.existsSync(dirB) ? fs.readdirSync(dirB).filter((f) => f.endsWith(".png")).sort() : [];
  if (files.length === 0) fail(`no .png files in ${dirB}`);
  let bad = 0;
  for (const f of files) {
    const a = path.join(dirA, f);
    if (!fs.existsSync(a)) fail(`missing in ${dirA}: ${f}`);
    const s = ssim(a, path.join(dirB, f));
    const low = s < min;
    if (low) bad++;
    console.log(`${f}  ${s.toFixed(6)}${low ? "  BELOW" : ""}`);
  }
  if (bad) fail(`${bad} file(s) below ${min}`);
}

if (cmd === "render") render(rest[0], rest[1], rest.slice(2));
else if (cmd === "compare") compare(rest);
else fail("usage: stills.mjs render|compare ...");
