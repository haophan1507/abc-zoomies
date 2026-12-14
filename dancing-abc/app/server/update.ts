// The app updating itself ("Cập nhật ứng dụng" on the Settings page), for a person who never types a git command and
// must never lose work:
// 1. fetchNew: the new version is fetched; nothing on disk changes yet, and a failure is told by its cause.
// 2. planUpdate / applyUpdate, with every write of the app stopped (updating.ts): what of this machine's the new
//    version would meet is copied into ABC_DATA/kept/<time>/ (scripts the user changed that it changes too, files of
//    this machine where it adds its own), and the list of it (pending.json) is written before any file is touched.
//    Then only those files are taken back to the last version, HEAD moves forward (merge --ff-only, no network), and
//    finish puts back what was kept, one script at a time.
// 3. pending.json goes. A server stopped anywhere in 2 finds it at its next start (finishStopped) and does the same
//    put-back, so the user's version is never left only in kept/ without a word. A put-back writes only over what
//    the update itself may have left (writeBack), never over a file saved after it, and a kept copy goes only once
//    the same bytes are back in place.
// What the user should know comes as plain notes, kept in ABC_DATA until the user has read them ('Đã đọc').
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cliById } from "../../src/formats/cli.ts";
import { capital, type FormatWords } from "../../src/formats/cliTypes.ts";
import { retryHeld, writeAtomic } from "../../scripts/lib/files.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { originalFile, scriptName, type Cli } from "./catalog.ts";
import {
  codeNames,
  endMerge,
  filesOf,
  git,
  GIT_DENIED,
  GIT_NETWORK,
  incoming,
  inRev,
  inTheWay,
  keptDir,
  localChanges,
  onDisk,
  ownerOf,
  pathsOf,
  restore,
  rev,
  savePatch,
  topGit,
  touches,
  type Changes,
  type Incoming,
  type Out,
} from "./changes.ts";
import { followRebase, moveHead, onlyClaudeCommits, replay, unsentCommits } from "./edits.ts";
import { UserError } from "./http.ts";
import { readJson, writeJson } from "./store.ts";

const root = path.resolve(import.meta.dirname, "..", "..");
const win = process.platform === "win32";

// --- notes ---

const NOTES = "update-notes.json";

export function readNotes(): string[] {
  const n = readJson<unknown>(NOTES, []);
  return Array.isArray(n) ? n.filter((s): s is string => typeof s === "string") : [];
}

// added to those not read yet; they go only when the user has read them
export function keepNotes(notes: string[]): void {
  if (!notes.length) return;
  writeJson(NOTES, [...new Set([...readNotes(), ...notes])]);
}

export const clearNotes = () => writeJson(NOTES, []);

// true from a move to a new version until its `npm install` ends well (system.ts)
export const INSTALL = "update-install.json";

// A folder as the user can find it: from the project folder when it is inside it.
function where(dir: string): string {
  const rel = path.relative(root, dir);
  return rel && !rel.startsWith("..") && !path.isAbsolute(rel) ? rel : dir;
}

// The words of a format, or plain ones if this version no longer has it.
function wordsOf(format: string): FormatWords {
  try {
    return (cliById(format) as Cli).words;
  } catch {
    return { script: "kịch bản", short: "kịch bản", newScript: "thêm kịch bản", content: "nội dung", machine: "máy" };
  }
}

const said = {
  newContent: (w: FormatWords, name: string) =>
    `Bản cập nhật có ${w.content} mới cho ${w.short} “${name}”; ứng dụng vẫn giữ bản bạn đã sửa. Muốn dùng bản mới thì mở ${w.short} đó và bấm 'Trả về bản ${w.machine}'.`,
  newContentKeptOut: (w: FormatWords, name: string) =>
    `Bản cập nhật có ${w.content} mới cho ${w.short} “${name}”; ứng dụng vẫn giữ bản bạn đã sửa, nhưng chưa lưu được bản mới làm bản ${w.machine}. Muốn dùng bản mới thì nhờ Claude lấy từ bản cập nhật.`,
  newRemade: (w: FormatWords, name: string) =>
    `Bản cập nhật có bản mới của ${w.short} “${name}”; ứng dụng vẫn giữ ${w.short} bạn đã nhập lại trên máy này. Muốn dùng bản mới thì nhờ Claude lấy từ bản cập nhật.`,
  gone: (w: FormatWords, name: string, dir: string) =>
    `${capital(w.short)} “${name}” đã được gỡ khỏi ứng dụng ở bản mới; bản bạn đã sửa được cất lại trong thư mục ${where(dir)}.`,
  sameName: (w: FormatWords, name: string, dir: string) =>
    `Bản cập nhật có sẵn ${w.short} “${name}”; ${w.short} cùng tên trên máy này đã được cất lại trong thư mục ${where(dir)}.`,
  sameFile: (file: string, dir: string) =>
    `Bản cập nhật có file “${path.posix.basename(file)}”, trùng tên với một file trên máy này; file của máy này đã được cất lại trong thư mục ${where(dir)}.`,
  notBack: (w: FormatWords, name: string, dir: string) =>
    `Chưa trả lại được bản bạn đã sửa của ${w.short} “${name}”; bản đó vẫn được cất trong thư mục ${where(dir)}, nhờ Claude chép lại.`,
  notBackFile: (file: string, dir: string) =>
    `Chưa trả lại được file “${path.posix.basename(file)}” của máy này; file đó vẫn được cất trong thư mục ${where(dir)}, nhờ Claude chép lại.`,
  newer: (w: FormatWords, name: string, dir: string) =>
    `${capital(w.short)} “${name}” đã được sửa sau khi lần cập nhật bị dừng, nên ứng dụng giữ nguyên bản đang có; bản cất lúc cập nhật vẫn ở thư mục ${where(dir)}.`,
  newerFile: (file: string, dir: string) =>
    `File “${path.posix.basename(file)}” của máy này đã đổi sau khi lần cập nhật bị dừng, nên ứng dụng giữ nguyên file đang có; bản cất lúc cập nhật vẫn ở thư mục ${where(dir)}.`,
  notFinished: (dir: string) =>
    `Chưa làm nốt được lần cập nhật bị dừng giữa chừng; những gì bạn đã sửa vẫn được cất trong thư mục ${where(dir)}, nhờ Claude xem giúp.`,
  codeDropped: (dir: string) => `Các sửa đổi mã đã bỏ vẫn được cất lại trong thư mục ${where(dir)}; cần lấy lại thì nhờ Claude.`,
  stoppedAfter:
    "Lần cập nhật trước bị dừng giữa chừng, sau khi đã tải bản mới; ứng dụng đã làm nốt phần còn lại. Bấm cập nhật lại một lần để cài cho xong.",
  stoppedBefore: "Lần cập nhật trước bị dừng giữa chừng, trước khi tải bản mới; những gì bạn đã sửa vẫn còn. Bấm cập nhật lại để lấy bản mới.",
};

// --- why an update cannot go on ---

const HELPER = "Nhờ người cài máy cập nhật giúp.";

export const NOT_GIT = new UserError(
  "Thư mục dự án không được lấy về bằng git nên không tự cập nhật được.",
  "Nhờ người cài máy lấy lại dự án bằng git, rồi bấm cập nhật lại.",
);
const DETACHED = new UserError("Thư mục dự án đang dừng ở một bản cố định, không đi theo bản trên mạng, nên ứng dụng không tự cập nhật được.", HELPER);
const NO_UPSTREAM = new UserError("Thư mục dự án không gắn với bản trên mạng, nên ứng dụng không tự cập nhật được.", HELPER);
const OWN_COMMITS = new UserError("Máy này có những thay đổi mã riêng đã được lưu lại, nên ứng dụng không tự cập nhật được.", HELPER);
const REWRITTEN = new UserError("Bản trên mạng đã được làm lại và không còn nối tiếp bản trên máy này, nên ứng dụng không tự cập nhật được.", HELPER);
const LOCKED = new UserError(
  "Một chương trình khác đang dùng thư mục dự án.",
  "Đợi vài phút rồi bấm cập nhật lại; nếu vẫn báo vậy, nhờ người cài máy xem.",
);

const LOCK_FILE = /Unable to create '([^']+\.lock)': File exists|Another git process/i;

// The last lines a command printed, for the "chi tiết" button.
const tail = (r: Out) => (r.err.trim() || r.out.toString().trim()).split(/\r?\n/).slice(-20).join("\n");

function trouble(r: Out, network: boolean): UserError {
  if (LOCK_FILE.test(r.err)) return new UserError(LOCKED.what, LOCKED.next, tail(r));
  if (network && GIT_DENIED.test(r.err)) return new UserError("Nơi giữ bản mới không cho máy này tải về.", "Nhờ người cài máy xem lại quyền tải bản mới.", tail(r));
  if (network && (r.timedOut || GIT_NETWORK.test(r.err))) {
    return new UserError("Không tải được bản mới.", "Kiểm tra mạng rồi bấm cập nhật lại; nếu vẫn lỗi, nhờ người cài máy xem.", tail(r));
  }
  return new UserError("Chưa cập nhật được.", "Bấm cập nhật lại; nếu vẫn lỗi, bấm 'chi tiết' rồi nhờ người cài máy xem.", tail(r));
}

// Is any git program running on this machine? When it cannot tell: yes.
function gitRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    // tasklist: one line a program, `"git.exe","1234",…`; ps: the program's name or its full path
    const [cmd, args, named] = win
      ? (["tasklist", ["/FO", "CSV", "/NH"], /^"git\.exe"/im] as const)
      : (["ps", ["-A", "-o", "comm="], /(?:^|\/)git$/m] as const);
    execFile(cmd, [...args], { windowsHide: true, timeout: 10_000 }, (err, out) => resolve(err ? true : named.test(String(out))));
  });
}

// A lock this old with no git running, or older still in any case, is left over: no git command on this project
// takes that long (the app's own are stopped after two minutes), and other programs may run git elsewhere.
const STALE_LOCK_MS = 3 * 60_000;
const DEAD_LOCK_MS = 15 * 60_000;

// A git lock file left by a git that was stopped half-way (a closed window) goes. true = it was there and is gone;
// a lock that may still be in use refuses the update.
async function clearStaleLock(file: string): Promise<boolean> {
  const st = fs.statSync(file, { throwIfNoEntry: false });
  if (!st) return false;
  const age = Date.now() - st.mtimeMs;
  if (age < STALE_LOCK_MS || (age < DEAD_LOCK_MS && (await gitRunning()))) throw LOCKED;
  retryHeld(() => fs.rmSync(file, { force: true }));
  console.log(`Đã xoá khoá git bị bỏ lại: ${file}`);
  return true;
}

async function indexLock(): Promise<string> {
  const r = await git(["rev-parse", "--git-path", "index.lock"]);
  return path.resolve(root, r.out.toString().trim());
}

// A git command that may meet a stale lock: the lock goes and the command runs once more.
async function withLock(args: string[], timeout: number): Promise<Out> {
  const r = await git(args, { timeout });
  const lock = LOCK_FILE.exec(r.err)?.[1];
  if (r.ok || !lock) return r;
  try {
    if (!(await clearStaleLock(path.resolve(root, lock)))) return git(args, { timeout });
  } catch {
    return r;
  }
  return git(args, { timeout });
}

// --- 1. the new version ---

// The new version's commit, fetched. Refused in plain words: not on a branch, no upstream, a git still at work, and
// a new version that does not follow this one (this machine's own commits, or a version on the server made again).
export async function fetchNew(): Promise<string> {
  if (!(await git(["rev-parse", "--git-dir"])).ok) throw NOT_GIT;
  await clearStaleLock(await indexLock());
  if (!(await git(["symbolic-ref", "-q", "HEAD"])).ok) throw DETACHED;
  const up = await git(["rev-parse", "--symbolic-full-name", "@{u}"]);
  if (!up.ok) throw NO_UPSTREAM;
  const upstream = up.out.toString().trim();
  const fetched = await withLock(["fetch", "--quiet"], 120_000);
  if (!fetched.ok) {
    console.error(fetched.err);
    throw trouble(fetched, true);
  }
  const target = await rev("@{u}");
  if (!target) throw NO_UPSTREAM;
  // commits the app made for Claude and could not send up yet go along on top of the new version (applyUpdate)
  const own = await git(["rev-list", `${target}..HEAD`]);
  if (own.ok && onlyClaudeCommits(own.out.toString().split("\n").filter(Boolean))) return target;
  if (!(await git(["merge-base", "--is-ancestor", "HEAD", target])).ok) {
    // this version was once on the server (its reflog of the upstream says so): the server's was made again
    const seen = await git(["log", "-g", "--format=%H", "-n", "200", upstream]);
    for (const c of seen.ok ? seen.out.toString().split("\n").filter(Boolean) : []) {
      if ((await git(["merge-base", "--is-ancestor", "HEAD", c])).ok) throw REWRITTEN;
    }
    throw OWN_COMMITS;
  }
  return target;
}

// --- 2. what the update meets ---

export type Ask = { count: number; names: string[]; merging: boolean; list: string };
export type Plan = { target: string; changes: Changes; inc: Incoming; ask: Ask | null };

export async function planUpdate(target: string): Promise<Plan> {
  const changes = await localChanges();
  if (!changes) throw NOT_GIT;
  const inc = await incoming(target);
  if (!changes.code.length && !changes.merging) return { target, changes, inc, ask: null };
  // what the user is shown: their "yes" counts only for that list (list = its fingerprint)
  const list = crypto
    .createHash("sha1")
    .update(JSON.stringify([changes.merging, [...changes.code].sort()]))
    .digest("hex")
    .slice(0, 16);
  return { target, changes, inc, ask: { count: changes.code.length, names: codeNames(changes.code), merging: changes.merging, list } };
}

// A file kept aside: `path` from the top of the repository, `copy` from the kept folder.
type Kept = { path: string; copy: string };
// A script kept aside to be put back: all its files when it was made again here (remade), else those the user changed.
type KeptScript = { format: string; id: string; name: string; file: string; parts: string[]; remade: boolean; files: Kept[] };
// Files of this machine where the update adds its own: those of one script together (format, id), or a file alone.
type Moved = { format?: string; id?: string; name?: string; files: Kept[]; original?: string };
type Pending = { before: string; target: string; scripts: KeptScript[]; moved: Moved[] };

const PENDING = "pending.json";
const disk = (dir: string, copy: string) => path.join(dir, ...copy.split("/"));

async function keep(dir: string, sub: string, p: string): Promise<Kept> {
  const copy = path.posix.join(sub, p);
  fs.mkdirSync(path.dirname(disk(dir, copy)), { recursive: true });
  fs.copyFileSync(await onDisk(p), disk(dir, copy));
  return { path: p, copy };
}

// The same bytes, or the same text but for line endings (git may write a file with the other ones).
function same(a: Buffer, b: Buffer): boolean {
  if (a.equals(b)) return true;
  const lf = (x: Buffer) => x.toString("latin1").replaceAll("\r\n", "\n");
  return lf(a) === lf(b);
}

async function blob(revision: string, p: string): Promise<Buffer | null> {
  const r = await topGit(["cat-file", "blob", `${revision}:${p}`]);
  return r.ok ? r.out : null;
}

// A kept file back where it was. Only over what the update itself may have left there: nothing, the kept bytes, or
// the file as the last version or the new one has it (git wrote it, or took it back). Anything else was written
// after the update stopped (the user saved again): it stays as it is, the kept copy too, and false is returned.
async function writeBack(dir: string, k: Kept, p: Pending): Promise<boolean> {
  const to = await onDisk(k.path);
  const kept = fs.readFileSync(disk(dir, k.copy));
  const now = fs.existsSync(to) ? fs.readFileSync(to) : null;
  if (now && same(now, kept)) return true;
  if (now) {
    const git = [await blob(p.before, k.path), await blob(p.target, k.path)];
    if (!git.some((b) => b && same(now, b))) return false;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  writeAtomic(to, kept);
  return true;
}

// Moves HEAD to the new version and puts back what was kept. Returns whether HEAD moved and the notes; a failure of
// the move is thrown, after the put-back. `discarded` = the user agreed to drop the code changes listed (a patch is kept).
export async function applyUpdate(plan: Plan, discarded: boolean): Promise<{ changed: boolean; notes: string[] }> {
  const { changes, inc, target } = plan;
  const before = await rev("HEAD");
  if (!before) throw NOT_GIT;
  const dir = keptDir();
  const pending: Pending = { before, target, scripts: [], moved: [] };
  const notes: string[] = [];

  // scripts the update touches; while a merge is to be ended, every changed script (ending it may take a staged one back)
  for (const s of changes.scripts.filter((s) => changes.merging || touches(s, inc.changed))) {
    const sub = `${s.cli.id}/${s.id}`;
    const files = s.remade ? await filesOf(s) : s.changed;
    const kept = await Promise.all(files.map((p) => keep(dir, sub, p)));
    pending.scripts.push({ format: s.cli.id, id: s.id, name: scriptName(s.cli, s.id), file: s.file, parts: s.parts, remade: s.remade, files: kept });
  }
  // files the update adds where this machine has its own: a script of this machine with the id of a new one goes
  // whole (its sound and lyrics too), with its machine version (else 'Trả về bản …' would bring it over the new one)
  const taken = new Set<string>();
  for (const p of await inTheWay(inc)) {
    if (taken.has(p)) continue;
    const owner = ownerOf(inc.all, p);
    if (owner && !(await inRev("HEAD", owner.file))) {
      const sub = `${owner.cli.id}/${owner.id}`;
      const files: string[] = [];
      for (const f of await filesOf(owner)) if (!(await inRev("HEAD", f))) files.push(f);
      files.forEach((f) => taken.add(f));
      const moved: Moved = { format: owner.cli.id, id: owner.id, name: scriptName(owner.cli, owner.id), files: await Promise.all(files.map((f) => keep(dir, sub, f))) };
      const original = originalFile(owner.cli, owner.id);
      if (fs.existsSync(original)) {
        moved.original = `${sub}/machine-version.json`;
        fs.copyFileSync(original, disk(dir, moved.original));
      }
      pending.moved.push(moved);
    } else {
      taken.add(p);
      pending.moved.push({ files: [await keep(dir, "files", p)] });
    }
  }
  if (discarded) {
    await savePatch(dir);
    notes.push(said.codeDropped(dir));
  }
  // from here files change: what to put back is on disk first
  writeAtomic(path.join(dir, PENDING), JSON.stringify(pending, null, 2) + "\n");

  let merged: Out | null = null;
  try {
    if (discarded && changes.merging) await endMerge();
    for (const m of pending.moved) {
      const gone = await Promise.all(m.files.map((k) => onDisk(k.path)));
      if (m.original && m.format && m.id) gone.push(originalFile(cliById(m.format) as Cli, m.id));
      for (const file of gone) retryHeld(() => fs.rmSync(file, { force: true }));
    }
    // only what the move forward needs goes back to the last version: the changes it does not meet stay as they are
    const now = (await localChanges()) ?? changes;
    const keptIds = new Set(pending.scripts.map((s) => `${s.format}/${s.id}`));
    await restore([
      ...(discarded ? now.code : []),
      ...now.remade.filter((p) => inc.changed.has(p)),
      ...now.scripts.filter((s) => keptIds.has(`${s.cli.id}/${s.id}`)).flatMap((s) => s.changed),
    ]);
    merged = await moveTo(target);
  } finally {
    // the user's files come back whatever happened above, and the notes stay until read
    notes.push(...(await finish(dir, pending)));
    keepNotes(notes);
  }
  if (!merged?.ok) {
    console.error(merged?.err);
    if (merged && "rebased" in merged) throw new UserError(CLAUDE_CONFLICT.what, CLAUDE_CONFLICT.next, tail(merged));
    throw merged ? trouble(merged, false) : new Error("git merge did not run");
  }
  return { changed: target !== before, notes };
}

const CLAUDE_CONFLICT = new UserError(
  "Thay đổi của Claude đã giữ trên máy này (chưa gửi lên được) đụng vào cùng chỗ với bản mới, nên chưa cập nhật được.",
  HELPER,
);

// HEAD to the new version: forward when this version is part of it, else (only Claude's commits not sent up yet are
// on top, fetchNew checked) those commits made again on top of it, in git's objects (edits.ts replay), then HEAD and
// the files they change moved there as a checkout would: the user's uncommitted work is never put aside. Commits that
// meet the new version, or a file in the way, stop it with nothing moved.
async function moveTo(target: string): Promise<Out | (Out & { rebased: true })> {
  if ((await git(["merge-base", "--is-ancestor", "HEAD", target])).ok) return withLock(["merge", "--ff-only", "--no-edit", target], 120_000);
  const before = await unsentCommits();
  const head = await rev("HEAD");
  const own = await git(["rev-list", "--reverse", `${target}..HEAD`]);
  if (!head || !own.ok) return { ...own, ok: false, rebased: true };
  const r = await replay(own.out.toString().split("\n").filter(Boolean), target);
  if ("conflict" in r) return { ok: false, out: Buffer.from(""), err: r.conflict, timedOut: false, rebased: true };
  const moved = await moveHead(head, r.head);
  if (!moved.ok) return { ok: false, out: Buffer.from(moved.out), err: moved.err, timedOut: false, rebased: true };
  await followRebase(before);
  return { ok: true, out: Buffer.from(""), err: "", timedOut: false };
}

// --- 3. putting back ---

// One script kept aside, back where it was (`after` = HEAD now, null = the update did not move it). Its files are
// written back as the user had them, unless the update took the script away. When the update brought a new version
// of a script the user only edited, the new version becomes its machine version ('Trả về bản …' brings it), and the
// old machine version stays in the kept folder.
async function putBack(dir: string, s: KeptScript, p: Pending, after: string | null): Promise<string[]> {
  const w = wordsOf(s.format);
  const sub = disk(dir, `${s.format}/${s.id}`);
  const all = async () => {
    let left = false;
    for (const k of s.files) if (!(await writeBack(dir, k, p))) left = true;
    return left ? [said.newer(w, s.name, sub)] : [];
  };
  if (!after) return all();
  const d = await topGit(["diff", "--name-only", "-z", "--no-renames", p.before, after, "--", ...pathsOf(s)]);
  if (!d.ok) throw new Error(`git diff: ${d.err.trim()}`);
  const changed = d.out.toString().split("\0").filter(Boolean);
  if (!changed.length) return all();
  if (!(await inRev(after, s.file))) return [said.gone(w, s.name, sub)];
  const notes = await all();
  if (s.remade) return [...notes, said.newRemade(w, s.name)];
  if (!changed.includes(s.file)) return notes;
  // the user's version is back: a failure from here only leaves the new version out of reach of the page
  try {
    const cli = cliById(s.format) as Cli;
    const original = originalFile(cli, s.id);
    const old = disk(dir, `${s.format}/${s.id}/machine-version-before.json`);
    if (fs.existsSync(original) && !fs.existsSync(old)) fs.copyFileSync(original, old);
    const blob = await topGit(["cat-file", "blob", `${after}:${s.file}`]);
    if (!blob.ok) throw new Error(`git cat-file: ${blob.err.trim()}`);
    fs.mkdirSync(path.dirname(original), { recursive: true });
    writeAtomic(original, blob.out);
  } catch (err) {
    console.error(err);
    return [...notes, said.newContentKeptOut(w, s.name)];
  }
  return [...notes, said.newContent(w, s.name)];
}

// Files of this machine that were in the update's way: told of once the update came; back in place when it did not
// (over what a merge stopped half-way may have written of the new version). A kept copy goes only once the file in
// its place has the same bytes; true = all of them are back.
async function moveBack(dir: string, m: Moved, p: Pending): Promise<boolean> {
  let back = true;
  for (const k of m.files) {
    if ((await writeBack(dir, k, p)) && same(fs.readFileSync(await onDisk(k.path)), fs.readFileSync(disk(dir, k.copy)))) {
      retryHeld(() => fs.rmSync(disk(dir, k.copy), { force: true }));
    } else back = false;
  }
  const copy = m.original;
  if (copy && m.format && m.id) {
    const original = originalFile(cliById(m.format) as Cli, m.id);
    const kept = fs.readFileSync(disk(dir, copy));
    if (!fs.existsSync(original)) {
      fs.mkdirSync(path.dirname(original), { recursive: true });
      writeAtomic(original, kept);
    }
    if (same(fs.readFileSync(original), kept)) retryHeld(() => fs.rmSync(disk(dir, copy), { force: true }));
    else back = false;
  }
  return back;
}

// Each script and file on its own: one that cannot be written (a full disk, a file held open on Windows) becomes a
// note that says where its copy is, and the others go on. The same whether the update just ran or was stopped.
async function finish(dir: string, p: Pending): Promise<string[]> {
  const head = await rev("HEAD");
  const after = head && head !== p.before ? head : null;
  const notes: string[] = [];
  for (const s of p.scripts) {
    try {
      notes.push(...(await putBack(dir, s, p, after)));
    } catch (err) {
      console.error(err);
      notes.push(said.notBack(wordsOf(s.format), s.name, disk(dir, `${s.format}/${s.id}`)));
    }
  }
  for (const m of p.moved) {
    const sub = m.format && m.id ? disk(dir, `${m.format}/${m.id}`) : disk(dir, "files");
    try {
      if (!after) {
        if (!(await moveBack(dir, m, p))) notes.push(m.format && m.name ? said.newer(wordsOf(m.format), m.name, sub) : said.newerFile(m.files[0]?.path ?? "", sub));
      } else if (m.format && m.name) notes.push(said.sameName(wordsOf(m.format), m.name, sub));
      else notes.push(...m.files.map((k) => said.sameFile(k.path, sub)));
    } catch (err) {
      console.error(err);
      notes.push(m.format && m.name ? said.notBack(wordsOf(m.format), m.name, sub) : said.notBackFile(m.files[0]?.path ?? "", sub));
    }
  }
  done(dir);
  return notes;
}

// Kept folders whose put-back is done but whose pending.json could not be removed (a file held open on Windows, a
// folder that cannot be written): their put-back is never done again, over what the user saved since.
const FINISHED = "update-finished.json";

function finishedDirs(): string[] {
  const n = readJson<unknown>(FINISHED, []);
  return Array.isArray(n) ? n.filter((s): s is string => typeof s === "string") : [];
}

function done(dir: string): void {
  const name = path.basename(dir);
  try {
    retryHeld(() => fs.rmSync(path.join(dir, PENDING), { force: true }));
  } catch (err) {
    console.error(err);
    if (!finishedDirs().includes(name)) writeJson(FINISHED, [...finishedDirs(), name]);
    return;
  }
  if (finishedDirs().includes(name)) writeJson(FINISHED, finishedDirs().filter((n) => n !== name));
  try {
    removeEmpty(dir);
  } catch (err) {
    console.error(err);
  }
}

// The kept folder and its folders, when nothing is left in them.
function removeEmpty(dir: string): void {
  const st = fs.statSync(dir, { throwIfNoEntry: false });
  if (!st?.isDirectory()) return;
  for (const n of fs.readdirSync(dir)) removeEmpty(path.join(dir, n));
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

// At the server's start: an update stopped half-way (the window closed, the machine restarted) is finished, and the
// user is told once on the Settings page. A git still finishing its move waits a moment for it.
export async function finishStopped(): Promise<void> {
  const keptRoot = path.join(dataDir, "kept");
  const dirs = fs.existsSync(keptRoot) ? fs.readdirSync(keptRoot).sort() : [];
  for (const name of dirs) {
    const dir = path.join(keptRoot, name);
    if (!fs.existsSync(path.join(dir, PENDING))) continue;
    // done already: only its pending.json is left to remove
    if (finishedDirs().includes(name)) {
      done(dir);
      continue;
    }
    try {
      const p = JSON.parse(fs.readFileSync(path.join(dir, PENDING), "utf8")) as Pending;
      const lock = await indexLock();
      for (let i = 0; i < 40 && fs.existsSync(lock); i++) await new Promise((r) => setTimeout(r, 500));
      await clearStaleLock(lock).catch(() => false);
      const head = await rev("HEAD");
      const moved = head !== null && head !== p.before;
      const notes = await finish(dir, p);
      if (moved) writeJson(INSTALL, true);
      keepNotes([moved ? said.stoppedAfter : said.stoppedBefore, ...notes]);
      console.log("Lần cập nhật trước bị dừng giữa chừng: đã làm nốt (xem trang Cài đặt).");
    } catch (err) {
      // the other kept folders still get their turn, and the user is told where this one is
      console.error(err);
      try {
        keepNotes([said.notFinished(dir)]);
      } catch (e) {
        console.error(e);
      }
    }
  }
}
