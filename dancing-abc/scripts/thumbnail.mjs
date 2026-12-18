// The YouTube thumbnail of a video, alone (a 1080p render makes it by itself):
//   node scripts/thumbnail.mjs <format> <script> [--set <setId|a,b,c|all>] [--json] [the format's own options]
//   out/<format>-<script>-<set>.jpg, 3840x2160
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { expandSets, flagsOf, resolveScript, root, setIds, setInfos, withMix } from "./lib/args.mjs";
import { emit, jsonMode, say } from "./lib/events.mjs";
import { retryHeld } from "./lib/files.mjs";
import { makeThumbnail, thumbnailOf } from "./lib/thumbnail.mjs";
import { writeWordIndex } from "./lib/words.mjs";
import { cliById, parseScript } from "../src/formats/cli.ts";

let bundleDir = null;
const removeBundle = () => {
  try {
    if (bundleDir) retryHeld(() => fs.rmSync(bundleDir, { recursive: true, force: true }));
  } catch {
    // still held (Windows): the app removes it once it is a day old
  }
  bundleDir = null;
};
for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]]) {
  process.on(signal, () => {
    removeBundle();
    process.exit(code);
  });
}

const files = [];
const failed = [];
try {
  const argv = process.argv.slice(2);
  const [formatId, ...typed] = argv;
  if (!formatId || formatId.startsWith("--")) throw new Error("cách dùng: npm run thumbnail -- <dạng> <kịch bản> [--set <bộ|a,b,c|all>]");
  const cli = cliById(formatId);
  if (!cli.thumbnail) throw new Error(`dạng "${cli.id}" không có mẫu ảnh bìa`);
  const a = flagsOf(typed, ["--set", ...cli.flags.filter((f) => f.valued).map((f) => f.name)]);
  const known = ["--set", "--json", ...cli.flags.map((f) => f.name)];
  const unknown = typed.filter((x) => x.startsWith("--") && !known.includes(x));
  if (unknown.length) throw new Error(`không có tuỳ chọn ${unknown.join(", ")}`);
  if (a.rest.length !== 1) throw new Error("cần đúng một kịch bản; bộ chữ ghi sau --set");
  const bad = cli.checkFlags?.(a) ?? [];
  if (bad.length) throw new Error(bad.join("\n"));
  const found = resolveScript(cli, a.rest[0]);
  const script = parseScript(cli, found.script);
  const infos = await setInfos();
  const sets = a.opt("--set") ? expandSets(a.opt("--set"), setIds()) : [cli.pickSet(script, infos, found.scriptId)];

  emit({ t: "step", id: "bundle", label: "đóng gói" });
  fs.mkdirSync(path.join(root, "out"), { recursive: true });
  writeWordIndex();
  const serveUrl = await bundle({
    entryPoint: path.join(root, "src", "index.ts"),
    rootDir: root,
    rspack: true,
    symlinkPublicDir: true,
    onDirectoryCreated: (dir) => {
      bundleDir = dir;
      emit({ t: "temp", path: dir });
    },
    onProgress: (p) => emit({ t: "progress", pct: p / 100 }),
  });
  for (const [k, set] of sets.entries()) {
    emit({ t: "step", id: "thumbnail", label: "làm ảnh bìa", part: k + 1, parts: sets.length });
    emit({ t: "temp", path: thumbnailOf(cli.id, found.scriptId, set, true) });
    try {
      const options = cli.defaultOptions(found.scriptId, set, withMix(a, set, infos));
      const out = await makeThumbnail({ serveUrl, cli, scriptId: found.scriptId, script, set, options });
      files.push(out);
      say(`xong: ${out}`);
    } catch (e) {
      // one set failing does not stop the others
      failed.push(thumbnailOf(cli.id, found.scriptId, set));
      const text = `bộ chữ "${set}": ${e instanceof Error ? e.message : String(e)}`;
      if (jsonMode) emit({ t: "problem", text });
      else console.error(text);
    }
  }
} catch (e) {
  const text = e instanceof Error ? e.message : String(e);
  if (jsonMode) emit({ t: "problem", text });
  else console.error(text);
  failed.push("");
} finally {
  removeBundle();
}
emit({ t: "done", ok: !failed.length, files, failed: failed.filter(Boolean), skipped: [] });
process.stdout.write("", () => process.exit(failed.length ? 1 : 0));
