// The log of renders (da-render.jsonl) follows what the user deletes on the page: the entries of a deleted video or
// compilation go, and the log is committed and pushed as after a render (skipped on a trial instance). A log that
// cannot be written or sent never makes the deletion fail; one not sent goes out with the next render or deletion.
import { execFile } from "node:child_process";
import path from "node:path";
import { root } from "../../scripts/lib/args.mjs";
import { removeRenders, type RenderEntry } from "../../scripts/lib/renderlog.mjs";
import { readJson, writeJson } from "./store.ts";
import { writing } from "./updating.ts";

// The lines taken out, kept on this machine: git merges the log by keeping both sides (merge=union), so a line taken
// out here comes back when another machine wrote next to it before this was sent. Taken out again at the next start
// (an update ends with one). A line holds its own time, so the same one never comes from a new render.
const FILE = "removed-renders.json";
const KEEP = 1000;

// one at a time: two commits at once would fight over git's lock
let last: Promise<void> = Promise.resolve();

const share = (what: string) =>
  new Promise<void>((resolve) => {
    execFile(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(root, "scripts/share-log.mjs"), what], { cwd: root, windowsHide: true }, (err, _out, stderr) => {
      if (err) console.error(stderr || String(err));
      resolve();
    });
  });

export function forgetRenders(gone: (e: RenderEntry, line: string) => boolean, what: string): void {
  try {
    const out = removeRenders(gone);
    if (!out.length) return;
    writeJson(FILE, [...new Set([...readJson<string[]>(FILE, []), ...out])].slice(-KEEP));
  } catch (err) {
    console.error("render log:", err);
    return;
  }
  // counted as a write, so that an update waits for the commit
  last = last.then(() => writing(() => share(`remove ${what}`))).catch((err) => console.error("render log:", err));
}

// not at once: an update that was stopped half-way is put right first
setTimeout(() => {
  const lines = new Set(readJson<string[]>(FILE, []));
  if (lines.size) void writing(() => forgetRenders((_e, line) => lines.has(line), "entries again")).catch((err) => console.error("render log:", err));
}, 5000).unref();
