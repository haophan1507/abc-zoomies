// What differs, in the files git tracks, from the version the app was last updated to, sorted by what an update
// does with it (update.ts):
// - scripts of a format the user changed in the app (the script file, and the files a format says belong to it:
//   FormatCli.scriptFiles, a song's sound and lyrics): kept aside and put back together when the update touches them;
// - files that are made again anyway (package-lock.json, rewritten by `npm install` on another system) and files that
//   differ only in line endings: brought back as they were, without asking, when the update touches them;
// - everything else ("code"): the update asks before dropping it, and keeps a patch of it first.
// Paths are from the top of the repository, as git prints them; git is always called with an array of arguments, and
// long lists of paths go through its standard input.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { FORMAT_CLIS } from "../../src/formats/cli.ts";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { SCRIPT_ID, scriptFile, scriptIds, type Cli } from "./catalog.ts";

const root = path.resolve(import.meta.dirname, "..", "..");

export type Out = { ok: boolean; out: Buffer; err: string; timedOut: boolean };

// Changed file modes are not changes, on any system (a project copied from a Mac keeps the Mac's modes). Paths are
// never patterns. git never waits for a password: with none at hand it fails at once.
// The app's own reads (git status of the Settings page, open in another tab) never take git's index lock
// (GIT_OPTIONAL_LOCKS=0), so they cannot make a step of the update fail; a lock another program holds a moment is
// waited for (up to 10 seconds) and the command runs once more.
export async function git(args: string[], opts: { timeout?: number; input?: string } = {}): Promise<Out> {
  const r = await gitOnce(args, opts);
  const lock = /Unable to create '([^']+\.lock)': File exists/.exec(r.err)?.[1];
  if (r.ok || !lock) return r;
  const file = path.resolve(root, lock);
  for (let i = 0; i < 40 && fs.existsSync(file); i++) await new Promise((w) => setTimeout(w, 250));
  return fs.existsSync(file) ? r : gitOnce(args, opts);
}

function gitOnce(args: string[], opts: { timeout?: number; input?: string }): Promise<Out> {
  return new Promise((resolve) => {
    const child = execFile(
      "git",
      ["--literal-pathspecs", "-c", "core.filemode=false", ...args],
      {
        cwd: root,
        encoding: "buffer",
        timeout: opts.timeout ?? 30_000,
        windowsHide: true,
        maxBuffer: 256 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" },
      },
      (err, stdout, stderr) =>
        resolve({ ok: !err, out: stdout, err: stderr.toString(), timedOut: Boolean(err && "killed" in err && err.killed) }),
    );
    child.stdin?.on("error", () => {});
    child.stdin?.end(opts.input ?? "");
  });
}

const text = (r: Out) => r.out.toString().trim();

// What git prints when the network failed, and when the server refused this machine (fetch, pull, push).
export const GIT_NETWORK =
  /Could not resolve|unable to access|Failed to connect|Couldn't connect|Connection (?:timed out|refused|reset|closed)|Operation timed out|timed out|Network is unreachable|No route to host|early EOF|unexpected disconnect|the remote end hung up|SSL|TLS|proxy/i;
export const GIT_DENIED = /Authentication failed|Permission denied|could not read Username|could not read Password|terminal prompts disabled|Repository not found|returned error: 40[13]/i;

let topDir: string | null = null;
export async function top(): Promise<string> {
  if (topDir) return topDir;
  const r = await git(["rev-parse", "--show-toplevel"]);
  if (!r.ok) throw new Error(r.err);
  return (topDir = text(r));
}

// git from the top of the repository, so the paths it prints can be given back to it.
export async function topGit(args: string[], opts?: { timeout?: number; input?: string }): Promise<Out> {
  return git(["-C", await top(), ...args], opts);
}

export const fromTop = async (file: string) => path.relative(await top(), file).split(path.sep).join("/");
export const onDisk = async (p: string) => path.join(await top(), ...p.split("/"));

// A list of paths for `--pathspec-from-file=- --pathspec-file-nul`: no command line gets too long (Windows has a limit).
const nul = (paths: string[]) => paths.join("\0");

export async function rev(name: string): Promise<string | null> {
  const r = await git(["rev-parse", "-q", "--verify", `${name}^{commit}`]);
  return r.ok ? text(r) : null;
}

export async function inRev(revision: string, p: string): Promise<boolean> {
  return (await topGit(["cat-file", "-e", `${revision}:${p}`])).ok;
}

// The file on disk is the one in the last version but for its line endings.
async function onlyLineEndings(p: string): Promise<boolean> {
  const head = await topGit(["cat-file", "blob", `HEAD:${p}`]);
  if (!head.ok) return false;
  let disk: Buffer;
  try {
    disk = fs.readFileSync(await onDisk(p));
  } catch {
    return false;
  }
  const plain = (b: Buffer) => b.toString("latin1").replace(/\r\n/g, "\n");
  return plain(disk) === plain(head.out);
}

// --- what belongs to a script ---

// A script's files from the top: the script file, and its other files and folders (a folder ends in "/").
export type Material = { cli: Cli; id: string; file: string; parts: string[] };

async function materialOf(cli: Cli, id: string): Promise<Material> {
  const parts = await Promise.all(
    (cli.scriptFiles?.(id) ?? []).map(async (p) => (await fromTop(path.join(root, p))) + (/[\\/]$/.test(p) ? "/" : "")),
  );
  return { cli, id, file: await fromTop(scriptFile(cli, id)), parts };
}

export const pathsOf = (m: Pick<Material, "file" | "parts">) => [m.file, ...m.parts.map((p) => p.replace(/\/$/, ""))];
const holds = (m: Material, p: string) => p === m.file || m.parts.some((part) => (part.endsWith("/") ? p.startsWith(part) : p === part));

// The ids of a format's scripts in a version (a commit), as its folder there lists them.
async function idsIn(cli: Cli, revision: string): Promise<string[]> {
  const dir = await fromTop(path.join(root, cli.scriptsDir));
  const r = await topGit(["ls-tree", "-z", "--name-only", revision, "--", `${dir}/`]);
  if (!r.ok) return [];
  return r.out
    .toString()
    .split("\0")
    .map((p) => path.posix.basename(p))
    .filter((f) => f.endsWith(".json") && !f.endsWith(".new.json"))
    .map((f) => f.slice(0, -5))
    .filter((id) => SCRIPT_ID.test(id));
}

// Every script on disk or in one of the versions given, with its files.
async function materials(revisions: string[]): Promise<Material[]> {
  const out: Material[] = [];
  for (const cli of FORMAT_CLIS as Cli[]) {
    const ids = new Set(scriptIds(cli));
    for (const r of revisions) for (const id of await idsIn(cli, r)) ids.add(id);
    for (const id of [...ids].sort()) out.push(await materialOf(cli, id));
  }
  return out;
}

export const ownerOf = (all: Material[], p: string) => all.find((m) => holds(m, p)) ?? null;

// The files of a script on disk now (the folders walked), from the top.
export async function filesOf(m: Material): Promise<string[]> {
  const out: string[] = [];
  const walk = async (p: string) => {
    const st = fs.statSync(await onDisk(p), { throwIfNoEntry: false });
    if (!st) return;
    if (!st.isDirectory()) out.push(p);
    else for (const n of fs.readdirSync(await onDisk(p)).sort()) await walk(`${p}/${n}`);
  };
  for (const p of pathsOf(m)) await walk(p);
  return out;
}

// --- the changes on this machine ---

// A script the user changed: `changed` = its files that differ from the last version. A change of any file but the
// script file (a song taken in again from a new sound) = the script was made again on this machine.
export type Script = Material & { changed: string[]; remade: boolean };

export type Changes = {
  scripts: Script[];
  remade: string[];
  code: string[];
  // a merge was started and not finished (or files are left unmerged)
  merging: boolean;
};

// the states git status gives a file left unmerged
const UNMERGED = new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);

// null = no git here, or not a folder git made.
export async function localChanges(): Promise<Changes | null> {
  const status = await topGit(["status", "--porcelain=v1", "-z", "--untracked-files=no"]).catch(() => null);
  if (!status?.ok) return null;
  const lock = await fromTop(path.join(root, "package-lock.json"));
  const changes: Changes = { scripts: [], remade: [], code: [], merging: (await rev("MERGE_HEAD")) !== null };
  const all = await materials(["HEAD"]);
  const scripts = new Map<Material, string[]>();
  const parts = status.out.toString().split("\0");
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].length < 4) continue;
    const xy = parts[i].slice(0, 2);
    const p = parts[i].slice(3);
    // a renamed or copied file: the next entry is where it came from
    const from = xy[0] === "R" || xy[0] === "C" ? parts[++i] : null;
    if (from) changes.code.push(from);
    if (UNMERGED.has(xy)) {
      changes.code.push(p);
      changes.merging = true;
      continue;
    }
    if (p === lock && !from) {
      changes.remade.push(p);
      continue;
    }
    // only a file of the last version that is still there: one the app wrote, never one added or taken away by hand
    const owner = xy.includes("D") || xy.includes("A") || from ? null : ownerOf(all, p);
    if (owner && (await inRev("HEAD", p))) scripts.set(owner, [...(scripts.get(owner) ?? []), p]);
    else if (!xy.includes("D") && !from && (await onlyLineEndings(p))) changes.remade.push(p);
    else changes.code.push(p);
  }
  changes.scripts = [...scripts].map(([m, changed]) => ({ ...m, changed, remade: changed.some((p) => p !== m.file) }));
  changes.code = [...new Set(changes.code)];
  return changes;
}

// Up to five file names (not their folders) of code that was changed, for a sentence.
export function codeNames(code: string[]): string[] {
  return [...new Set(code.map((p) => path.posix.basename(p)))].slice(0, 5);
}

// --- what an update brings ---

export type Incoming = { changed: Set<string>; added: string[]; all: Material[] };

// The files the commits from HEAD to `target` change (each path on its own: no renames), and the scripts of both.
export async function incoming(target: string): Promise<Incoming> {
  // from where HEAD and target meet: HEAD itself, unless the app's own commits for Claude are on top of it
  const r = await topGit(["diff", "--name-status", "-z", "--no-renames", `HEAD...${target}`]);
  if (!r.ok) throw new Error(`git diff: ${r.err.trim()}`);
  const parts = r.out.toString().split("\0");
  const changed = new Set<string>();
  const added: string[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    changed.add(parts[i + 1]);
    if (parts[i] === "A") added.push(parts[i + 1]);
  }
  return { changed, added, all: await materials(["HEAD", target]) };
}

export const touches = (m: Material, changed: Set<string>) => [...changed].some((p) => holds(m, p));

// Files on disk that git does not track where the update adds a file of its own: the update would stop on them.
export async function inTheWay(inc: Incoming): Promise<string[]> {
  const out: string[] = [];
  for (const p of inc.added) if (fs.statSync(await onDisk(p), { throwIfNoEntry: false })?.isFile()) out.push(p);
  return out;
}

// --- dropping and keeping ---

// A new folder for what one update keeps aside: ABC_DATA/kept/<time>/.
export function keptDir(): string {
  const dir = path.join(dataDir, "kept", new Date().toISOString().replace(/[:.]/g, "-"));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function fail(what: string, r: Out): never {
  throw new Error(`${what}: ${r.err.trim()}`);
}

// A patch of every change against the last version (staged or not, scripts included), so dropping loses nothing.
export async function savePatch(dir: string): Promise<string> {
  const r = await topGit(["diff", "HEAD", "--binary"]);
  if (!r.ok) fail("git diff", r);
  const file = path.join(dir, "changes.patch");
  fs.writeFileSync(file, r.out);
  return file;
}

// Ends a merge that was started and not finished: the files go back to how they were before it (merge --abort).
// Files left unmerged with no merge going on (a cherry-pick or a stash that did not apply cleanly) are brought back
// by reset --merge, which also drops the half-done cherry-pick.
export async function endMerge(): Promise<void> {
  const merge = (await rev("MERGE_HEAD")) !== null;
  const r = await topGit(merge ? ["merge", "--abort"] : ["reset", "-q", "--merge"]);
  if (!r.ok) fail(merge ? "git merge --abort" : "git reset --merge", r);
}

// The files as they are in the last version (index and disk); a file that is not in it is only taken out of the
// index and stays on disk as a file git does not track.
export async function restore(paths: string[]): Promise<void> {
  const known: string[] = [];
  const added: string[] = [];
  for (const p of new Set(paths)) ((await inRev("HEAD", p)) ? known : added).push(p);
  const from = ["--pathspec-from-file=-", "--pathspec-file-nul"];
  if (known.length) {
    const r = await topGit(["checkout", "HEAD", ...from], { input: nul(known) });
    if (!r.ok) fail("git checkout", r);
  }
  if (added.length) {
    const r = await topGit(["reset", "-q", ...from], { input: nul(added) });
    if (!r.ok) fail("git reset", r);
  }
}
