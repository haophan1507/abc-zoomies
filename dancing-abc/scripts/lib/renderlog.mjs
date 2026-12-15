// The log of every successful render of this machine: out/da-render.json, next to the videos (not in git).
// One JSON object { version, entries: [...] }, newest entry last, pretty-printed. Written by scripts/render.mjs
// when a video is done (drafts and full renders, from the app or the command line: `make` renders through it too);
// a script that makes another kind of video (a compilation) calls appendRender with kind "compilation".
// Writing never makes a render fail: appendRender returns a note to show instead of throwing.
// A file that cannot be read as a log is kept aside under another name and a new log is started.
// Entries are never removed (a deleted video keeps its entry; the app's page says "file không còn").
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { root } from "./args.mjs";
import { writeAtomic } from "./files.mjs";

export const LOG_VERSION = 1;
export const logFile = () => path.join(root, "out", "da-render.json");

const stamp = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

/**
 * The log's entries (newest last). A missing file is an empty log. A file that is not a log (broken JSON, another
 * shape) is renamed to da-render.hong-<time>.json and an empty log is returned: `keptAside` = that file's name.
 */
export const readLog = () => {
  const file = logFile();
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (err) {
    if (err?.code === "ENOENT") return { entries: [] };
    throw err;
  }
  try {
    const v = JSON.parse(text);
    if (v && typeof v === "object" && Array.isArray(v.entries))
      return { entries: v.entries.filter((e) => e && typeof e === "object") };
  } catch {
    // not JSON: kept aside below
  }
  const aside = path.join(path.dirname(file), `da-render.hong-${stamp()}.json`);
  fs.renameSync(file, aside);
  return { entries: [], keptAside: path.basename(aside) };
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
 * One successful render added at the end of the log, written atomically. null = written; otherwise a line (Vietnamese)
 * for the job's notes: the render itself stays a success. A log made read-only is left as it is.
 */
export const appendRender = (entry) => {
  const file = logFile();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file)) fs.accessSync(file, fs.constants.W_OK);
    const { entries, keptAside } = readLog();
    entries.push({ at: new Date().toISOString(), ...entry });
    writeAtomic(
      file,
      JSON.stringify({ version: LOG_VERSION, entries }, null, 2) + "\n",
    );
    return keptAside
      ? `Sổ các lần render cũ đọc không được nên đã được giữ lại thành file ${keptAside} trong thư mục out; sổ mới bắt đầu từ lần render này.`
      : null;
  } catch (err) {
    return `Video đã xong, nhưng không ghi được vào sổ các lần render (${path.basename(file)}): ${err instanceof Error ? err.message : String(err)}`;
  }
};
