// Render a song video: node scripts/render-song.mjs <songId> <setId> [--choreo <id>] [--draft] [--allow-missing]
//   full:  out/<songId>-<setId>.mp4        (refused while the song map misses a letter A–Z)
//   draft: out/<songId>-<setId>-draft.mp4  at half scale, crf 28
// Any song goes with any letter set: the map, set and choreography are passed to the `Song` composition as props.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs, root, setIds } from "./lib/song-args.mjs";
import { renderGate } from "../src/songtools/check.ts";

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
const [song, set] = a.rest;
if (!song || !set) fail("usage: node scripts/render-song.mjs <songId> <setId> [--choreo <id>] [--draft] [--allow-missing]");
if (!setIds().includes(set)) fail(`không có bộ chữ "${set}". Các bộ đang có: ${setIds().join(", ")}`);
const mapFile = path.join(root, "src/songs", `${song}.json`);
if (!fs.existsSync(mapFile)) fail(`chưa có bản đồ ${path.relative(root, mapFile)} — chạy: npm run song -- <file.mp3> --id ${song}`);
const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const gate = renderGate(map, draft, a.flag("--allow-missing"));
for (const m of gate.messages) console.log(m);
if (!gate.ok) process.exit(1);

fs.mkdirSync(path.join(root, "out"), { recursive: true });
const propsFile = path.join(root, "out", `.props-${song}-${set}.json`);
fs.writeFileSync(propsFile, JSON.stringify({ map, set, choreo: a.opt("--choreo") ?? "mix", showCues: false }));
const out = `out/${song}-${set}${draft ? "-draft" : ""}.mp4`;
const extra = draft ? ["--scale=0.5", "--crf=28"] : [];
const r = spawnSync("npx", ["remotion", "render", "Song", out, `--props=${propsFile}`, ...extra], { cwd: root, stdio: "inherit" });
fs.rmSync(propsFile, { force: true });
if (r.status === 0) console.log(`xong: ${out}`);
process.exit(r.status ?? 1);
