// What Claude changes in the app from a chat (chats.ts asks, scripts/lib/claude.mjs "edit" lets it), kept apart until
// the person decides: "Giữ và gửi lên" or "Bỏ hết", and later "Hoàn tác".
// - Before a turn the whole working tree is taken as it is (a snapshot: a commit made through a separate index, so
//   the files git does not track yet are in it too and gitignored ones never are; the user's own index, files and
//   uncommitted work are not touched), with the list of what git ignored then. After the turn the files that say
//   what git ignores (.gitignore, .gitattributes: forbidden) are put back first, then a new snapshot, read with the
//   ignore rules of before the turn, says what the turn changed; a file of the forbidden list it changed is put back
//   at once, with a note.
// - Never part of a change: the app's data (wherever ABC_DATA puts it), out/, node_modules/, the word pictures of
//   this machine, anything git ignored before the turn, and a file git did not track before the turn (the user's own).
// - A change = every file Claude changed in one chat until it is decided, each with the snapshot from before the
//   turn that first touched it (its base). One change waits for a decision at a time, in one chat.
// - Keep: lint, a look for secrets in everything that would go up (the change's files from the last commit, and the
//   commits of this machine not sent yet), a commit of those files only ("claude: <summary>", a fixed author), then
//   sent up: the commits made again on top of what came from the network (in git's objects, never through the working
//   tree: the user's uncommitted work is not put aside), git push, and a look that the network has it. Each failure
//   is said in plain words and leaves the change on this machine (pending before the commit, local after it).
// - Discard: each file back to its base (a file the change added goes; never one that was there before the turn).
//   Undo: a commit that undoes it, then sent up; one never sent up is taken out of this machine's commits instead.
// - A change to the code the server runs restarts the server once no job runs (exit code RESTART_CODE: the launchers
//   start it again, and scripts/claude/rescue.mjs drops the change when the app then does not start).
// The changes are kept in <ABC_DATA>/changes.json; the snapshots are kept from git's clean-up by refs/abc-claude/*.
import { execFile, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FORBIDDEN, forbiddenRe } from "../../scripts/lib/claude.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { FORMAT_CLIS } from "../../src/formats/cli.ts";
import { capital } from "../../src/formats/cliTypes.ts";
import { publish } from "./bus.ts";
import { scriptName, type Cli } from "./catalog.ts";
import { GIT_DENIED, GIT_NETWORK } from "./changes.ts";
import { route, UserError, type Res } from "./http.ts";
import { holdLanes, listJobs, onJobEnd, pauseLanes } from "./jobs.ts";
import { loadedFiles } from "./loaded.ts";
import { readJson, writeJson } from "./store.ts";
import { holdWrites, refuseWhileUpdating } from "./updating.ts";

// --- the contract with the page ---

// earlier: the file held edits made on this machine and not sent yet before Claude changed it (they go up with it)
export type ChangeFile = { path: string; label: string; kind: "added" | "changed" | "removed"; earlier?: boolean };
export type ChangeState = "pending" | "checking" | "pushed" | "local" | "discarded" | "undone";
type Problem = { text: string; fix?: string; kind: "lint" | "secret" | "push" | "other"; detail?: string };
export type Change = {
  id: string;
  chatId: string;
  summary: string;
  files: ChangeFile[];
  state: ChangeState;
  at: number;
  commit?: string;
  problem?: Problem;
  notes?: string[];
  // while checking: the step it is at, in plain words
  step?: string;
  // the commits of this machine not sent yet, besides this change: "Giữ và gửi lên" sends them too
  others?: number;
};

// What is kept: the base of each file (path from the top of the repository -> the snapshot from before the turn that
// first changed it), the commit that undid it, and whether that one is still to be sent up. attach: dropped by
// scripts/claude/rescue.mjs from a turn the app stopped in, its card still to be put on the chat's last message.
type Stored = Change & { base: Record<string, string>; revert?: string; unsent?: boolean; attach?: boolean };
// turn: the chat whose turn runs now and the snapshot from before it (null while it is being taken; reads: the turn
// may only read, as a job of the queue was running when it started). ignored: for each snapshot, what git ignored
// then (paths from the top, a folder with its "/"). scripts/claude/rescue.mjs reads this file too.
type Turn = { chatId: string; snapshot: string | null; at: number; reads?: boolean };
type Book = { changes: Stored[]; turn?: Turn; ignored?: Record<string, string[]> };

const FILE = "changes.json";
const root = path.resolve(import.meta.dirname, "..", "..");
const win = process.platform === "win32";
// the server leaves with this code to be started again (the launchers loop on it)
export const RESTART_CODE = 75;
// read by index.ts at the next start: no new browser tab for a restart
export const RESTART_MARK = path.join(dataDir, "restarting.json");
// the author and committer of what the app commits for Claude, the same on every machine
const AUTHOR = { name: "Claude (ứng dụng ABC)", email: "claude-in-app@abc.invalid" };
const KEEP_CHANGES = 200;
const NOTES = 12;

const BUSY_OTHER = "Claude đang làm việc ở một cuộc trò chuyện khác.";
const PENDING_OTHER = "Còn một thay đổi của Claude chưa quyết. Mở cuộc đó để giữ hoặc bỏ.";
const CHECKING = "Đang kiểm tra và gửi thay đổi của Claude lên.";

const book: Book = (() => {
  const b = readJson<Book>(FILE, { changes: [] });
  return {
    changes: Array.isArray(b?.changes) ? b.changes : [],
    ...(b?.turn ? { turn: b.turn } : {}),
    ignored: b?.ignored && typeof b.ignored === "object" ? b.ignored : {},
  };
})();

function save(): void {
  const open = book.changes.filter((c) => c.state === "pending" || c.state === "checking" || c.state === "local" || c.unsent);
  const ended = book.changes.filter((c) => !open.includes(c)).slice(0, KEEP_CHANGES);
  book.changes = book.changes.filter((c) => open.includes(c) || ended.includes(c));
  writeJson(FILE, book);
}

// What the page sees of a change.
function shown(c: Stored): Change {
  const out: Partial<Stored> = { ...c };
  delete out.base;
  delete out.revert;
  delete out.unsent;
  delete out.attach;
  return out as Change;
}

function tell(c: Stored): void {
  publish("change", { id: c.id, chatId: c.chatId, state: c.state, ...(c.problem ? { problem: c.problem } : {}), ...(c.step ? { step: c.step } : {}) });
}

const changeOf = (id: string) => book.changes.find((c) => c.id === id);
const pendingOne = () => book.changes.find((c) => c.state === "pending" || c.state === "checking");

export const changeById = (id: string): Change | null => {
  const c = changeOf(id);
  return c ? shown(c) : null;
};

// --- git ---

type Out = { ok: boolean; out: string; err: string };

function git(args: string[], o: { env?: Record<string, string>; input?: string; timeout?: number } = {}): Promise<Out> {
  return new Promise((resolve) => {
    const child = execFile(
      "git",
      ["--literal-pathspecs", "-c", "core.filemode=false", "-c", "core.quotepath=false", ...args],
      {
        cwd: root,
        timeout: o.timeout ?? 60_000,
        windowsHide: true,
        maxBuffer: 256 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0", ...o.env },
      },
      (err, stdout, stderr) => resolve({ ok: !err, out: String(stdout), err: String(stderr) }),
    );
    child.stdin?.on("error", () => {});
    child.stdin?.end(o.input ?? "");
  });
}

async function must(args: string[], o?: Parameters<typeof git>[1]): Promise<string> {
  const r = await git(args, o);
  if (!r.ok) throw new Error(`git ${args[0]}: ${r.err.trim()}`);
  return r.out.trim();
}

const ident = {
  GIT_AUTHOR_NAME: AUTHOR.name,
  GIT_AUTHOR_EMAIL: AUTHOR.email,
  GIT_COMMITTER_NAME: AUTHOR.name,
  GIT_COMMITTER_EMAIL: AUTHOR.email,
};

let topDir: string | null = null;
async function top(): Promise<string> {
  return (topDir ??= await must(["rev-parse", "--show-toplevel"]));
}
const onDisk = async (p: string) => path.join(await top(), ...p.split("/"));

// Never part of a change, whatever git says now (paths from the top; a folder with its "/"): the app's data where
// ABC_DATA puts it, the rendered videos, the packages, the built page and this machine's word pictures.
async function never(): Promise<string[]> {
  const t = await top();
  const proj = path.relative(t, root).split(path.sep).join("/");
  const pre = proj ? `${proj}/` : "";
  const list = [".git/", "node_modules/", `${pre}node_modules/`, `${pre}out/`, `${pre}app/data/`, `${pre}app/web/dist/`, `${pre}public/words/local/`];
  const data = path.relative(t, dataDir);
  if (data && !data.startsWith("..") && !path.isAbsolute(data)) list.push(`${data.split(path.sep).join("/")}/`);
  return list;
}

// whether path p is one of the entries of list, or inside a folder of it
const under = (list: string[], p: string) => list.some((e) => p === e || (e.endsWith("/") && (p.startsWith(e) || p === e.slice(0, -1))));

// What git ignores now and does not track: files, and folders whole (with "/").
async function ignoredNow(): Promise<string[]> {
  const r = await must(["-C", await top(), "ls-files", "-z", "-o", "-i", "--exclude-standard", "--directory"], { timeout: 300_000 });
  return r.split("\0").filter(Boolean);
}

/**
 * The working tree as it is now, gitignored files left out, as a commit kept by a ref. Nothing of the user's is
 * touched. Left out too: never(), and `out` (what git ignored before the turn: its rules then, not now).
 */
async function snapshot(label: string, out: string[] = []): Promise<string> {
  const index = path.resolve(await top(), await must(["-C", await top(), "rev-parse", "--git-path", "index"]));
  const tmp = path.join(os.tmpdir(), `abc-claude-index-${crypto.randomBytes(6).toString("hex")}`);
  try {
    // a copy of the real index: git only reads again the files whose time or size changed
    if (fs.existsSync(index)) fs.copyFileSync(index, tmp);
    const env = { GIT_INDEX_FILE: tmp };
    await must(["-C", await top(), "add", "-A", "--", "."], { env, timeout: 300_000 });
    const drop = [...(await never()), ...out].map((e) => e.replace(/\/$/, "")).filter((e) => e !== ".git");
    await must(["-C", await top(), "rm", "--cached", "-r", "-q", "--ignore-unmatch", "--pathspec-from-file=-", "--pathspec-file-nul"], {
      env,
      input: drop.join("\0"),
    });
    const tree = await must(["-C", await top(), "write-tree"], { env });
    const head = await git(["rev-parse", "-q", "--verify", "HEAD^{commit}"]);
    const commit = await must(["commit-tree", tree, ...(head.ok ? ["-p", head.out.trim()] : []), "-m", label], { env: ident });
    await must(["update-ref", `refs/abc-claude/${commit}`, commit]);
    return commit;
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

// A snapshot from before a turn, with what git ignored at that moment.
async function checkpoint(label: string): Promise<string> {
  const snap = await snapshot(label);
  (book.ignored ??= {})[snap] = await ignoredNow();
  return snap;
}

const ignoredAt = (snap: string) => book.ignored?.[snap] ?? [];

type Delta = Map<string, "A" | "M" | "D">;

// What differs from commit a to commit b: path -> added, changed or deleted.
async function delta(a: string, b: string): Promise<Delta> {
  const parts = (await must(["diff-tree", "-r", "-z", "--no-renames", "--name-status", a, b])).split("\0");
  const out: Delta = new Map();
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const s = parts[i][0];
    out.set(parts[i + 1], s === "A" ? "A" : s === "D" ? "D" : "M");
  }
  return out;
}

// The files of a commit (paths from the top).
async function filesOf(commit: string): Promise<Set<string>> {
  return new Set((await must(["ls-tree", "-r", "-z", "--name-only", "--full-tree", commit])).split("\0").filter(Boolean));
}

// The files git tracked when snapshot `snap` was taken (its parent is the HEAD of then); none without one.
async function trackedAt(snap: string): Promise<Set<string>> {
  const parent = await git(["rev-parse", "-q", "--verify", `${snap}^1`]);
  return parent.ok ? filesOf(parent.out.trim()) : new Set();
}

/**
 * Files back as they are in commit `from` (one there is not, goes), and folders left empty by that go too. A file
 * that was there before the turn of `from` never goes (one git ignored then, or one of never()).
 */
async function putBack(from: string, paths: string[], d: Delta): Promise<void> {
  const known = paths.filter((p) => d.get(p) !== "A");
  const keep = [...(await never()), ...ignoredAt(from)];
  const added = paths.filter((p) => d.get(p) === "A" && !under(keep, p));
  if (known.length) {
    await must(["-C", await top(), "restore", `--source=${from}`, "--worktree", "--pathspec-from-file=-", "--pathspec-file-nul"], { input: known.join("\0") });
  }
  const t = await top();
  for (const p of added) {
    const file = await onDisk(p);
    fs.rmSync(file, { force: true });
    for (let dir = path.dirname(file); dir.startsWith(t + path.sep); dir = path.dirname(dir)) {
      try {
        if (fs.readdirSync(dir).length) break;
        fs.rmdirSync(dir);
      } catch {
        break;
      }
    }
  }
}

// The snapshots no change and no turn needs any more.
async function prune(): Promise<void> {
  const used = new Set([...book.changes.flatMap((c) => (c.state === "pending" || c.state === "checking" ? Object.values(c.base) : [])), book.turn?.snapshot ?? ""]);
  const refs = await git(["for-each-ref", "--format=%(refname)", "refs/abc-claude/"]);
  for (const ref of refs.ok ? refs.out.split("\n").filter(Boolean) : []) {
    if (!used.has(ref.slice("refs/abc-claude/".length))) await git(["update-ref", "-d", ref]);
  }
  for (const snap of Object.keys(book.ignored ?? {})) if (!used.has(snap)) delete book.ignored![snap];
  save();
}

// --- names ---

const forbidden = FORBIDDEN.map(forbiddenRe);
const isForbidden = (p: string) => forbidden.some((re) => re.test(p));

// A file as the person can tell what it is: what part of the app it belongs to, and its name.
async function labelOf(p: string): Promise<string> {
  const rel = path.relative(root, await onDisk(p)).split(path.sep).join("/");
  const name = path.posix.basename(p);
  for (const cli of FORMAT_CLIS as Cli[]) {
    const m = rel.startsWith(`${cli.scriptsDir}/`) && /^([a-z0-9-]+)\.json$/.exec(rel.slice(cli.scriptsDir.length + 1));
    if (m) return `${capital(cli.words.short)} “${scriptName(cli, m[1])}”`;
  }
  const set = /^src\/sets\/([^/]+)\//.exec(rel);
  if (set) return `Bộ chữ ${set[1]}: ${name}`;
  const format = /^src\/formats\/([^/]+)\//.exec(rel);
  const cli = format ? (FORMAT_CLIS as Cli[]).find((c) => c.id === format[1]) : undefined;
  if (cli) return `Dạng video ${cli.title}: ${name}`;
  const groups: [RegExp, string][] = [
    [/(^|\/)\.git(?:ignore|attributes)$/, "Danh sách file git bỏ qua"],
    [/^(app\/web\/|src\/ui\/)/, "Giao diện trang"],
    [/^app\/server\//, "Máy chủ của ứng dụng"],
    [/^scripts\//, "Lệnh chạy ngầm"],
    [/^src\//, "Phần dựng video"],
    [/^public\//, "Hình và tiếng của video"],
    [/\.md$/i, "Hướng dẫn"],
  ];
  return `${groups.find(([re]) => re.test(rel))?.[1] ?? "File"}: ${name}`;
}

// --- turns ---

export type TurnEnd = {
  chatId: string;
  // the turn's text and the question it answered (the summary comes from the first, else from the second)
  text: string;
  question: string;
  // why the turn ended before Claude finished: stopped by the person, a limit, or the app stopping
  stopped?: "user" | "turns" | "time" | "app";
};

// 409 for a chat that may not ask now: another chat's turn runs, or another chat's change waits for a decision.
// chatId null = a new chat.
export function refuseOther(chatId: string | null): Res | null {
  const pending = pendingOne();
  const turn = book.turn;
  const say = (problem: string, other: string, next: string): Res => ({ status: 409, json: { problem, chatId: other, error: { what: problem, next } } });
  if (turn && turn.chatId !== chatId) return say(BUSY_OTHER, turn.chatId, "Đợi Claude xong ở cuộc đó rồi gửi.");
  if (pending && pending.chatId !== chatId) return say(PENDING_OTHER, pending.chatId, "Mở cuộc đó, bấm “Giữ và gửi lên” hoặc “Bỏ hết”, rồi gửi lại.");
  if (pending?.state === "checking") return say(CHECKING, pending.chatId, "Đợi xong rồi gửi.");
  return null;
}

/** whether chat `chatId` has a turn running, or a change waiting for a decision (it may not be deleted then) */
export function holdsChat(chatId: string): "turn" | "change" | null {
  if (book.turn?.chatId === chatId) return "turn";
  return pendingOne()?.chatId === chatId ? "change" : null;
}

const HOLD = { what: "Claude đang sửa ứng dụng nên chưa lưu được thay đổi này.", next: "Đợi Claude trả lời xong rồi làm lại." };
// what a job of the queue that waits for the turn says
const WAIT = "Đợi Claude sửa xong";

// A job of the queue other than Claude's own runs: what it writes would look like Claude's change.
const othersRunning = () => listJobs().some((j) => j.state === "running" && j.lane !== "claude");

/**
 * A turn of chat `chatId` starts: taken at once (before anything is awaited, so no other chat gets past refuseOther),
 * then the snapshot. Returns whether the turn's changes can be followed: a turn that cannot be gets no tool that
 * writes. That is so when git is not there, and when a job of the queue runs (readsOnly says so: Claude is told it
 * cannot change files now). Until the turn ends (endTurn) the app's own writes of scripts and pictures wait, and so do
 * the jobs of the queue that are not Claude's.
 */
export async function startTurn(chatId: string): Promise<boolean> {
  const turn: Turn = { chatId, snapshot: null, at: Date.now() };
  book.turn = turn;
  if (othersRunning()) {
    turn.reads = true;
    return false;
  }
  holdWrites(HOLD);
  holdLanes(WAIT);
  try {
    const snap = await checkpoint("abc: before a Claude turn");
    if (book.turn !== turn) return false; // cancelled while the snapshot was taken
    turn.snapshot = snap;
    save();
    return true;
  } catch (err) {
    console.error(`Claude: no snapshot before the turn, so it may only read (${err instanceof Error ? err.message : String(err)})`);
    holdWrites(null);
    holdLanes(null);
    return false;
  }
}

/** whether the turn of chat `chatId` may only read because a job of the queue was running when it started */
export const readsOnly = (chatId: string) => book.turn?.chatId === chatId && book.turn.reads === true;

function release(): void {
  delete book.turn;
  holdWrites(null);
  holdLanes(null);
}

/** a turn that did not start after all (its job could not be added) */
export function cancelTurn(chatId: string): void {
  if (book.turn?.chatId !== chatId) return;
  release();
  save();
  void prune().catch(() => {});
}

const SUMMARY = /^[ \t*_]*TÓM TẮT[ \t*_]*:[ \t*_]*(.+?)[ \t*_]*$/gim;

const isRuleFile = (p: string) => /(^|\/)\.git(?:ignore|attributes)$/.test(p);

/**
 * The files that say what git ignores, back as they were at snapshot `snap`, before anything else is looked at: a
 * changed one back, a new one gone (also one that ignores itself). Returns the notes.
 */
async function rulesBack(snap: string): Promise<string[]> {
  const t = await top();
  const before = [...(await filesOf(snap))].filter(isRuleFile);
  const was = ignoredAt(snap);
  const seen = (await must(["-C", t, "ls-files", "-z", "-c", "-o", "--exclude-standard"], { timeout: 300_000 })).split("\0").filter(isRuleFile);
  // what git ignores now and did not before: a new rule file may hide itself
  const hidden: string[] = [];
  for (const e of await ignoredNow()) {
    if (under(was, e)) continue;
    if (!e.endsWith("/")) {
      if (isRuleFile(e)) hidden.push(e);
      continue;
    }
    for (const f of fs.readdirSync(path.join(t, e), { recursive: true, encoding: "utf8" }).slice(0, 20_000)) {
      const rel = `${e}${f.split(path.sep).join("/")}`;
      if (isRuleFile(rel)) hidden.push(rel);
    }
  }
  const notes: string[] = [];
  const keep = [...(await never()), ...was];
  for (const p of new Set([...before, ...seen, ...hidden])) {
    const file = path.join(t, ...p.split("/"));
    const there = fs.existsSync(file);
    if (before.includes(p)) {
      const old = await must(["rev-parse", `${snap}:${p}`]);
      const now = there ? await must(["hash-object", "--no-filters", "--", file]) : "";
      if (now === old) continue;
      await must(["-C", t, "restore", `--source=${snap}`, "--worktree", "--pathspec-from-file=-", "--pathspec-file-nul"], { input: p });
    } else if (there && !under(keep, p)) fs.rmSync(file, { force: true });
    else continue;
    notes.push(`Claude đã sửa ${await labelOf(p)}, file không được sửa; ứng dụng đã trả file đó về như cũ.`);
  }
  return notes;
}

/**
 * The turn of chat `chatId` ended: what it changed is added to the chat's change (a new one when it has none
 * pending). Returns the change the turn's message carries (null: nothing changed, now or before) and whether the
 * server must restart to run code the turn changed.
 */
export async function endTurn(end: TurnEnd): Promise<{ changeId: string | null; restart: boolean }> {
  const turn = book.turn;
  if (!turn || turn.chatId !== end.chatId) return { changeId: null, restart: false };
  try {
    if (!turn.snapshot) return { changeId: null, restart: false };
    const notes = await rulesBack(turn.snapshot);
    const was = ignoredAt(turn.snapshot);
    const after = await snapshot("abc: after a Claude turn", was);
    const d = await delta(turn.snapshot, after);
    // a file git did not track before the turn is the user's own: never part of a change
    const tracked = await trackedAt(turn.snapshot);
    // (one an earlier turn of the same change made is Claude's, though git does not track it yet)
    const made = pendingOne()?.base ?? {};
    for (const [p, s] of d) {
      if (s === "A" || tracked.has(p) || p in made) continue;
      d.delete(p);
      notes.push(`Claude đã đụng tới ${await labelOf(p)}, một file riêng của máy này (chưa có trong dự án chung), nên file đó không nằm trong thay đổi: không được gửi lên, và “Bỏ hết” không trả nó về.`);
    }
    // a turn that changed nothing leaves the card where it is
    if (!d.size && !notes.length) return { changeId: null, restart: false };
    let c = pendingOne();
    if (c && c.chatId !== end.chatId) throw new Error("a change of another chat waits");
    // forbidden files go back at once
    const bad = [...d.keys()].filter(isForbidden);
    if (bad.length) {
      await putBack(turn.snapshot, bad, d);
      for (const p of bad) {
        d.delete(p);
        notes.push(`Claude đã sửa ${await labelOf(p)}, file không được sửa; ứng dụng đã trả file đó về như cũ.`);
      }
    }
    if (!c && !d.size) {
      // nothing to decide, only what the app put back or left out: said on the turn
      if (!notes.length) return { changeId: null, restart: false };
      const said: Stored = { id: crypto.randomUUID(), chatId: end.chatId, summary: "Không còn gì để giữ", files: [], state: "discarded", at: Date.now(), base: {}, notes };
      book.changes.unshift(said);
      save();
      tell(said);
      return { changeId: said.id, restart: false };
    }
    if (!c) {
      c = { id: crypto.randomUUID(), chatId: end.chatId, summary: "", files: [], state: "pending", at: Date.now(), base: {} };
      book.changes.unshift(c);
    }
    for (const p of d.keys()) c.base[p] ??= turn.snapshot;
    const now = bad.length ? await snapshot("abc: after a Claude turn", was) : after;
    await refresh(c, now);
    const summary = [...end.text.matchAll(SUMMARY)].pop()?.[1];
    if (summary) c.summary = summary.replace(/[.。]+$/, "").slice(0, 200);
    if (!c.summary) c.summary = `Sửa theo yêu cầu: ${end.question.replace(/\s+/g, " ").trim().slice(0, 80)}`;
    if (end.stopped === "turns" || end.stopped === "time") notes.push(`Claude đã dừng vì làm quá ${end.stopped === "turns" ? "nhiều bước" : "20 phút"}; phần đã sửa vẫn ở đây để bạn giữ hay bỏ.`);
    if (end.stopped === "app") notes.push("Ứng dụng đã tắt khi Claude đang sửa; phần đã sửa vẫn ở đây để bạn giữ hay bỏ.");
    const restart = await needsRestart([...d.keys()]);
    if (restart && running()) notes.push("Ứng dụng sẽ tự khởi động lại khi việc đang chạy trong hàng đợi xong, để dùng phần máy chủ vừa sửa.");
    if (notes.length) c.notes = [...(c.notes ?? []), ...notes].slice(-NOTES);
    c.at = Date.now();
    delete c.problem;
    if (!c.files.length) {
      // Claude put everything back itself: nothing left to decide
      c.state = "discarded";
    }
    save();
    tell(c);
    return { changeId: c.state === "pending" ? c.id : null, restart };
  } catch (err) {
    console.error(err);
    return { changeId: null, restart: false };
  } finally {
    release();
    save();
    await prune().catch(() => {});
  }
}

// The files of a change as they are now against their bases; a file back as it was leaves the list. Also: which
// held edits of this machine from before (from the last commit to the base), and how many other commits of this
// machine are not sent yet.
async function refresh(c: Stored, now: string): Promise<void> {
  const byBase = new Map<string, string[]>();
  for (const [p, b] of Object.entries(c.base)) byBase.set(b, [...(byBase.get(b) ?? []), p]);
  const files: ChangeFile[] = [];
  const base: Record<string, string> = {};
  for (const [b, paths] of byBase) {
    const d = await delta(b, now);
    const parent = await git(["rev-parse", "-q", "--verify", `${b}^1`]);
    const earlier = parent.ok ? await delta(parent.out.trim(), b) : new Map();
    for (const p of paths) {
      const s = d.get(p);
      if (!s) continue;
      base[p] = b;
      files.push({ path: p, label: await labelOf(p), kind: s === "A" ? "added" : s === "D" ? "removed" : "changed", ...(earlier.has(p) ? { earlier: true } : {}) });
    }
  }
  c.base = base;
  c.files = files.sort((a, b) => a.path.localeCompare(b.path));
  const others = (await unsentCommits()).filter((u) => u.hash !== c.commit).length;
  if (others) c.others = others;
  else delete c.others;
}

// --- restarting ---

const running = () => listJobs().some((j) => j.state === "running");
const RESCUE = path.join(root, "scripts", "claude", "rescue.mjs");
// how long the server started again has to answer
const START_WITHIN_S = 90;
let restartWanted = false;

// Whether a file (from the top) is code the server runs now.
async function needsRestart(paths: string[]): Promise<boolean> {
  const t = await top();
  return paths.some((p) => {
    const file = path.join(t, ...p.split("/"));
    const rel = path.relative(root, file).split(path.sep).join("/");
    return /^app\/server\//.test(rel) || /^scripts\/lib\//.test(rel) || loadedFiles.has(file);
  });
}

/**
 * The server starts again to run the code that changed: at once when no job runs, else when the running ones end
 * (no waiting job starts meanwhile; the lanes stay paused after the start, as after any restart).
 */
export function restartWhenIdle(): void {
  if (restartWanted) return;
  restartWanted = true;
  pauseLanes();
  maybeRestart();
}

function maybeRestart(): void {
  if (!restartWanted || running()) return;
  console.log("Claude đã sửa phần máy chủ: ứng dụng khởi động lại…");
  publish("restarting", null);
  try {
    fs.writeFileSync(RESTART_MARK, JSON.stringify({ at: Date.now() }) + "\n");
  } catch (err) {
    console.error(err);
  }
  // a server that does not answer soon after is stopped, so that the launcher drops the change that broke it
  // (scripts/claude/rescue.mjs, which only does so while a change of Claude waits)
  try {
    spawn(process.execPath, [RESCUE, "--watch", String(process.pid), String(START_WITHIN_S)], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  } catch (err) {
    console.error(err);
  }
  // a moment for the event to reach the pages
  setTimeout(() => process.exit(RESTART_CODE), 300);
}

onJobEnd(() => setImmediate(maybeRestart));

// --- keeping ---

function npm(): { cmd: string; pre: string[]; shell: boolean } {
  const own = process.env.npm_execpath;
  if (own && own.endsWith(".js") && fs.existsSync(own)) return { cmd: process.execPath, pre: [own], shell: false };
  if (!win) return { cmd: "npm", pre: [], shell: false };
  const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  if (fs.existsSync(cli)) return { cmd: process.execPath, pre: [cli], shell: false };
  return { cmd: "npm.cmd", pre: [], shell: true };
}

function lint(): Promise<Out> {
  const n = npm();
  return new Promise((resolve) => {
    execFile(n.cmd, [...n.pre, "run", "lint"], { cwd: root, timeout: 15 * 60_000, shell: n.shell, windowsHide: true, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) =>
      resolve({ ok: !err, out: String(stdout), err: String(stderr) }),
    );
  });
}

const tail = (s: string, n = 40) => s.trim().split(/\r?\n/).slice(-n).join("\n");

// What must not leave this machine in a line Claude added: keys and tokens, e-mail addresses, this machine's own paths.
const SECRETS: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "một khoá bí mật"],
  [/\bsk-ant-[A-Za-z0-9_-]{16,}/, "một khoá Claude"],
  [/\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/, "một khoá bí mật"],
  [/\bAKIA[0-9A-Z]{16}\b/, "một khoá bí mật"],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/, "một mã đăng nhập GitHub"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, "một khoá bí mật"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, "một khoá bí mật"],
  [/\b(?:api[_-]?key|secret|token|password|passwd)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i, "một mật khẩu hay khoá bí mật"],
  [/(?:\/Users\/(?!Shared\/)[^/\s"'`]+\/|\/home\/[^/\s"'`]+\/|[A-Za-z]:\\\\?Users\\\\?[^\\\s"'`]+)/, "một đường dẫn riêng của máy này"],
];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const EMAIL_OK = /(?:@(?:example\.(?:com|org|net)|[a-z0-9.-]+\.invalid|users\.noreply\.github\.com)$|^noreply@)/i;

// What a line holds of SECRETS, or null.
function secretIn(text: string): string | null {
  const hit = SECRETS.find(([re]) => re.test(text));
  if (hit) return hit[1];
  if ((text.match(EMAIL) ?? []).some((e) => !EMAIL_OK.test(e))) return "một địa chỉ e-mail";
  return null;
}

type Hit = { file: string; line: number; what: string; commit?: string };

// The first added line of a diff (or of `git log -p`, each commit after a line "\x01<subject>", its message lines
// looked at too) that holds something of SECRETS.
function scan(diff: string): Hit | null {
  let file = "";
  let line = 0;
  let commit: string | undefined;
  let message = false;
  for (const l of diff.split("\n")) {
    if (l.startsWith("\x01")) {
      commit = l.slice(1);
      message = true;
      file = "";
      const what = secretIn(commit);
      if (what) return { file: "", line: 0, what, commit };
    } else if (l.startsWith("diff --git ")) message = false;
    else if (message) {
      const what = secretIn(l);
      if (what) return { file: "", line: 0, what, commit };
    } else if (l.startsWith("+++ ")) file = l.slice(4).replace(/^b\//, "");
    else if (l.startsWith("@@")) line = Number(/\+(\d+)/.exec(l)?.[1] ?? 0) - 1;
    else if (l.startsWith("+")) {
      line++;
      const what = secretIn(l.slice(1));
      if (what) return { file, line, what, ...(commit ? { commit } : {}) };
    }
  }
  return null;
}

/**
 * Something of SECRETS in what "Giữ và gửi lên" would send: the change's summary, its files from the last commit to
 * now (the whole of an added file, and edits made on this machine before Claude's in the same file), and every commit
 * of this machine not sent yet.
 */
async function findSecret(c: Stored, now: string): Promise<Hit | null> {
  const summary = secretIn(c.summary);
  if (summary) return { file: "", line: 0, what: summary, commit: `claude: ${c.summary}` };
  const paths = c.files.map((f) => f.path);
  const head = await git(["rev-parse", "-q", "--verify", "HEAD^{commit}"]);
  // no commit yet: git's empty tree
  const from = head.ok ? head.out.trim() : "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
  if (paths.length) {
    const own = scan(await must(["-C", await top(), "diff", "--no-color", "--no-ext-diff", "-U0", "--no-renames", from, now, "--", ...paths]));
    if (own) return own;
  }
  const up = await git(["rev-parse", "-q", "--verify", "@{u}"]);
  if (!up.ok) return null;
  const log = await must(["-C", await top(), "log", "--reverse", "-p", "-U0", "--no-color", "--no-ext-diff", "--no-renames", "--format=%x01%s%n%b", "@{u}..HEAD"]);
  return scan(log);
}

// The commit of a change: HEAD and the change's files as they are now, nothing else (through a separate index, so the
// user's own staged and unstaged work stays as it is). Not on HEAD yet: see keep.
async function commitOf(c: Stored): Promise<{ commit: string; head: string; paths: string[] }> {
  const tmp = path.join(os.tmpdir(), `abc-claude-index-${crypto.randomBytes(6).toString("hex")}`);
  try {
    const env = { GIT_INDEX_FILE: tmp };
    const head = await must(["rev-parse", "HEAD"]);
    const inHead = await filesOf(head);
    // a file removed that the last commit does not have: nothing to commit for it
    const paths = c.files.filter((f) => f.kind !== "removed" || inHead.has(f.path)).map((f) => f.path);
    await must(["read-tree", head], { env });
    if (paths.length) await must(["-C", await top(), "add", "-A", "--pathspec-from-file=-", "--pathspec-file-nul"], { env, input: paths.join("\0") });
    const tree = await must(["write-tree"], { env });
    const commit = await must(["commit-tree", tree, "-p", head, "-m", `claude: ${c.summary}`], { env: ident });
    return { commit, head, paths };
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

// The commits of this machine not sent up yet, from the oldest: hash, subject, author time.
async function unsentCommits(): Promise<{ hash: string; key: string }[]> {
  const r = await git(["log", "--reverse", "--format=%H%x00%s%x00%at", "@{u}..HEAD"]);
  if (!r.ok) return [];
  return r.out
    .split("\n")
    .filter(Boolean)
    .map((l) => {
      const [hash, subject, at] = l.split("\0");
      return { hash, key: `${subject}\0${at}` };
    });
}

/**
 * The changes' commits after they were made again (on top of what came from the network, an update, an undo of an
 * earlier one): found by their subject and author time, which are kept. `before` = the commits of unsentCommits
 * before it.
 */
export async function followRebase(before: { hash: string; key: string }[]): Promise<void> {
  const after = new Map((await unsentCommits()).map((c) => [c.key, c.hash]));
  const moved = new Map(before.map((c) => [c.hash, after.get(c.key)]));
  for (const c of book.changes) {
    if (c.commit && moved.get(c.commit)) c.commit = moved.get(c.commit);
    if (c.revert && moved.get(c.revert)) c.revert = moved.get(c.revert);
  }
  save();
}
export { unsentCommits };

/** whether every commit in `commits` is one the app made for Claude and has not sent up yet (an update may move them) */
export function onlyClaudeCommits(commits: string[]): boolean {
  const mine = new Set(book.changes.flatMap((c) => [...(c.state === "local" && c.commit ? [c.commit] : []), ...(c.unsent && c.revert ? [c.revert] : [])]));
  return commits.length > 0 && commits.every((h) => mine.has(h));
}

/**
 * Commits made again, the oldest first, on top of `onto`: each one's changes merged in git's objects only (no file of
 * the working tree is touched), with its message, author and dates. A merge commit, or changes that meet, stop it.
 */
export async function replay(commits: string[], onto: string): Promise<{ head: string } | { conflict: string }> {
  let at = onto;
  for (const c of commits) {
    const parents = (await must(["rev-list", "--parents", "-n", "1", c])).split(" ").slice(1);
    if (parents.length !== 1) return { conflict: `${c.slice(0, 7)}: a merge` };
    const m = await git(["merge-tree", "--write-tree", "--name-only", `--merge-base=${parents[0]}`, at, c]);
    if (!m.ok) return { conflict: `${c.slice(0, 7)}:\n${m.out.trim() || m.err.trim()}` };
    const tree = m.out.split("\n")[0].trim();
    const [an, ae, ad, cn, ce] = (await must(["log", "-1", "--date=raw", "--format=%an%x00%ae%x00%ad%x00%cn%x00%ce", c])).split("\0");
    const message = (await git(["log", "-1", "--format=%B", c])).out;
    at = await must(["commit-tree", tree, "-p", at], {
      input: message,
      env: { GIT_AUTHOR_NAME: an, GIT_AUTHOR_EMAIL: ae, GIT_AUTHOR_DATE: ad, GIT_COMMITTER_NAME: cn, GIT_COMMITTER_EMAIL: ce },
    });
  }
  return { head: at };
}

/**
 * HEAD from commit `from` to commit `to`, the files that differ between them with it (as git checkout does): the
 * user's work in other files, staged or not, stays as it is; work in one of those files refuses it, nothing moved.
 */
export async function moveHead(from: string, to: string): Promise<Out> {
  const r = await git(["read-tree", "-m", "-u", from, to], { timeout: 300_000 });
  if (!r.ok) return r;
  return git(["update-ref", "-m", "abc: Claude", "HEAD", to, from]);
}

// The files that differ between two commits (paths from the top).
async function namesBetween(a: string, b: string): Promise<string[]> {
  return (await must(["diff", "--name-only", "-z", "--no-renames", a, b])).split("\0").filter(Boolean);
}

// The files with uncommitted work in them: changed from the last commit (staged or not), and the untracked ones.
async function dirtyFiles(): Promise<Set<string>> {
  const changed = await must(["diff", "--name-only", "-z", "--no-renames", "HEAD"]);
  const added = await must(["-C", await top(), "ls-files", "-z", "-o", "--exclude-standard"]);
  return new Set([...changed.split("\0"), ...added.split("\0")].filter(Boolean));
}

const NO_UPSTREAM: Problem = { kind: "push", text: "Thư mục dự án không gắn với bản trên mạng nên chưa gửi lên được.", fix: "Nhờ người cài máy xem." };
const AGAIN = "Bấm “Thử gửi lại”; thay đổi vẫn được giữ trên máy này.";

/**
 * The commits of this machine sent up. What came from the network first: when it touches a file with uncommitted
 * work, nothing moves (said in plain words); else this machine's commits are made again on top of it (replay), HEAD
 * and the files it changed follow. Then git push, and a look that the network has HEAD now. Returns a problem, or
 * null when they are up.
 */
async function sendUp(): Promise<Problem | null> {
  const up = await git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  const slash = up.out.trim().indexOf("/");
  if (!up.ok || slash < 1) return NO_UPSTREAM;
  const remote = up.out.trim().slice(0, slash);
  const branch = up.out.trim().slice(slash + 1);
  const fetched = await git(["fetch", "--quiet", remote, branch], { timeout: 180_000 });
  if (!fetched.ok) {
    console.error(fetched.err);
    return pushProblem(fetched);
  }
  const theirs = await must(["rev-parse", "FETCH_HEAD^{commit}"]);
  const head = await must(["rev-parse", "HEAD"]);
  if (!(await git(["merge-base", "--is-ancestor", theirs, head])).ok) {
    const base = await must(["merge-base", head, theirs]);
    const dirty = await dirtyFiles();
    const hit = (await namesBetween(base, theirs)).filter((p) => dirty.has(p));
    if (hit.length) {
      return {
        kind: "push",
        text: "Bản trên mạng vừa đổi đúng những file đang có sửa đổi chưa lưu trên máy này, nên chưa gửi lên được.",
        fix: "Thay đổi vẫn được giữ trên máy này. Vào Cài đặt bấm “Cập nhật ứng dụng”, xong rồi bấm “Thử gửi lại”.",
        detail: hit.slice(0, 20).join("\n"),
      };
    }
    const before = await unsentCommits();
    const mine = (await must(["rev-list", "--reverse", `${theirs}..${head}`])).split("\n").filter(Boolean);
    const r = await replay(mine, theirs);
    if ("conflict" in r) {
      return { kind: "push", text: "Bản trên mạng có thay đổi đụng vào cùng chỗ nên chưa gửi lên được.", fix: "Nhờ người cài máy gộp giúp; thay đổi vẫn được giữ trên máy này.", detail: tail(r.conflict, 20) };
    }
    const moved = await moveHead(head, r.head);
    if (!moved.ok) {
      console.error(moved.err);
      return { kind: "push", text: "Chưa đưa được bản mới trên mạng vào máy này nên chưa gửi lên.", fix: AGAIN, detail: tail(moved.err || moved.out, 20) };
    }
    await followRebase(before);
  }
  const now = await must(["rev-parse", "HEAD"]);
  // nothing half-merged goes up
  const unmerged = await must(["diff", "--name-only", "--diff-filter=U"]);
  const going = await namesBetween(theirs, now);
  const marked = going.length ? await git(["-C", await top(), "grep", "-l", "-I", "-e", "^<<<<<<< ", "-e", "^>>>>>>> ", now, "--", ...going]) : null;
  if (unmerged || marked?.ok) {
    return { kind: "push", text: "Mã trên máy này còn chỗ gộp dở nên chưa gửi lên.", fix: "Nhờ người cài máy xem; thay đổi vẫn được giữ trên máy này.", detail: tail(unmerged || marked?.out || "", 20) };
  }
  const pushed = await git(["push", remote, `${now}:refs/heads/${branch}`], { timeout: 180_000 });
  if (!pushed.ok) {
    console.error(pushed.err);
    return pushProblem(pushed);
  }
  const there = await git(["ls-remote", remote, `refs/heads/${branch}`], { timeout: 60_000 });
  if (!there.ok || there.out.split(/\s/)[0] !== now) {
    return { kind: "push", text: "Chưa thấy thay đổi trên bản trên mạng.", fix: AGAIN, detail: tail(there.err || there.out || pushed.err, 20) };
  }
  // the remote-tracking branch knows it too (a push to a remote with a fetch rule moves it; this is in case not)
  await git(["update-ref", `refs/remotes/${remote}/${branch}`, now]);
  // what came from the network may be code the server runs
  if (head !== now) {
    const brought = await git(["diff", "--name-only", "-z", "--no-renames", `${head}...${now}`]);
    if (brought.ok && (await needsRestart(brought.out.split("\0").filter(Boolean)))) restartWhenIdle();
  }
  return null;
}

function pushProblem(r: Out): Problem {
  const detail = tail(r.err || r.out, 20);
  if (GIT_DENIED.test(r.err)) return { kind: "push", text: "Máy này chưa được phép gửi lên (chưa đăng nhập git hoặc không có quyền).", fix: "Nhờ người cài máy đăng nhập git, rồi bấm “Thử gửi lại”.", detail };
  if (GIT_NETWORK.test(r.err)) return { kind: "push", text: "Không gửi lên được vì mạng.", fix: `Kiểm tra mạng rồi bấm “Thử gửi lại”. ${AGAIN}`, detail };
  return { kind: "push", text: "Chưa gửi lên được.", fix: AGAIN, detail };
}

let working = false;

// Everything of this machine is up: each change kept here is now sent, each undoing too.
function sent(): void {
  for (const x of book.changes) {
    const was = x.state === "local" || x.unsent || x.problem?.kind === "push";
    if (x.state === "local") x.state = "pushed";
    x.unsent = false;
    if (x.problem?.kind === "push") delete x.problem;
    if (was) tell(x);
  }
}

const isAncestor = async (a: string, b: string) => (await git(["merge-base", "--is-ancestor", a, b])).ok;

async function keep(c: Stored): Promise<void> {
  const step = (s: string) => {
    c.step = s;
    tell(c);
  };
  const back = (problem: Problem) => {
    c.state = "pending";
    c.problem = problem;
  };
  try {
    step("Đang kiểm tra mã…");
    const l = await lint();
    if (!l.ok) {
      back({ kind: "lint", text: "Phần kiểm tra mã báo lỗi nên chưa gửi lên.", fix: "Bấm “Nhờ Claude sửa cho qua kiểm tra”.", detail: tail(`${l.out}\n${l.err}`) });
      return;
    }
    step("Đang xem có thông tin riêng nào lọt vào không…");
    const was = [...new Set(Object.values(c.base))].flatMap(ignoredAt);
    const now = await snapshot("abc: a Claude change to keep", was);
    await refresh(c, now);
    if (!c.files.length) {
      c.state = "discarded";
      return;
    }
    // never the app's data, nor what git ignored before the turn or ignores now
    const out = await never();
    const ignoredNowToo = new Set(
      (await git(["-C", await top(), "check-ignore", "-z", "--stdin"], { input: c.files.map((f) => f.path).join("\0") })).out.split("\0").filter(Boolean),
    );
    const astray = c.files.find((f) => under(out, f.path) || under(ignoredAt(c.base[f.path]), f.path) || ignoredNowToo.has(f.path));
    if (astray) {
      back({
        kind: "other",
        text: `${await labelOf(astray.path)} nằm trong thư mục dữ liệu hay thư mục riêng của máy này, nên thay đổi không được gửi lên.`,
        fix: "Bấm “Bỏ hết”, hoặc nhờ người phụ trách dự án xem.",
      });
      return;
    }
    const secret = await findSecret(c, now);
    if (secret) {
      const where = secret.file ? ` (${await labelOf(secret.file)}, dòng ${secret.line})` : "";
      const mine = secret.commit === undefined || secret.commit === `claude: ${c.summary}`;
      back(
        mine
          ? {
              kind: "secret",
              text: `Trong phần sẽ gửi lên có ${secret.what}${where} nên chưa gửi lên.`,
              fix: "Nhờ Claude bỏ chỗ đó ra rồi bấm “Giữ và gửi lên” lại.",
            }
          : {
              kind: "secret",
              text: `Trong một thay đổi khác chưa gửi trên máy này (“${secret.commit}”) có ${secret.what}${where} nên chưa gửi lên.`,
              fix: "Nhờ người phụ trách dự án xem; thay đổi của Claude vẫn chờ ở đây.",
            },
      );
      return;
    }
    step("Đang lưu thay đổi…");
    const made = await commitOf(c);
    // kept before HEAD moves: a server stopped from here finds the commit at its start (local) or not (pending)
    c.commit = made.commit;
    save();
    // HEAD moves only if nothing else moved it meanwhile
    await must(["update-ref", "-m", `claude: ${c.summary}`, "HEAD", made.commit, made.head]);
    // the user's index follows for these files only
    if (made.paths.length) await must(["-C", await top(), "reset", "-q", "--pathspec-from-file=-", "--pathspec-file-nul"], { input: made.paths.join("\0") });
    step("Đang gửi lên…");
    const problem = await sendUp();
    c.state = problem ? "local" : "pushed";
    if (problem) c.problem = problem;
    else sent();
  } catch (err) {
    console.error(err);
    const detail = err instanceof Error ? err.message : String(err);
    if (c.commit && !(await isAncestor(c.commit, "HEAD").catch(() => false))) delete c.commit;
    if (!c.commit) back({ kind: "other", text: "Chưa giữ được thay đổi này.", fix: "Bấm “Giữ và gửi lên” lại; nếu vẫn lỗi, nhờ người cài máy xem.", detail });
    else {
      c.state = "local";
      c.problem = { kind: "other", text: "Đã lưu thay đổi trên máy nhưng chưa gửi lên được.", fix: "Bấm “Thử gửi lại”.", detail };
    }
  } finally {
    delete c.step;
    working = false;
    save();
    tell(c);
    await prune().catch(() => {});
  }
}

// --- at start: a turn the app stopped in the middle, a keep it stopped in the middle ---

/** what a turn stopped by the app found; chats.ts puts its change on the chat's last message */
export async function recoverTurn(): Promise<{ chatId: string; changeId: string | null } | null> {
  for (const c of book.changes) {
    if (c.state !== "checking") continue;
    // stopped in the middle of keeping: committed (HEAD holds it) or not
    const held = c.commit && (await isAncestor(c.commit, "HEAD"));
    c.state = held ? "local" : "pending";
    if (!held) delete c.commit;
    delete c.step;
  }
  save();
  // a change scripts/claude/rescue.mjs dropped from a turn the app stopped in: its card goes on the chat
  const rescued = book.changes.find((c) => c.attach);
  if (rescued) {
    delete rescued.attach;
    save();
    return { chatId: rescued.chatId, changeId: rescued.id };
  }
  const turn = book.turn;
  if (!turn) return null;
  if (!turn.snapshot) {
    delete book.turn;
    save();
    return null;
  }
  const r = await endTurn({ chatId: turn.chatId, text: "", question: "", stopped: "app" });
  return { chatId: turn.chatId, changeId: r.changeId };
}

/** for the update (system.ts): a change still to decide is decided first */
export function refuseWhilePending(): void {
  const c = pendingOne();
  if (book.turn) throw new UserError("Claude đang sửa ứng dụng.", "Đợi Claude trả lời xong rồi bấm cập nhật lại.");
  if (c) throw new UserError("Còn một thay đổi của Claude chưa quyết.", "Mở cuộc trò chuyện đó, bấm “Giữ và gửi lên” hoặc “Bỏ hết”, rồi bấm cập nhật lại.");
}

/** the files of the change waiting for a decision (from the top), not counted as code changed by hand */
export function pendingChange(): { chatId: string; paths: string[] } | null {
  const c = pendingOne();
  return c ? { chatId: c.chatId, paths: c.files.map((f) => f.path) } : null;
}

// --- routes ---

const get = (id: string): Stored => {
  const c = changeOf(id);
  if (!c) throw new UserError("Không tìm thấy thay đổi này.", "Tải lại trang rồi thử lại.");
  return c;
};

route("GET", "/api/changes/pending", () => {
  const c = pendingOne();
  return { json: c ? shown(c) : null };
});

// the one waiting for a decision (also when its chat is gone), what was sent up or kept on this machine, and what was
// undone: newest first
route("GET", "/api/changes", () => ({
  json: book.changes.filter((c) => c.state !== "discarded").map(shown),
}));

// One thing at a time on Claude's changes, never during an update nor during a turn of the chat.
function claim(c: Stored): void {
  refuseWhileUpdating();
  if (working) throw new UserError("Đang làm một việc khác với thay đổi của Claude.", "Đợi một chút rồi bấm lại.");
  if (book.turn?.chatId === c.chatId) throw new UserError("Claude đang trả lời trong cuộc này.", "Đợi Claude xong rồi bấm lại.");
}

const decided = () => new UserError("Thay đổi này đã được quyết rồi.", "Tải lại trang để xem.");

// Lint, a look for secrets, commit, sent up: in the background, its steps told through `change` events.
route("POST", "/api/changes/:id/keep", (req) => {
  const c = get(req.params.id);
  claim(c);
  if (c.state !== "pending") throw c.state === "checking" ? new UserError("Đang gửi thay đổi này rồi.", "Đợi một chút.") : decided();
  working = true;
  c.state = "checking";
  delete c.problem;
  save();
  tell(c);
  void keep(c);
  return { json: {} };
});

// Every file back as it was before the turn that first changed it.
route("POST", "/api/changes/:id/discard", async (req) => {
  const c = get(req.params.id);
  claim(c);
  if (c.state !== "pending") throw decided();
  working = true;
  try {
    const byBase = new Map<string, string[]>();
    for (const [p, b] of Object.entries(c.base)) byBase.set(b, [...(byBase.get(b) ?? []), p]);
    const now = await snapshot("abc: a Claude change to drop", [...byBase.keys()].flatMap(ignoredAt));
    for (const [b, paths] of byBase) await putBack(b, paths, await delta(b, now));
    const restart = await needsRestart(Object.keys(c.base));
    c.state = "discarded";
    delete c.problem;
    save();
    tell(c);
    if (restart) restartWhenIdle();
  } finally {
    working = false;
    await prune().catch(() => {});
  }
  return { json: {} };
});

// Sent up again: a change kept on this machine, or the undoing of one.
route("POST", "/api/changes/:id/push", async (req) => {
  const c = get(req.params.id);
  claim(c);
  if (c.state !== "local" && !c.unsent) throw new UserError("Thay đổi này không còn gì để gửi lên.", "Tải lại trang để xem.");
  working = true;
  try {
    const problem = await sendUp();
    if (problem) {
      c.problem = problem;
      tell(c);
    } else sent();
    save();
  } finally {
    working = false;
  }
  return { json: {} };
});

const LATER = { what: "Không hoàn tác được vì các file của thay đổi này đã được sửa tiếp sau đó.", next: "Nhờ Claude sửa lại cho như cũ trong một cuộc trò chuyện." };
const DIRTY = {
  what: "Không hoàn tác được vì các file của thay đổi này đang có sửa đổi trên máy này chưa lưu.",
  next: "Những sửa đổi đó được giữ nguyên. Nhờ người phụ trách dự án xem.",
};

/**
 * Undo: a change sent up gets a commit that undoes it (made in git's objects on top of HEAD, its files then follow),
 * sent up too. One never sent up is taken out of this machine's commits instead (the later ones made again without
 * it): nothing goes up. Refused in plain words, nothing moved, when a later change touched the same lines or a file
 * of it has uncommitted work.
 */
route("POST", "/api/changes/:id/undo", async (req) => {
  const c = get(req.params.id);
  claim(c);
  if ((c.state !== "pushed" && c.state !== "local") || !c.commit) throw new UserError("Thay đổi này không hoàn tác được.", "Tải lại trang để xem.");
  if (pendingOne()) throw new UserError("Còn một thay đổi của Claude chưa quyết.", "Giữ hoặc bỏ thay đổi đó trước rồi hoàn tác.");
  working = true;
  const refused = (why: { what: string; next: string }, detail: string) => {
    c.problem = { kind: "other", text: why.what, fix: why.next, detail: tail(detail, 20) };
    save();
    tell(c);
  };
  try {
    const head = await must(["rev-parse", "HEAD"]);
    const commit = c.commit;
    if (!(await isAncestor(commit, head))) throw new UserError("Thay đổi này không còn trên máy này.", "Tải lại trang để xem.");
    const up = await git(["rev-parse", "-q", "--verify", "@{u}"]);
    const onNetwork = up.ok && (await isAncestor(commit, up.out.trim()));
    const before = await unsentCommits();
    if (!onNetwork) {
      // never sent: out of this machine's commits
      const later = (await must(["rev-list", "--reverse", `${commit}..${head}`])).split("\n").filter(Boolean);
      const r = await replay(later, `${commit}^`);
      if ("conflict" in r) {
        refused(LATER, r.conflict);
        return { json: {} };
      }
      const moved = await moveHead(head, r.head);
      if (!moved.ok) {
        refused(DIRTY, moved.err || moved.out);
        return { json: {} };
      }
      await followRebase(before);
      c.state = "undone";
      c.unsent = false;
      delete c.problem;
      save();
      tell(c);
    } else {
      const subject = await must(["log", "-1", "--format=%s", commit]);
      const m = await git(["merge-tree", "--write-tree", "--name-only", `--merge-base=${commit}`, head, `${commit}^`]);
      if (!m.ok) {
        refused(LATER, m.out || m.err);
        return { json: {} };
      }
      const undo = await must(["commit-tree", m.out.split("\n")[0].trim(), "-p", head], { env: ident, input: `Revert "${subject}"\n\nThis reverts commit ${commit}.\n` });
      const moved = await moveHead(head, undo);
      if (!moved.ok) {
        refused(DIRTY, moved.err || moved.out);
        return { json: {} };
      }
      c.revert = undo;
      c.state = "undone";
      c.unsent = true;
      delete c.problem;
      save();
      tell(c);
      const problem = await sendUp();
      if (problem) {
        c.problem = problem;
        tell(c);
      } else sent();
      save();
    }
    if (await needsRestart(c.files.map((f) => f.path))) restartWhenIdle();
  } finally {
    working = false;
  }
  return { json: {} };
});
