// The log of every successful render. This machine's own is renders.jsonl in its data folder (app/data/, not in git): one
// JSON object per line, written by scripts/render.mjs when a video is done (drafts and full renders, from the app or the
// command line) and by scripts/join.mjs (kind "compilation"). The app sends what is new to the shared book of videos, a
// Google Sheet (app/server/ledger.ts). da-render.jsonl in the project folder is the log of before, when it was shared
// through git: still read, never written.
// Writing never makes a render fail: appendRender returns a note to show instead of throwing.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { root } from "./args.mjs";
import { dataDir } from "./machine.mjs";

export const logFile = () => path.join(dataDir, "renders.jsonl");
const sharedBefore = () => path.join(root, "da-render.jsonl");
const read = (file) => {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (err) {
    if (err?.code === "ENOENT") return "";
    throw err;
  }
};

/** Every entry, oldest first; `mine` = rendered on this machine since the log is its own. A line that is not an entry is skipped. */
export const readLog = () => {
  const entries = [];
  for (const [file, mine] of [[sharedBefore(), false], [logFile(), true]]) {
    for (const line of read(file).split("\n")) {
      if (!line.trim()) continue;
      try {
        const e = JSON.parse(line);
        if (e && typeof e === "object" && !Array.isArray(e)) entries.push({ ...e, mine });
      } catch {
        // a line a hand edit or a merge broke: skipped
      }
    }
  }
  entries.sort((x, y) => String(x.at ?? "").localeCompare(String(y.at ?? "")));
  return { entries };
};

/** the commit the code was at (short hash, "+" when files were changed since); null without git */
export const codeCommit = () => {
  const git = (args) =>
    spawnSync("git", args, {
      cwd: root,
      encoding: "utf8",
      windowsHide: true,
      timeout: 5000,
    });
  const head = git(["rev-parse", "--short", "HEAD"]);
  if (head.status !== 0 || !head.stdout.trim()) return null;
  const dirty = git(["status", "--porcelain", "--untracked-files=no"]);
  return `${head.stdout.trim()}${dirty.status === 0 && dirty.stdout.trim() ? "+" : ""}`;
};

const kebab = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const short = (v) => {
  if (typeof v === "boolean") return v ? "bật" : "tắt";
  if (v === null || v === undefined) return "—";
  if (typeof v === "string" || typeof v === "number") return String(v);
  const s = JSON.stringify(v);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
};

/**
 * The options as short readable chips, from the format's contract (FormatCli.flags): whatever keys `options` has.
 * An option `fooBar` is described by the flag `--foo-bar` (or `--fooBar`): its label names it, its choices' labels
 * name a value. An option of several parts (an object) gives a chip for each part, a part's value named by the same
 * choices. A switch typed for the render that is not among the options (--allow-missing) gets a chip too.
 * Each chip: key = the option (or flag), name = its label, value = the raw value as text, text = what the page shows.
 */
export const readableOptions = (cli, options, typed = {}) => {
  const flags = cli?.flags ?? [];
  const flagOf = (k) =>
    flags.find((f) => f.name === `--${kebab(k)}` || f.name === `--${k}`);
  const valueText = (f, v) =>
    f?.choices?.find((c) => c.value === String(v))?.label ?? short(v);
  const chips = [];
  const used = new Set();
  for (const [k, v] of Object.entries(options ?? {})) {
    const f = flagOf(k);
    if (f) used.add(f.name);
    const name = f?.label ?? k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [sub, sv] of Object.entries(v))
        chips.push({
          key: `${k}.${sub}`,
          name: `${name} › ${sub}`,
          value: short(sv),
          text: `${name} › ${sub}: ${valueText(f, sv)}`,
        });
    } else
      chips.push({
        key: k,
        name,
        value: short(v),
        text: `${name}: ${valueText(f, v)}`,
      });
  }
  for (const [name, v] of Object.entries(typed)) {
    if (used.has(name)) continue;
    const f = flags.find((x) => x.name === name);
    const label = f?.label ?? name;
    chips.push({
      key: name,
      name: label,
      value: short(v),
      text: v === true ? label : `${label}: ${valueText(f, v)}`,
    });
  }
  return chips;
};

/**
 * One successful render added to this machine's log (one line). null = written; otherwise a line (Vietnamese) for the
 * job's notes: the render itself stays a success.
 */
export const appendRender = (entry) => {
  const file = logFile();
  try {
    const before = read(file);
    fs.appendFileSync(file, (before && !before.endsWith("\n") ? "\n" : "") + JSON.stringify({ at: new Date().toISOString(), os: process.platform, ...entry }) + "\n");
    return null;
  } catch (err) {
    return `Video đã xong, nhưng không ghi được vào sổ các lần render (${path.basename(file)}): ${err instanceof Error ? err.message : String(err)}`;
  }
};
