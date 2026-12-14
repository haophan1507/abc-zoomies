// What Claude changes in the app from a chat (chats.ts asks, scripts/lib/claude.mjs "edit" lets it), kept apart until
// the person decides: "Giữ và gửi lên" or "Bỏ hết", and later "Hoàn tác".
// - Before a turn the whole working tree is taken as it is (a snapshot: a commit made through a separate index, so
//   the files git does not track yet are in it too and gitignored ones never are; the user's own index, files and
//   uncommitted work are not touched). After the turn a new snapshot says what the turn changed; a file of the
//   forbidden list it changed is put back at once, with a note.
// - A change = every file Claude changed in one chat until it is decided, each with the snapshot from before the
//   turn that first touched it (its base). One change waits for a decision at a time, in one chat.
// - Keep: lint, a look for secrets in the lines Claude added, a commit of those files only ("claude: <summary>", a
//   fixed author), git pull --rebase, git push. Each failure is said in plain words and leaves the change on this
//   machine (pending before the commit, local after it) to be tried again.
// - Discard: each file back to its base (a file the change added goes). Undo: git revert, then send it up.
// - A change to the code the server runs restarts the server once no job runs (exit code RESTART_CODE: the launchers
//   start it again).
// The changes are kept in <ABC_DATA>/changes.json; the snapshots are kept from git's clean-up by refs/abc-claude/*.
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FORBIDDEN } from "../../scripts/lib/claude.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { FORMAT_CLIS } from "../../src/formats/cli.ts";
import { capital } from "../../src/formats/cliTypes.ts";
import { publish } from "./bus.ts";
import { scriptName, type Cli } from "./catalog.ts";
import { GIT_DENIED, GIT_NETWORK } from "./changes.ts";
import { route, UserError, type Res } from "./http.ts";
import { listJobs, onJobEnd, pauseLanes } from "./jobs.ts";
import { loadedFiles } from "./loaded.ts";
import { readJson, writeJson } from "./store.ts";
import { holdWrites, refuseWhileUpdating } from "./updating.ts";

// --- the contract with the page ---

export type ChangeFile = { path: string; label: string; kind: "added" | "changed" | "removed" };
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
};

// What is kept: the base of each file (path from the top of the repository -> the snapshot from before the turn that
// first changed it), the commit that undid it, and whether that one is still to be sent up.
type Stored = Change & { base: Record<string, string>; revert?: string; unsent?: boolean };
// turn: the chat whose turn runs now and the snapshot from before it (null while it is being taken)
type Book = { changes: Stored[]; turn?: { chatId: string; snapshot: string | null; at: number } };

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
  return { changes: Array.isArray(b?.changes) ? b.changes : [], ...(b?.turn ? { turn: b.turn } : {}) };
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

/** The working tree as it is now, gitignored files left out, as a commit kept by a ref. Nothing of the user's is touched. */
async function snapshot(label: string): Promise<string> {
  const index = path.resolve(await top(), await must(["-C", await top(), "rev-parse", "--git-path", "index"]));
  const tmp = path.join(os.tmpdir(), `abc-claude-index-${crypto.randomBytes(6).toString("hex")}`);
  try {
    // a copy of the real index: git only reads again the files whose time or size changed
    if (fs.existsSync(index)) fs.copyFileSync(index, tmp);
    const env = { GIT_INDEX_FILE: tmp };
    await must(["-C", await top(), "add", "-A", "--", "."], { env, timeout: 300_000 });
    const tree = await must(["-C", await top(), "write-tree"], { env });
    const head = await git(["rev-parse", "-q", "--verify", "HEAD^{commit}"]);
    const commit = await must(["commit-tree", tree, ...(head.ok ? ["-p", head.out.trim()] : []), "-m", label], { env: ident });
    await must(["update-ref", `refs/abc-claude/${commit}`, commit]);
    return commit;
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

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

// Files back as they are in commit `from` (one there is not, goes), and folders left empty by that go too.
async function putBack(from: string, paths: string[], d: Delta): Promise<void> {
  const known = paths.filter((p) => d.get(p) !== "A");
  const added = paths.filter((p) => d.get(p) === "A");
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
}

// --- names ---

const forbidden = FORBIDDEN.map((f) => new RegExp(`^${f.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]*")}$`));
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

/**
 * A turn of chat `chatId` starts: taken at once (before anything is awaited, so no other chat gets past refuseOther),
 * then the snapshot. Returns whether the turn's changes can be followed (git is there): a turn that cannot be gets
 * no tool that writes. Until the turn ends (endTurn) the app's own writes of scripts and pictures wait.
 */
export async function startTurn(chatId: string): Promise<boolean> {
  const turn: NonNullable<Book["turn"]> = { chatId, snapshot: null, at: Date.now() };
  book.turn = turn;
  holdWrites(HOLD);
  try {
    const snap = await snapshot("abc: before a Claude turn");
    if (book.turn !== turn) return false; // cancelled while the snapshot was taken
    turn.snapshot = snap;
    save();
    return true;
  } catch (err) {
    console.error(`Claude: no snapshot before the turn, so it may only read (${err instanceof Error ? err.message : String(err)})`);
    return false;
  }
}

/** a turn that did not start after all (its job could not be added) */
export function cancelTurn(chatId: string): void {
  if (book.turn?.chatId !== chatId) return;
  delete book.turn;
  holdWrites(null);
  save();
  void prune().catch(() => {});
}

const SUMMARY = /^[ \t*_]*TÓM TẮT[ \t*_]*:[ \t*_]*(.+?)[ \t*_]*$/gim;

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
    const after = await snapshot("abc: after a Claude turn");
    const d = await delta(turn.snapshot, after);
    // a turn that changed nothing leaves the card where it is
    if (!d.size) return { changeId: null, restart: false };
    let c = pendingOne();
    if (c && c.chatId !== end.chatId) throw new Error("a change of another chat waits");
    const notes: string[] = [];
    // forbidden files go back at once
    const bad = [...d.keys()].filter(isForbidden);
    if (bad.length) {
      await putBack(turn.snapshot, bad, d);
      for (const p of bad) {
        d.delete(p);
        notes.push(`Claude đã sửa ${await labelOf(p)}, file không được sửa; ứng dụng đã trả file đó về như cũ.`);
      }
    }
    if (!c && !d.size) return { changeId: null, restart: false };
    if (!c) {
      c = { id: crypto.randomUUID(), chatId: end.chatId, summary: "", files: [], state: "pending", at: Date.now(), base: {} };
      book.changes.unshift(c);
    }
    for (const p of d.keys()) c.base[p] ??= turn.snapshot;
    const now = bad.length ? await snapshot("abc: after a Claude turn") : after;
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
    delete book.turn;
    holdWrites(null);
    save();
    await prune().catch(() => {});
  }
}

// The files of a change as they are now against their bases; a file back as it was leaves the list.
async function refresh(c: Stored, now: string): Promise<void> {
  const byBase = new Map<string, string[]>();
  for (const [p, b] of Object.entries(c.base)) byBase.set(b, [...(byBase.get(b) ?? []), p]);
  const files: ChangeFile[] = [];
  const base: Record<string, string> = {};
  for (const [b, paths] of byBase) {
    const d = await delta(b, now);
    for (const p of paths) {
      const s = d.get(p);
      if (!s) continue;
      base[p] = b;
      files.push({ path: p, label: await labelOf(p), kind: s === "A" ? "added" : s === "D" ? "removed" : "changed" });
    }
  }
  c.base = base;
  c.files = files.sort((a, b) => a.path.localeCompare(b.path));
}

// --- restarting ---

const running = () => listJobs().some((j) => j.state === "running");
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

// The first line Claude added that holds something of SECRETS, as { file, line, what }.
async function findSecret(c: Stored, now: string): Promise<{ file: string; line: number; what: string } | null> {
  const byBase = new Map<string, string[]>();
  for (const [p, b] of Object.entries(c.base)) byBase.set(b, [...(byBase.get(b) ?? []), p]);
  for (const [b, paths] of byBase) {
    const r = await must(["-C", await top(), "diff", "--no-color", "--no-ext-diff", "-U0", "--no-renames", b, now, "--", ...paths]);
    let file = "";
    let line = 0;
    for (const l of r.split("\n")) {
      if (l.startsWith("+++ ")) file = l.slice(4).replace(/^b\//, "");
      else if (l.startsWith("@@")) line = Number(/\+(\d+)/.exec(l)?.[1] ?? 0) - 1;
      else if (l.startsWith("+")) {
        line++;
        const text = l.slice(1);
        const hit = SECRETS.find(([re]) => re.test(text));
        if (hit) return { file, line, what: hit[1] };
        if ((text.match(EMAIL) ?? []).some((e) => !EMAIL_OK.test(e))) return { file, line, what: "một địa chỉ e-mail" };
      }
    }
  }
  return null;
}

// The commit of a change: HEAD and the change's files as they are now, nothing else (through a separate index, so the
// user's own staged and unstaged work stays as it is).
async function commitOf(c: Stored): Promise<string> {
  const tmp = path.join(os.tmpdir(), `abc-claude-index-${crypto.randomBytes(6).toString("hex")}`);
  try {
    const env = { GIT_INDEX_FILE: tmp };
    await must(["read-tree", "HEAD"], { env });
    await must(["-C", await top(), "add", "-A", "--pathspec-from-file=-", "--pathspec-file-nul"], { env, input: c.files.map((f) => f.path).join("\0") });
    const tree = await must(["write-tree"], { env });
    const head = await must(["rev-parse", "HEAD"]);
    const commit = await must(["commit-tree", tree, "-p", head, "-m", `claude: ${c.summary}`], { env: ident });
    // HEAD moves only if nothing else moved it meanwhile
    await must(["update-ref", "-m", `claude: ${c.summary}`, "HEAD", commit, head]);
    // the user's index follows for these files only
    await must(["-C", await top(), "reset", "-q", "--pathspec-from-file=-", "--pathspec-file-nul"], { input: c.files.map((f) => f.path).join("\0") });
    return commit;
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
 * The changes' commits after a rebase made them again (git pull --rebase, an update): found by their subject and
 * author time, which a rebase keeps. `before` = the commits of unsentCommits before it.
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

const NO_UPSTREAM: Problem = { kind: "push", text: "Thư mục dự án không gắn với bản trên mạng nên chưa gửi lên được.", fix: "Nhờ người cài máy xem." };

// The commits of this machine sent up: pull --rebase (the user's uncommitted work is put aside and back), then push.
// Returns a problem, or null when they are up.
async function sendUp(): Promise<Problem | null> {
  const up = await git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  const slash = up.out.trim().indexOf("/");
  if (!up.ok || slash < 1) return NO_UPSTREAM;
  const remote = up.out.trim().slice(0, slash);
  const branch = up.out.trim().slice(slash + 1);
  const before = await unsentCommits();
  const head = await must(["rev-parse", "HEAD"]);
  const pulled = await git(["-c", "rebase.autoStash=true", "pull", "--rebase", "--no-edit", remote, branch], { env: ident, timeout: 180_000 });
  if (!pulled.ok) {
    console.error(pulled.err);
    // a rebase stopped half-way goes back to how it was (the user's work put aside comes back with it); none: no-op
    await git(["rebase", "--abort"]);
    return pushProblem(pulled, true);
  }
  await followRebase(before);
  const pushed = await git(["push", remote, `HEAD:refs/heads/${branch}`], { timeout: 180_000 });
  if (!pushed.ok) {
    console.error(pushed.err);
    return pushProblem(pushed, false);
  }
  // what the pull brought may be code the server runs
  const brought = await git(["diff", "--name-only", "-z", "--no-renames", `${head}...HEAD`]);
  if (brought.ok && (await needsRestart(brought.out.split("\0").filter(Boolean)))) restartWhenIdle();
  return null;
}

function pushProblem(r: Out, pulling: boolean): Problem {
  const detail = tail(r.err || r.out, 20);
  const again = "Bấm “Thử gửi lại”; thay đổi vẫn được giữ trên máy này.";
  if (GIT_DENIED.test(r.err)) return { kind: "push", text: "Máy này chưa được phép gửi lên (chưa đăng nhập git hoặc không có quyền).", fix: "Nhờ người cài máy đăng nhập git, rồi bấm “Thử gửi lại”.", detail };
  if (GIT_NETWORK.test(r.err)) return { kind: "push", text: "Không gửi lên được vì mạng.", fix: `Kiểm tra mạng rồi bấm “Thử gửi lại”. ${again}`, detail };
  if (pulling && /CONFLICT|could not apply|Merge conflict/i.test(r.err + r.out)) {
    return { kind: "push", text: "Bản trên mạng có thay đổi đụng vào cùng chỗ nên chưa gửi lên được.", fix: "Nhờ người cài máy gộp giúp; thay đổi vẫn được giữ trên máy này.", detail };
  }
  return { kind: "push", text: "Chưa gửi lên được.", fix: again, detail };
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
    const now = await snapshot("abc: a Claude change to keep");
    await refresh(c, now);
    if (!c.files.length) {
      c.state = "discarded";
      return;
    }
    const secret = await findSecret(c, now);
    if (secret) {
      back({
        kind: "secret",
        text: `Trong phần Claude thêm có ${secret.what} (${await labelOf(secret.file)}, dòng ${secret.line}) nên chưa gửi lên.`,
        fix: "Nhờ Claude bỏ chỗ đó ra rồi bấm “Giữ và gửi lên” lại.",
      });
      return;
    }
    step("Đang lưu thay đổi…");
    // still "checking" until it is up; a server stopped from here finds the commit at its start (local)
    c.commit = await commitOf(c);
    save();
    step("Đang gửi lên…");
    const problem = await sendUp();
    c.state = problem ? "local" : "pushed";
    if (problem) c.problem = problem;
    else sent();
  } catch (err) {
    console.error(err);
    const detail = err instanceof Error ? err.message : String(err);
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
    const held = c.commit && (await git(["merge-base", "--is-ancestor", c.commit, "HEAD"])).ok;
    c.state = held ? "local" : "pending";
    if (!held) delete c.commit;
    delete c.step;
  }
  save();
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

// what was sent up or kept on this machine, and what was undone: newest first
route("GET", "/api/changes", () => ({
  json: book.changes.filter((c) => c.state === "pushed" || c.state === "local" || c.state === "undone").map(shown),
}));

// One thing at a time on Claude's changes, never during an update nor during a turn of the chat.
function claim(c: Stored): void {
  refuseWhileUpdating();
  if (working) throw new UserError("Đang làm một việc khác với thay đổi của Claude.", "Đợi một chút rồi bấm lại.");
  if (book.turn?.chatId === c.chatId) throw new UserError("Claude đang trả lời trong cuộc này.", "Đợi Claude xong rồi bấm lại.");
}

const decided = () => new UserError("Thay đổi này đã được quyết rồi.", "Tải lại trang để xem.");

// Lint, a look for secrets, commit, pull --rebase, push: in the background, its steps told through `change` events.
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
    const now = await snapshot("abc: a Claude change to drop");
    const byBase = new Map<string, string[]>();
    for (const [p, b] of Object.entries(c.base)) byBase.set(b, [...(byBase.get(b) ?? []), p]);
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

// git revert of the change's commit, then sent up. A change that later ones built on is refused in plain words.
route("POST", "/api/changes/:id/undo", async (req) => {
  const c = get(req.params.id);
  claim(c);
  if ((c.state !== "pushed" && c.state !== "local") || !c.commit) throw new UserError("Thay đổi này không hoàn tác được.", "Tải lại trang để xem.");
  if (pendingOne()) throw new UserError("Còn một thay đổi của Claude chưa quyết.", "Giữ hoặc bỏ thay đổi đó trước rồi hoàn tác.");
  working = true;
  try {
    const r = await git(["revert", "--no-edit", c.commit], { env: ident, timeout: 120_000 });
    if (!r.ok) {
      console.error(r.err);
      await git(["revert", "--abort"]);
      c.problem = {
        kind: "other",
        text: "Không hoàn tác được vì các file của thay đổi này đã được sửa tiếp sau đó.",
        fix: "Nhờ Claude sửa lại cho như cũ trong một cuộc trò chuyện.",
        detail: tail(r.err || r.out, 20),
      };
      save();
      tell(c);
      return { json: {} };
    }
    c.revert = await must(["rev-parse", "HEAD"]);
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
    if (await needsRestart(c.files.map((f) => f.path))) restartWhenIdle();
  } finally {
    working = false;
  }
  return { json: {} };
});
