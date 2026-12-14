// What differs, in the files git tracks, from the version the app was last updated to, sorted by what an update
// does with it (system.ts):
// - scripts of a format's own folder that the user edited in the app: kept aside, put back after the update;
// - files that are made again anyway (package-lock.json, rewritten by `npm install` on another system) and files that
//   differ only in line endings: brought back as they were, without asking;
// - everything else ("code"): the update asks before dropping it, and keeps a patch of it first.
// Paths are from the top of the repository, as git prints them; git is always called with an array of arguments.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { FORMAT_CLIS } from "../../src/formats/cli.ts";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { originalFile, scriptIds, scriptName, type Cli } from "./catalog.ts";

const root = path.resolve(import.meta.dirname, "..", "..");

type Out = { ok: boolean; out: Buffer; err: string };

// Changed file modes are not changes, on any system (a project copied from a Mac keeps the Mac's modes).
function git(args: string[], timeout = 30_000): Promise<Out> {
  return new Promise((resolve) => {
    execFile(
      "git",
      ["-c", "core.filemode=false", ...args],
      { cwd: root, encoding: "buffer", timeout, windowsHide: true, maxBuffer: 256 * 1024 * 1024 },
      (err, stdout, stderr) => resolve({ ok: !err, out: stdout, err: stderr.toString() }),
    );
  });
}

// git from the top of the repository, so the paths it prints can be given back to it.
async function topGit(args: string[], timeout?: number): Promise<Out> {
  return git(["-C", await top(), ...args], timeout);
}

let topDir: string | null = null;
async function top(): Promise<string> {
  if (topDir) return topDir;
  const r = await git(["rev-parse", "--show-toplevel"]);
  if (!r.ok) throw new Error(r.err);
  return (topDir = r.out.toString().trim());
}

const fromTop = async (file: string) => path.relative(await top(), file).split(path.sep).join("/");

export type Script = { cli: Cli; id: string; path: string };

export type Changes = {
  scripts: Script[];
  remade: string[];
  code: string[];
  // a merge was started and not finished (or files are left unmerged)
  merging: boolean;
};

// the states git status gives a file left unmerged
const UNMERGED = new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);

async function inHead(p: string): Promise<boolean> {
  return (await topGit(["cat-file", "-e", `HEAD:${p}`])).ok;
}

// The file on disk is the one in the last version but for its line endings.
async function onlyLineEndings(p: string): Promise<boolean> {
  const head = await topGit(["cat-file", "blob", `HEAD:${p}`]);
  if (!head.ok) return false;
  let disk: Buffer;
  try {
    disk = fs.readFileSync(path.join(await top(), p));
  } catch {
    return false;
  }
  const plain = (b: Buffer) => b.toString("latin1").replace(/\r\n/g, "\n");
  return plain(disk) === plain(head.out);
}

// The script of a format's own folder at this path, if it is one that ships with the project.
async function scriptAt(p: string): Promise<Script | null> {
  for (const cli of FORMAT_CLIS as Cli[]) {
    const dir = await fromTop(path.join(root, cli.scriptsDir));
    if (path.posix.dirname(p) !== dir || !p.endsWith(".json")) continue;
    const id = path.posix.basename(p, ".json");
    if (scriptIds(cli).includes(id) && (await inHead(p))) return { cli, id, path: p };
  }
  return null;
}

// null = no git here, or not a folder git made.
export async function localChanges(): Promise<Changes | null> {
  const status = await topGit(["status", "--porcelain=v1", "-z", "--untracked-files=no"]).catch(() => null);
  if (!status?.ok) return null;
  const lock = await fromTop(path.join(root, "package-lock.json"));
  const changes: Changes = { scripts: [], remade: [], code: [], merging: (await topGit(["rev-parse", "-q", "--verify", "MERGE_HEAD"])).ok };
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
    } else if (p === lock && !from) changes.remade.push(p);
    else {
      const script = xy.includes("D") || from ? null : await scriptAt(p);
      if (script) changes.scripts.push(script);
      else if (!xy.includes("D") && !from && (await onlyLineEndings(p))) changes.remade.push(p);
      else changes.code.push(p);
    }
  }
  changes.code = [...new Set(changes.code)];
  return changes;
}

// "lời bài Zoomies Theme"
export const scriptLabel = (s: Script) => `${s.cli.words.content} ${s.cli.words.short} ${scriptName(s.cli, s.id)}`;

// Up to five file names (not their folders) of code that was changed, for a sentence.
export function codeNames(code: string[]): string[] {
  return [...new Set(code.map((p) => path.posix.basename(p)))].slice(0, 5);
}

// Commits of this machine that the remote does not have (as far as the last fetch knows); 0 when there is no remote.
export async function ownCommits(): Promise<number> {
  const r = await git(["rev-list", "--count", "@{u}..HEAD"]);
  return r.ok ? Number(r.out.toString().trim()) || 0 : 0;
}

// A new folder for what one update keeps aside: ABC_DATA/kept/<time>/.
export function keptDir(): string {
  const dir = path.join(dataDir, "kept", new Date().toISOString().replace(/[:.]/g, "-"));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function fail(what: string, r: Out): never {
  throw new Error(`${what}: ${r.err.trim()}`);
}

// A patch of the code changes (staged or not, against the last version), so dropping them loses nothing.
export async function savePatch(dir: string, code: string[]): Promise<string> {
  const r = await topGit(["diff", "HEAD", "--binary", "--", ...code]);
  if (!r.ok) fail("git diff", r);
  const file = path.join(dir, "changes.patch");
  fs.writeFileSync(file, r.out);
  return file;
}

// Ends a merge that was started and not finished: the files go back to how they were before it (merge --abort).
// Files left unmerged with no merge going on (a cherry-pick or a stash that did not apply cleanly) are brought back
// by reset --merge, which also drops the half-done cherry-pick.
export async function endMerge(changes: Changes): Promise<void> {
  if (!changes.merging) return;
  const merge = (await topGit(["rev-parse", "-q", "--verify", "MERGE_HEAD"])).ok;
  const r = await topGit(merge ? ["merge", "--abort"] : ["reset", "-q", "--merge"]);
  if (!r.ok) fail(merge ? "git merge --abort" : "git reset --merge", r);
}

// The files as they are in the last version (index and disk); a file that is not in it is only taken out of the
// index and stays on disk as a file git does not track.
export async function restore(paths: string[]): Promise<void> {
  const known: string[] = [];
  const added: string[] = [];
  for (const p of new Set(paths)) ((await inHead(p)) ? known : added).push(p);
  if (known.length) {
    const r = await topGit(["checkout", "HEAD", "--", ...known]);
    if (!r.ok) fail("git checkout", r);
  }
  if (added.length) {
    const r = await topGit(["reset", "-q", "--", ...added]);
    if (!r.ok) fail("git reset", r);
  }
}

export type Aside = Script & { bytes: Buffer };

// The user's edited scripts, copied into the kept folder and kept in memory to be put back.
export async function setAside(dir: string, scripts: Script[]): Promise<Aside[]> {
  const t = await top();
  return scripts.map((s) => {
    const bytes = fs.readFileSync(path.join(t, s.path));
    const copy = path.join(dir, s.cli.id, `${s.id}.json`);
    fs.mkdirSync(path.dirname(copy), { recursive: true });
    fs.writeFileSync(copy, bytes);
    return { ...s, bytes };
  });
}

// Puts the user's scripts back after the update (`before`..`after` = what it brought; no `after` = nothing came).
// A script the update did not change gets the user's version back as it was. One the update changed keeps the
// user's version too, and the update's version becomes the machine copy that 'Trả về bản <machine>' brings back
// (the old machine copy stays in the kept folder): nothing the user did is lost, and the new version is one click
// away. Returns one plain line per script the update changed.
export async function putBack(dir: string, aside: Aside[], before: string, after: string | null): Promise<string[]> {
  const t = await top();
  const notes: string[] = [];
  for (const s of aside) {
    const file = path.join(t, s.path);
    const changed = after !== null && after !== before && (await topGit(["diff", "--name-only", before, after, "--", s.path])).out.toString().trim() !== "";
    if (changed && fs.existsSync(file)) {
      const original = originalFile(s.cli, s.id);
      if (fs.existsSync(original)) fs.copyFileSync(original, path.join(dir, s.cli.id, `${s.id}.machine-before.json`));
      fs.mkdirSync(path.dirname(original), { recursive: true });
      fs.copyFileSync(file, original);
      const { short, content, machine } = s.cli.words;
      notes.push(
        `Bản cập nhật có ${content} mới cho ${short} "${scriptName(s.cli, s.id)}"; ứng dụng vẫn giữ bản bạn đã sửa. Muốn dùng bản mới thì mở ${short} đó và bấm 'Trả về bản ${machine}'.`,
      );
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, s.bytes);
  }
  return notes;
}
