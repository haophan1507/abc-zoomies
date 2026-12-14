// Render a video of any format:
//   node scripts/render.mjs <format> <script> [--set <setId|a,b,c|all|auto>] [--draft] [--new-only] [the format's own options]
//   <script> = a name in the format's script folder, or the path of a .json file
//   several letter sets render one after another; --new-only skips the ones whose video already exists
//   full:  out/<format>-<script>-<set>.mp4
//   draft: out/<format>-<script>-<set>-draft.mp4  at half scale, crf 28
// What a format checks before a render, its own options and the set it picks for `auto` come from src/formats/<format>/cli.ts.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expandSets, flagsOf, resolveScript, root, setIds, setInfos } from "./lib/args.mjs";
import { FORMAT_CLIS, cliById, parseScript } from "../src/formats/cli.ts";

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const argv = process.argv.slice(2);
const usage = (cli) =>
  [
    `usage: npm run render -- <${FORMAT_CLIS.map((c) => c.id).join("|")}> <kịch bản> [--set <bộ|a,b,c|all|auto>] [--draft] [--new-only]${cli ? cli.flags.map((f) => ` [${f.name}${f.valued ? " <…>" : ""}]`).join("") : ""}`,
    ...(cli ? cli.flags.map((f) => `  ${f.name}: ${f.help}`) : []),
  ].join("\n");

const formatId = argv[0] && !argv[0].startsWith("--") ? argv[0] : null;
if (!formatId) fail(usage(null));
let cli;
try {
  cli = cliById(formatId);
} catch (e) {
  fail(e.message);
}
let a;
try {
  a = flagsOf(argv.slice(1), ["--set", ...cli.flags.filter((f) => f.valued).map((f) => f.name)]);
} catch (e) {
  fail(`${e.message}\n${usage(cli)}`);
}
const known = new Set(["--set", "--draft", "--new-only", ...cli.flags.map((f) => f.name)]);
const unknown = argv.slice(1).filter((x) => x.startsWith("--") && !known.has(x));
if (unknown.length) fail(`không có tuỳ chọn ${unknown.join(", ")}\n${usage(cli)}`);
const [name, ...stray] = a.rest;
if (!name) fail(usage(cli));
// nothing typed is dropped in silence: the letter set goes in --set
if (stray.length) fail(`không hiểu "${stray.join(" ")}": bộ chữ ghi sau --set, ví dụ --set ${stray[0]}\n${usage(cli)}`);
const badFlags = cli.checkFlags?.(a) ?? [];
if (badFlags.length) fail(badFlags.join("\n"));
const draft = a.flag("--draft");

// everything that can be wrong is checked before the slow steps
let scriptId, script, sets;
const setArg = a.opt("--set") ?? "auto";
try {
  ({ scriptId, script } = resolveScript(cli, name));
  script = parseScript(cli, script);
  if (setArg !== "auto") sets = expandSets(setArg, setIds());
} catch (e) {
  fail(e.message);
}
const infos = await setInfos();
if (!sets) {
  sets = [cli.pickSet(script, infos, scriptId)];
  console.log(`bộ chữ tự chọn: ${sets[0]}`);
}
// a message about the script itself is the same for every set: say it once
const said = new Set();
const gates = sets.map((set) => cli.gate({ script, scriptId, set: infos.find((s) => s.id === set), draft, flags: a }));
for (const g of gates) for (const m of g.messages) if (!said.has(m)) (said.add(m), console.log(m));
if (gates.some((g) => !g.ok)) process.exit(1);

fs.mkdirSync(path.join(root, "out"), { recursive: true });
const extra = draft ? ["--scale=0.5", "--crf=28"] : [];
const done = [];
const failed = [];
const skipped = [];
for (const set of sets) {
  const out = `out/${cli.id}-${scriptId}-${set}${draft ? "-draft" : ""}.mp4`;
  if (a.flag("--new-only") && fs.existsSync(path.join(root, out))) {
    skipped.push(out);
    continue;
  }
  if (sets.length > 1) console.log(`\n── bộ chữ "${set}" (${done.length + failed.length + skipped.length + 1}/${sets.length}) ──`);
  const propsFile = path.join(root, "out", `.props-${cli.id}-${scriptId}-${set}.json`);
  fs.writeFileSync(propsFile, JSON.stringify({ script, set, options: cli.defaultOptions(scriptId, set, a), debug: false }));
  const r = spawnSync("npx", ["remotion", "render", cli.id, out, `--props=${propsFile}`, ...extra], { cwd: root, stdio: "inherit" });
  fs.rmSync(propsFile, { force: true });
  // one set failing does not stop the others
  (r.status === 0 ? done : failed).push(out);
}
for (const o of done) console.log(`xong: ${o}`);
for (const o of skipped) console.log(`đã có, bỏ qua: ${o}`);
for (const o of failed) console.error(`LỖI khi render: ${o}`);
process.exit(failed.length ? 1 : 0);
