// One step from a song file to a video:
//   node scripts/make-song.mjs <file.mp3> --set <setId|a,b,c|all> [--lyrics <lyrics.txt>] [--id <songId>] [--choreo <id>] [--final] [--force] [--allow-missing] [--new-only] [--allow-similar]
// = npm run song (import: loudness, tempo, words, song map + report), then npm run render:song.
// A --final render too close to a recent video (recipes.json) is refused unless --allow-similar.
// Renders a draft unless --final. An existing song map is kept (hand edits survive) unless --force.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expandSets, parseArgs, root, setIds, songIdOf } from "./lib/song-args.mjs";

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const USAGE = "usage: npm run make -- <file.mp3> [--set <setId>] [--lyrics <lyrics.txt>] [--id <songId>] [--choreo <id>] [--final] [--force] [--allow-missing] [--new-only] [--allow-similar]\n  --set nhận một bộ, nhiều bộ cách nhau dấu phẩy (neon,chalk), all, hoặc bỏ trống để dự án tự chọn";
let a;
try {
  a = parseArgs(process.argv.slice(2), ["--set", "--lyrics", "--id", "--choreo"]);
} catch (e) {
  fail(`${e.message}\n${USAGE}`);
}
const [src] = a.rest;
// no --set: the project picks the set that suits the song
const set = a.opt("--set") ?? "auto";
if (!src) fail(`${USAGE}\nCác bộ chữ: ${setIds().join(", ")}`);
// everything that can be wrong is checked before the slow steps
try {
  if (set !== "auto") expandSets(set, setIds());
} catch (e) {
  fail(e.message);
}
if (!fs.existsSync(src)) fail(`không thấy file nhạc: ${src}`);
if (a.opt("--lyrics") && !fs.existsSync(a.opt("--lyrics"))) fail(`không thấy file lời: ${a.opt("--lyrics")}`);
const id = songIdOf(src, a.opt("--id"));
if (!id) fail("tên file không có chữ/số Latin: thêm --id <songId>");

const node = (script, args) => spawnSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(root, "scripts", script), ...args], { stdio: "inherit" }).status ?? 1;
const pass = (name) => (a.opt(name) ? [name, a.opt(name)] : []);
const on = (name) => (a.flag(name) ? [name] : []);

console.log(`\n── 1/2 nhập bài "${id}" ──`);
if (node("song.mjs", [src, "--id", id, ...pass("--lyrics"), ...on("--force")]) !== 0) process.exit(1);
console.log(`\n── 2/2 render ${a.flag("--final") ? "bản 1080p" : "bản nháp"} với bộ chữ: ${set === "auto" ? "tự chọn" : set} ──`);
process.exit(node("render-song.mjs", [id, set, ...pass("--choreo"), ...(a.flag("--final") ? [] : ["--draft"]), ...on("--allow-missing"), ...on("--new-only"), ...on("--allow-similar")]));
