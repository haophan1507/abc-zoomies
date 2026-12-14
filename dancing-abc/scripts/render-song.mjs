// Render a song video: node scripts/render-song.mjs <songId> <setId|a,b,c|all|auto> [--choreo <id>] [--draft] [--allow-missing] [--new-only]
//   several letter sets render one after another; --new-only skips the ones whose video already exists
//   full:  out/<songId>-<setId>.mp4        (refused while the song map misses a letter A–Z)
//   draft: out/<songId>-<setId>-draft.mp4  at half scale, crf 28
// Any song goes with any letter set: the map, set and choreography are passed to the `Song` composition as props.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { choreoFor, expandSets, parseArgs, root, setIds, setInfos } from "./lib/song-args.mjs";
import { renderGate } from "../src/formats/song/import/check.ts";
import { pickSet } from "../src/formats/song/import/fit.ts";

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
let a;
try {
  a = parseArgs(process.argv.slice(2), ["--choreo"]);
} catch (e) {
  fail(e.message);
}
const draft = a.flag("--draft");
const [song, setArg] = a.rest;
if (!song || !setArg) fail("usage: node scripts/render-song.mjs <songId> <setId|a,b,c|all|auto> [--choreo <id>] [--draft] [--allow-missing] [--new-only]");
let sets;
try {
  if (setArg !== "auto") sets = expandSets(setArg, setIds());
} catch (e) {
  fail(e.message);
}
const mapFile = path.join(root, "src/formats/song/songs", `${song}.json`);
if (!fs.existsSync(mapFile)) fail(`chưa có bản đồ ${path.relative(root, mapFile)} — chạy: npm run song -- <file.mp3> --id ${song}`);
const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
if (!sets) {
  sets = [pickSet(map, await setInfos(), song)];
  console.log(`bộ chữ tự chọn: ${sets[0]}`);
}
const gate = renderGate(map, draft, a.flag("--allow-missing"));
for (const m of gate.messages) console.log(m);
if (!gate.ok) process.exit(1);

fs.mkdirSync(path.join(root, "out"), { recursive: true });
const extra = draft ? ["--scale=0.5", "--crf=28"] : [];
const done = [];
const failed = [];
const skipped = [];
for (const set of sets) {
  const out = `out/song-${song}-${set}${draft ? "-draft" : ""}.mp4`;
  if (a.flag("--new-only") && fs.existsSync(path.join(root, out))) {
    skipped.push(out);
    continue;
  }
  if (sets.length > 1) console.log(`\n── bộ chữ "${set}" (${done.length + failed.length + skipped.length + 1}/${sets.length}) ──`);
  const propsFile = path.join(root, "out", `.props-${song}-${set}.json`);
  fs.writeFileSync(propsFile, JSON.stringify({ script: map, set, options: { choreo: a.opt("--choreo") ?? choreoFor(song, set) }, debug: false }));
  const r = spawnSync("npx", ["remotion", "render", "song", out, `--props=${propsFile}`, ...extra], { cwd: root, stdio: "inherit" });
  fs.rmSync(propsFile, { force: true });
  // one set failing does not stop the others
  (r.status === 0 ? done : failed).push(out);
}
for (const o of done) console.log(`xong: ${o}`);
for (const o of skipped) console.log(`đã có, bỏ qua: ${o}`);
for (const o of failed) console.error(`LỖI khi render: ${o}`);
process.exit(failed.length ? 1 : 0);
