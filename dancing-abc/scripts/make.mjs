// One step from a source file to a video, for a format that has a prepare step (a song: from an mp3):
//   node scripts/make.mjs <format> <what the prepare step takes…> [--set <setId|a,b,c|all|auto>] [--final] [--new-only] [the format's own options]
// = the format's prepare script (it writes the script file), then scripts/render.mjs. Renders a draft unless --final.
// The prepare step, its arguments and options come from src/formats/<format>/cli.ts.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expandSets, flagsOf, root, setIds } from "./lib/args.mjs";
import { FORMAT_CLIS, cliById } from "../src/formats/cli.ts";

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const argv = process.argv.slice(2);
const formatId = argv[0] && !argv[0].startsWith("--") ? argv[0] : null;
if (!formatId) fail(`usage: npm run make -- <${FORMAT_CLIS.filter((c) => c.prepare).map((c) => c.id).join("|")}> …`);
let cli;
try {
  cli = cliById(formatId);
} catch (e) {
  fail(e.message);
}
if (!cli.prepare) fail(`dạng "${cli.id}" không có bước chuẩn bị: dùng npm run render -- ${cli.id} <kịch bản>`);
const prep = cli.prepare;
const own = [...prep.flags, ...cli.flags];
const USAGE = [
  `usage: npm run make -- ${cli.id} ${prep.usage} [--set <bộ|a,b,c|all|auto>] [--final] [--new-only]${cli.flags.map((f) => ` [${f.name}${f.valued ? " <…>" : ""}]`).join("")}`,
  "  --set nhận một bộ, nhiều bộ cách nhau dấu phẩy (neon,chalk), all, hoặc bỏ trống để dự án tự chọn",
  ...own.map((f) => `  ${f.name}: ${f.help}`),
  `Các bộ chữ: ${setIds().join(", ")}`,
].join("\n");
let a;
try {
  a = flagsOf(argv.slice(1), ["--set", ...own.filter((f) => f.valued).map((f) => f.name)]);
} catch (e) {
  fail(`${e.message}\n${USAGE}`);
}
const known = new Set(["--set", "--final", "--new-only", ...own.map((f) => f.name)]);
const unknown = argv.slice(1).filter((x) => x.startsWith("--") && !known.has(x));
if (unknown.length) fail(`không có tuỳ chọn ${unknown.join(", ")}\n${USAGE}`);
const scriptId = prep.scriptId(a.rest, a);
if (!scriptId) fail(USAGE);
// everything that can be wrong is checked before the slow steps
const set = a.opt("--set") ?? "auto";
try {
  if (set !== "auto") expandSets(set, setIds());
} catch (e) {
  fail(e.message);
}
const missing = prep.files(a.rest, a).filter((f) => !fs.existsSync(f));
if (missing.length) fail(missing.map((f) => `không thấy file: ${f}`).join("\n"));
const badFlags = cli.checkFlags?.(a) ?? [];
if (badFlags.length) fail(badFlags.join("\n"));

const node = (script, args) => spawnSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(root, script), ...args], { stdio: "inherit" }).status ?? 1;
const typed = (flags) => flags.flatMap((f) => (f.valued ? (a.opt(f.name) ? [f.name, a.opt(f.name)] : []) : a.flag(f.name) ? [f.name] : []));

console.log(`\n── 1/2 chuẩn bị "${scriptId}" ──`);
if (node(prep.script, [...a.rest, ...typed(prep.flags)]) !== 0) process.exit(1);
console.log(`\n── 2/2 render ${a.flag("--final") ? "bản 1080p" : "bản nháp"} với bộ chữ: ${set === "auto" ? "tự chọn" : set} ──`);
process.exit(node("scripts/render.mjs", [cli.id, scriptId, "--set", set, ...typed(cli.flags), ...(a.flag("--final") ? [] : ["--draft"]), ...(a.flag("--new-only") ? ["--new-only"] : [])]));
