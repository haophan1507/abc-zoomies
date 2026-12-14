// The way back when a change of Claude stops the app from starting (the server's code broken): run by the launchers
// (Mo-ung-dung.command / .bat) when the app stopped with an error, and watching a server that restarts itself after
// Claude changed its code (app/server/edits.ts). Standalone on purpose: node's own modules and git only, nothing of
// the app (a turn may have broken it); Claude may not change this file (scripts/lib/claude.mjs FORBIDDEN).
//   node scripts/claude/rescue.mjs           the change waiting for a decision (and a turn the app stopped in) put
//                                            back as before it, and marked dropped with a note the chat shows
//   node scripts/claude/rescue.mjs --check   exit 0 when there is such a change to put back, else 1
//   node scripts/claude/rescue.mjs --watch <pid> <seconds>
//                                            after server <pid> left to be started again: when no server answers
//                                            within <seconds> while such a change waits, the one that hangs is
//                                            stopped (app/server/starting.ts says which): the launcher then puts
//                                            the change back and starts it again
// It reads and writes <ABC_DATA>/changes.json as edits.ts keeps it: changes with the snapshot of each file from before
// Claude changed it (base), what git ignored at each snapshot (ignored), and the turn under way (turn).
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const dataDir = process.env.ABC_DATA ? path.resolve(root, process.env.ABC_DATA) : path.join(root, "app", "data");
const FILE = path.join(dataDir, "changes.json");
const LOCK = path.join(dataDir, "server.lock");
const NOTE = "Ứng dụng không mở được sau thay đổi này của Claude, nên đã tự bỏ nó: mọi file đã trở về như trước khi nhờ.";

const git = (args, o = {}) =>
  execFileSync("git", ["--literal-pathspecs", "-c", "core.filemode=false", "-c", "core.quotepath=false", ...args], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...o.env },
    input: o.input ?? "",
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
const ok = (args) => {
  try {
    git(args);
    return true;
  } catch {
    return false;
  }
};

function read() {
  try {
    const b = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return b && Array.isArray(b.changes) ? b : null;
  } catch {
    return null;
  }
}

function write(book) {
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(book, null, 2) + "\n");
  fs.renameSync(tmp, FILE);
}

// The change waiting for a decision (pending, or stopped in the middle of being kept before its commit was made).
function waiting(book) {
  return book.changes.find((c) => c.state === "pending" || (c.state === "checking" && !(c.commit && ok(["merge-base", "--is-ancestor", c.commit, "HEAD"]))));
}

const somethingToDo = (book) => Boolean(book && (waiting(book) || book.turn?.snapshot));

function serverAlive() {
  try {
    const { pid } = JSON.parse(fs.readFileSync(LOCK, "utf8"));
    process.kill(pid, 0);
    return pid;
  } catch (err) {
    return err?.code === "EPERM" ? -1 : 0;
  }
}

// --- putting back ---

let topDir = null;
const top = () => (topDir ??= git(["rev-parse", "--show-toplevel"]));

// Never touched, whatever git says (as edits.ts never()): the app's data, the videos, the packages, the built page,
// the word pictures of this machine.
function never() {
  const t = top();
  const proj = path.relative(t, root).split(path.sep).join("/");
  const pre = proj ? `${proj}/` : "";
  const list = [".git/", "node_modules/", `${pre}node_modules/`, `${pre}out/`, `${pre}app/data/`, `${pre}app/web/dist/`, `${pre}public/words/local/`];
  const data = path.relative(t, dataDir);
  if (data && !data.startsWith("..") && !path.isAbsolute(data)) list.push(`${data.split(path.sep).join("/")}/`);
  return list;
}
const under = (list, p) => list.some((e) => p === e || (e.endsWith("/") && (p.startsWith(e) || p === e.slice(0, -1))));

const filesOf = (commit) => new Set(git(["ls-tree", "-r", "-z", "--name-only", "--full-tree", commit]).split("\0").filter(Boolean));

// Paths (from the top) back as they are in snapshot `snap`: one it has is written back, one it has not goes, unless
// it was there before (git ignored it then) or is never touched.
function putBack(snap, paths, ignored) {
  const t = top();
  const there = filesOf(snap);
  const keep = [...never(), ...ignored];
  const known = paths.filter((p) => there.has(p));
  if (known.length) git(["-C", t, "restore", `--source=${snap}`, "--worktree", "--pathspec-from-file=-", "--pathspec-file-nul"], { input: known.join("\0") });
  for (const p of paths) {
    if (there.has(p) || under(keep, p)) continue;
    const file = path.join(t, ...p.split("/"));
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

// What changed in the working tree since snapshot `snap` (a turn the app stopped in): the tree as it is now, taken
// the same way (a separate index; what git ignored then left out), then compared.
function changedSince(snap, ignored) {
  const t = top();
  const tmp = path.join(os.tmpdir(), `abc-rescue-index-${crypto.randomBytes(6).toString("hex")}`);
  try {
    const index = path.resolve(t, git(["-C", t, "rev-parse", "--git-path", "index"]));
    if (fs.existsSync(index)) fs.copyFileSync(index, tmp);
    const env = { GIT_INDEX_FILE: tmp };
    git(["-C", t, "add", "-A", "--", "."], { env });
    const drop = [...never(), ...ignored].map((e) => e.replace(/\/$/, "")).filter((e) => e !== ".git");
    git(["-C", t, "rm", "--cached", "-r", "-q", "--ignore-unmatch", "--pathspec-from-file=-", "--pathspec-file-nul"], { env, input: drop.join("\0") });
    const tree = git(["-C", t, "write-tree"], { env });
    const parts = git(["diff-tree", "-r", "-z", "--no-renames", "--name-only", snap, tree]).split("\0").filter(Boolean);
    // a file git did not track before the turn is the user's own (as edits.ts)
    const parent = ok(["rev-parse", "-q", "--verify", `${snap}^1`]) ? filesOf(`${snap}^1`) : new Set();
    const before = filesOf(snap);
    return parts.filter((p) => !before.has(p) || parent.has(p));
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function rescue() {
  const book = read();
  if (!somethingToDo(book)) {
    console.log("Không có thay đổi nào của Claude đang chờ để bỏ.");
    return 1;
  }
  if (serverAlive()) {
    console.log("Ứng dụng vẫn đang chạy ở một cửa sổ khác, nên chưa bỏ thay đổi của Claude ở đây.");
    return 1;
  }
  console.log("Ứng dụng không mở được sau thay đổi Claude vừa làm. Đang bỏ thay đổi đó, đưa các file về như trước khi nhờ…");
  const ignored = book.ignored ?? {};
  const c = waiting(book);
  if (c) {
    const byBase = new Map();
    for (const [p, b] of Object.entries(c.base ?? {})) byBase.set(b, [...(byBase.get(b) ?? []), p]);
    for (const [b, paths] of byBase) putBack(b, paths, ignored[b] ?? []);
    c.state = "discarded";
    c.at = Date.now();
    delete c.problem;
    delete c.step;
    delete c.commit;
    c.notes = [...(c.notes ?? []), NOTE].slice(-12);
  }
  const turn = book.turn;
  if (turn?.snapshot) {
    const paths = changedSince(turn.snapshot, ignored[turn.snapshot] ?? []);
    putBack(turn.snapshot, paths, ignored[turn.snapshot] ?? []);
    // what the turn had changed is said on its chat (edits.ts recoverTurn: attach)
    if (!c || c.chatId !== turn.chatId) {
      book.changes.unshift({
        id: crypto.randomUUID(),
        chatId: turn.chatId,
        summary: "Thay đổi Claude đang làm dở",
        files: [],
        state: "discarded",
        at: Date.now(),
        base: {},
        notes: [NOTE],
        attach: true,
      });
    }
  }
  delete book.turn;
  write(book);
  console.log("Đã bỏ thay đổi của Claude. Đang mở lại ứng dụng…");
  return 0;
}

// --- watching a restart ---

function answers(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/api/session", timeout: 2000 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(false));
  });
}

async function watch(oldPid, seconds) {
  const began = Date.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // the old server leaves first
  for (let i = 0; i < 60; i++) {
    try {
      process.kill(oldPid, 0);
    } catch {
      break;
    }
    await sleep(500);
  }
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    await sleep(1000);
    try {
      const lock = JSON.parse(fs.readFileSync(LOCK, "utf8"));
      if (lock.pid !== oldPid && lock.port > 0 && (await answers(lock.port))) return 0;
    } catch {
      // not started yet
    }
  }
  if (!somethingToDo(read())) return 0;
  // started but never answering: stopped, so that the launcher puts the change back. Which one: the process that
  // said it is starting (app/server/starting.ts, the server's first module) since this watch began, else the lock's.
  const pids = new Set([serverAlive()]);
  try {
    const s = JSON.parse(fs.readFileSync(path.join(dataDir, "starting.json"), "utf8"));
    if (s.at >= began) pids.add(s.pid);
  } catch {
    // none started
  }
  for (const pid of pids) {
    if (!(pid > 0) || pid === oldPid) continue;
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // gone meanwhile
    }
  }
  return 0;
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "--check") process.exit(somethingToDo(read()) ? 0 : 1);
else if (mode === "--watch") process.exit(await watch(Number(rest[0]), Number(rest[1]) || 90));
else {
  try {
    process.exit(rescue());
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    console.log("Chưa bỏ được thay đổi của Claude. Nhờ người phụ trách dự án xem.");
    process.exit(1);
  }
}
