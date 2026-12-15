// One step from a source file to a video, for a format that has a prepare step (a song: from an mp3):
//   node scripts/make.mjs <format> <what the prepare step takes…> [--set <setId|a,b,c|all|auto>] [--final] [--new-only] [--concurrency <n>] [--json] [the format's own options]
// = the format's prepare script (it writes the script file), then scripts/render.mjs. Renders a draft unless --final.
// The prepare step, its arguments and options come from src/formats/<format>/cli.ts.
//   --json: both steps get --json; their events go through as they come (scripts/lib/events.mjs), each after a step
//           `prepare` / `render` with index 1|2 of 2; their own `done` lines are swallowed: the last line is make's `done`
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { expandSets, flagsOf, root, setIds } from "./lib/args.mjs";
import { emit, jsonMode } from "./lib/events.mjs";
import { FORMAT_CLIS, cliById } from "../src/formats/cli.ts";

const fail = (msg) => {
  if (jsonMode) {
    emit({ t: "problem", text: msg });
    emit({ t: "done", ok: false, files: [], failed: [], skipped: [] });
  } else console.error(msg);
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
  `usage: npm run make -- ${cli.id} ${prep.usage} [--set <bộ|a,b,c|all|auto>] [--final] [--new-only] [--concurrency <n>] [--json]${cli.flags.map((f) => ` [${f.name}${f.valued ? " <…>" : ""}]`).join("")}`,
  "  --set nhận một bộ, nhiều bộ cách nhau dấu phẩy (neon,chalk), all, none (chỉ thêm, không làm video), hoặc bỏ trống để dự án tự chọn",
  ...own.map((f) => `  ${f.name}: ${f.help}`),
  `Các bộ chữ: ${setIds().join(", ")}`,
].join("\n");
let a;
try {
  a = flagsOf(argv.slice(1), ["--set", "--concurrency", ...own.filter((f) => f.valued).map((f) => f.name)]);
} catch (e) {
  fail(`${e.message}\n${USAGE}`);
}
const known = new Set(["--set", "--final", "--new-only", "--concurrency", "--json", ...own.map((f) => f.name)]);
const unknown = argv.slice(1).filter((x) => x.startsWith("--") && !known.has(x));
if (unknown.length) fail(`không có tuỳ chọn ${unknown.join(", ")}\n${USAGE}`);
const scriptId = prep.scriptId(a.rest, a);
if (!scriptId) fail(USAGE);
// everything that can be wrong is checked before the slow steps
const set = a.opt("--set") ?? "auto";
try {
  if (set !== "auto" && set !== "none") expandSets(set, setIds());
} catch (e) {
  fail(e.message);
}
const missing = prep.files(a.rest, a).filter((f) => !fs.existsSync(f));
if (missing.length) fail(missing.map((f) => `không thấy file: ${f}`).join("\n"));
const concurrency = a.opt("--concurrency");
if (concurrency !== undefined && !/^[1-9]\d*$/.test(concurrency)) fail(`--concurrency cần một số nguyên từ 1 trở lên, không phải "${concurrency}"`);
const badFlags = cli.checkFlags?.(a) ?? [];
if (badFlags.length) fail(badFlags.join("\n"));

// the step running now: Ctrl+C / SIGTERM reach it, and make ends once it has cleaned up after itself
let child = null;
const onSignal = (signal) => {
  const code = signal === "SIGINT" ? 130 : 143;
  if (!child) process.exit(code);
  child.once("close", () => process.exit(code));
  child.kill(signal);
};
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

// the last `done` of the step that just ran (with --json)
let stepDone = null;
/** one step as a child process: its exit code; with --json its events go on, all but its `done` */
const node = (script, args) =>
  new Promise((resolve) => {
    stepDone = null;
    child = spawn(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(root, script), ...args, ...(jsonMode ? ["--json"] : [])], {
      stdio: jsonMode ? ["ignore", "pipe", "inherit"] : "inherit",
    });
    if (jsonMode)
      readline.createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", (line) => {
        let e = null;
        try {
          e = JSON.parse(line);
        } catch {
          // not an event: it still reaches the reader as a line of text
        }
        if (e?.t === "done") stepDone = e;
        else if (e?.t) process.stdout.write(line + "\n");
        else if (line.trim()) emit({ t: "log", text: line });
      });
    child.on("close", (code) => {
      child = null;
      resolve(code ?? 1);
    });
  });
const typed = (flags) => flags.flatMap((f) => (f.valued ? (a.opt(f.name) ? [f.name, a.opt(f.name)] : []) : a.flag(f.name) ? [f.name] : []));
const final = a.flag("--final");
/** the end: exit 0 when ok; with --json make's own `done` is the last line, with what the last step made */
const end = (ok) => {
  emit({ t: "done", ok, files: stepDone?.files ?? [], failed: stepDone?.failed ?? [], skipped: stepDone?.skipped ?? [] });
  process.stdout.write("", () => process.exit(ok ? 0 : 1));
};

if (!jsonMode) console.log(`\n── ${set === "none" ? "" : "1/2 "}chuẩn bị "${scriptId}" ──`);
emit({ t: "step", id: "prepare", label: `chuẩn bị "${scriptId}"`, index: 1, of: set === "none" ? 1 : 2 });
const prepared = (await node(prep.script, [...a.rest, ...typed(prep.flags)])) === 0 && stepDone?.ok !== false;
if (!prepared) {
  // the prepare step made no video
  stepDone = null;
  end(false);
} else if (set === "none") {
  // --set none: the script is made and no video
  end(true);
} else {
  if (!jsonMode) console.log(`\n── 2/2 render ${final ? "bản 1080p" : "bản nháp"} với bộ chữ: ${set === "auto" ? "tự chọn" : set} ──`);
  emit({ t: "step", id: "render", label: final ? "làm bản đẹp (1080p)" : "làm bản nháp", index: 2, of: 2 });
  const code = await node("scripts/render.mjs", [
    cli.id, scriptId, "--set", set, ...typed(cli.flags),
    ...(final ? [] : ["--draft"]),
    ...(a.flag("--new-only") ? ["--new-only"] : []),
    ...(concurrency !== undefined ? ["--concurrency", concurrency] : []),
  ]);
  end(code === 0 && stepDone?.ok !== false);
}
