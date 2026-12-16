// The log of every successful render, shared by every machine: da-render.jsonl in the project folder, IN GIT.
// One JSON object per line (JSON Lines), so that two machines adding entries merge without a conflict
// (.gitattributes: merge=union); readers sort by `at`. Written by scripts/render.mjs when a video is done (drafts
// and full renders, from the app or the command line); a script that makes another kind of video (a compilation)
// calls appendRender with kind "compilation". After each entry the file is committed alone and pushed (shareLog);
// a push that does not go through is left for the next render or the next update of the app.
// Writing never makes a render fail: appendRender returns a note to show instead of throwing.
// The repository is public: an entry holds nothing private (no machine name, no absolute path).
// Entries go only when the user deletes their video in the app (removeRenders, from app/server/renderlogWrite.ts), and
// that is shared too: they go on every machine. A file merely missing on a machine keeps its entry ("file không còn").
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { root } from "./args.mjs";
import { writeAtomic } from "./files.mjs";

export const LOG_VERSION = 2;
export const LOG_NAME = "da-render.jsonl";
export const logFile = () => path.join(root, LOG_NAME);
/** where the log was before it was shared (one JSON object, this machine only): taken into the shared log once */
const oldFile = () => path.join(root, "out", "da-render.json");

/** The log's entries, oldest first. A missing file is an empty log; a line that is not an entry is skipped. */
export const readLog = () => {
  let text;
  try {
    text = fs.readFileSync(logFile(), "utf8");
  } catch (err) {
    if (err?.code === "ENOENT") return { entries: [] };
    throw err;
  }
  const entries = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line);
      if (e && typeof e === "object" && !Array.isArray(e)) entries.push(e);
    } catch {
      // a line a hand edit or a merge broke: skipped
    }
  }
  entries.sort((x, y) => String(x.at ?? "").localeCompare(String(y.at ?? "")));
  return { entries };
};

const git = (args, timeout = 5000) => spawnSync("git", args, { cwd: root, encoding: "utf8", windowsHide: true, timeout });

/**
 * The log committed alone and pushed, so every machine has it after its next update. Never throws and never pulls
 * (new code must come through the app's own update): when the push is refused the commit stays here and goes out
 * later. Skipped on a trial instance (ABC_DATA), with ABC_LOG_SHARE=0, off the main branch and without a remote.
 * null = shared or skipped; otherwise a line (Vietnamese) for the job's notes.
 */
export const shareLog = (what = "") => {
  try {
    if (process.env.ABC_DATA || process.env.ABC_LOG_SHARE === "0") return null;
    if (git(["rev-parse", "--abbrev-ref", "HEAD"]).stdout?.trim() !== "main") return null;
    if (git(["remote", "get-url", "origin"]).status !== 0) return null;
    git(["add", "--", LOG_NAME]);
    git(["-c", "user.name=ABC (sổ render)", "-c", "user.email=render-log@abc.invalid", "commit", "-q", "--only", "-m", `render log: ${what}`.trim(), "--", LOG_NAME]);
    const pushed = git(["push", "-q", "origin", "HEAD:main"], 60000);
    return pushed.status === 0 ? null : "Sổ render đã ghi trên máy này nhưng chưa gửi lên mạng được. Bấm \"Cập nhật ứng dụng\" rồi render lần sau, sổ sẽ tự gửi lại.";
  } catch {
    return null;
  }
};

/**
 * The entries `gone` says yes to, taken out of the log; every other line stays as it is, an unreadable one included.
 * `gone` gets the entry and its line. Returns the lines that went. Not shared here: the caller runs scripts/share-log.mjs.
 */
export const removeRenders = (gone) => {
  let text;
  try {
    text = fs.readFileSync(logFile(), "utf8");
  } catch (err) {
    if (err?.code === "ENOENT") return [];
    throw err;
  }
  const out = [];
  const kept = text.split("\n").filter((line) => {
    try {
      const e = JSON.parse(line);
      if (!e || typeof e !== "object" || Array.isArray(e) || !gone(e, line.trim())) return true;
      out.push(line.trim());
      return false;
    } catch {
      return true;
    }
  });
  if (out.length) writeAtomic(logFile(), kept.join("\n"));
  return out;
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
 * One successful render added to the log (one line), then shared (shareLog). null = written and shared; otherwise a
 * line (Vietnamese) for the job's notes: the render itself stays a success.
 */
export const appendRender = (entry) => {
  const file = logFile();
  try {
    const lines = [];
    const old = oldFile();
    if (fs.existsSync(old)) {
      // this machine's earlier log, from before the log was shared
      try {
        for (const e of JSON.parse(fs.readFileSync(old, "utf8")).entries ?? []) if (e && typeof e === "object") lines.push(JSON.stringify(e));
      } catch {
        // unreadable: left behind
      }
      fs.renameSync(old, path.join(path.dirname(old), "da-render.da-chuyen.json"));
    }
    lines.push(JSON.stringify({ at: new Date().toISOString(), os: process.platform, ...entry }));
    const before = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    fs.appendFileSync(file, (before && !before.endsWith("\n") ? "\n" : "") + lines.join("\n") + "\n");
  } catch (err) {
    return `Video đã xong, nhưng không ghi được vào sổ các lần render (${path.basename(file)}): ${err instanceof Error ? err.message : String(err)}`;
  }
  return shareLog([entry.kind, entry.script, entry.set].filter(Boolean).join(" "));
};
