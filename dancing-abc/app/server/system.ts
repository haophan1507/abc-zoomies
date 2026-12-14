// The Settings page: what this machine has installed, the thread count, disk used by videos,
// the app's version and update, and opening Remotion Studio.
import { execFile, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FORMAT_CLIS } from "../../src/formats/cli.ts";
import { orList } from "../../src/formats/cliTypes.ts";
import { defaultConcurrency, readMachine, writeMachine } from "../../scripts/lib/machine.mjs";
import { remotionBin } from "../../scripts/lib/run.mjs";
import { localChanges } from "./changes.ts";
import { claudeReady } from "./claude.ts";
import { pendingChange, refuseWhilePending } from "./edits.ts";
import { readJson, writeJson } from "./store.ts";
import { route, UserError } from "./http.ts";
import { killTree, listJobs } from "./jobs.ts";
import { applyUpdate, clearNotes, fetchNew, finishStopped, INSTALL, planUpdate, readNotes } from "./update.ts";
import { endUpdate, startUpdate } from "./updating.ts";

const root = path.resolve(import.meta.dirname, "..", "..");
const outDir = path.join(root, "out");
const win = process.platform === "win32";

type Ran = { ok: boolean; stdout: string; stderr: string };

// A command with its arguments as an array, never a shell string. `shell` is only for the
// Windows .cmd shim npm.cmd, which cannot be started without one; its
// arguments are fixed here, never from a request.
function run(cmd: string, args: string[], opts: { timeout?: number; shell?: boolean } = {}): Promise<Ran> {
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      { cwd: root, timeout: opts.timeout ?? 10_000, shell: opts.shell ?? false, windowsHide: true, maxBuffer: 16 * 1024 * 1024 },
      (err, stdout, stderr) => resolve({ ok: !err, stdout: String(stdout), stderr: String(stderr) }),
    );
  });
}

const firstLine = (s: string) => s.trim().split(/\r?\n/)[0] ?? "";

type Check = { id: "node" | "ffmpeg" | "git" | "claude" | "youtube"; ok: boolean; found?: string; fix: { mac: string; windows: string } };

// How to fix a missing program, for a person who has never opened a command window: how to open one,
// the one line to type, and that the app's own window must be opened again to see the new program.
const MAC_SHELL = "Bấm Cmd + Space, gõ Terminal rồi bấm Enter: một cửa sổ lệnh hiện ra.";
const MAC_AGAIN = "Sau đó đóng cửa sổ Terminal đang chạy ứng dụng và bấm đúp lại file Mo-ung-dung.command.";
const WIN_SHELL = "Bấm nút Start (hình cửa sổ Windows trên thanh dưới cùng màn hình), gõ PowerShell rồi bấm Enter: một cửa sổ lệnh hiện ra.";
const WIN_AGAIN = "Sau đó đóng cửa sổ đen đang chạy ứng dụng và bấm đúp lại file Mo-ung-dung.bat.";
const winget = (id: string) =>
  `${WIN_SHELL} Gõ dòng winget install ${id} rồi bấm Enter (nếu được hỏi Y/N thì gõ Y rồi bấm Enter) và đợi cài xong. ${WIN_AGAIN}`;

// A program in PATH that tells its version (`flag`): its first line.
async function checkProgram(id: Check["id"], cmd: string, flag: string, fix: Check["fix"]): Promise<Check> {
  const r = await run(cmd, [flag]);
  return { id, ok: r.ok, ...(r.ok ? { found: firstLine(r.stdout) } : {}), fix };
}

async function checkNode(): Promise<Check> {
  const major = Number(process.versions.node.split(".")[0]);
  return {
    id: "node",
    ok: major >= 24,
    found: process.version,
    fix: {
      mac: `Cần Node bản 24: vào trang https://nodejs.org/download/release/latest-v24.x/, tải file có đuôi .pkg rồi cài như mọi ứng dụng khác. ${MAC_AGAIN}`,
      windows: `Cần Node bản 24. ${winget("OpenJS.NodeJS.24")}`,
    },
  };
}

const checkFfmpeg = () =>
  checkProgram("ffmpeg", "ffmpeg", "-version", {
    mac: `${MAC_SHELL} Gõ dòng brew install ffmpeg rồi bấm Enter và đợi cài xong (nếu máy báo không có lệnh brew, cài Homebrew trước theo trang brew.sh). ${MAC_AGAIN}`,
    windows: winget("Gyan.FFmpeg"),
  });

// git brings the app's updates.
const checkGit = () =>
  checkProgram("git", "git", "--version", {
    mac: `${MAC_SHELL} Gõ dòng xcode-select --install rồi bấm Enter, bấm Cài đặt ở hộp hiện ra và đợi cài xong. ${MAC_AGAIN}`,
    windows: winget("Git.Git"),
  });

// Installed and logged in (claude.ts; asks the model nothing). Logging in needs no restart of the app.
async function checkClaude(): Promise<Check> {
  const s = await claudeReady(true);
  const found = s.version ? `${s.version}${s.reason === "login" ? " · chưa đăng nhập" : " · đã đăng nhập"}` : undefined;
  const login = (shell: string) =>
    `${shell} Gõ claude rồi bấm Enter, rồi làm theo hướng dẫn hiện ra để đăng nhập tài khoản Claude (trình duyệt sẽ mở trang đăng nhập). Đăng nhập xong, gõ /exit rồi bấm Enter, đóng cửa sổ lệnh đó và bấm "Kiểm tra lại" ở đây.`;
  return {
    id: "claude",
    ok: s.ready,
    ...(found ? { found } : {}),
    fix:
      s.reason === "login"
        ? { mac: login(MAC_SHELL), windows: login(WIN_SHELL) }
        : {
            mac: `${MAC_SHELL} Dán dòng curl -fsSL https://claude.ai/install.sh | bash rồi bấm Enter và đợi cài xong. ${MAC_AGAIN} Rồi đăng nhập: mở lại Terminal, gõ claude, bấm Enter và làm theo hướng dẫn.`,
            windows: `${WIN_SHELL} Dán dòng irm https://claude.ai/install.ps1 | iex rồi bấm Enter và đợi cài xong. ${WIN_AGAIN} Rồi đăng nhập: mở lại PowerShell, gõ claude, bấm Enter và làm theo hướng dẫn.`,
          },
  };
}

function checkYoutube(): Check {
  return { id: "youtube", ok: false, fix: { mac: "Sẽ có ở bản sau.", windows: "Sẽ có ở bản sau." } };
}

// Videos in out/: drafts end in -draft.mp4, everything else is a full-size one. A .part.mp4 is
// still being rendered: it is neither, and never deleted here.
function videos(): { drafts: string[]; finals: string[] } {
  let names: string[] = [];
  try {
    names = fs.readdirSync(outDir).filter((n) => n.endsWith(".mp4") && !n.endsWith(".part.mp4") && !n.startsWith("."));
  } catch {
    // no out/ yet: no videos
  }
  const files = names.map((n) => path.join(outDir, n));
  return { drafts: files.filter((f) => f.endsWith("-draft.mp4")), finals: files.filter((f) => !f.endsWith("-draft.mp4")) };
}

function sizeOf(files: string[]): { count: number; bytes: number } {
  let bytes = 0;
  for (const f of files) bytes += fs.statSync(f, { throwIfNoEntry: false })?.size ?? 0;
  return { count: files.length, bytes };
}

// Only code changed on this machine counts (changes.ts): scripts changed in the app and files made again are dealt
// with by the update itself (update.ts), and so are scripts added through the app where the update adds its own.
// No git, no changes to tell of. notes = what the last updates had to say, until the user has read it.
// The files of Claude's change waiting for a decision are not code changed by hand: they are named as Claude's (claude).
async function version(): Promise<{ commit: string; date: string; code: number; merging: boolean; notes: string[]; claude?: { chatId: string; files: number } }> {
  const [log, changes] = await Promise.all([run("git", ["log", "-1", "--format=%h%n%cI"]), localChanges()]);
  const [commit = "", date = ""] = log.stdout.trim().split(/\r?\n/);
  const pending = pendingChange();
  const mine = new Set(pending?.paths ?? []);
  const code = changes?.code.filter((p) => !mine.has(p)).length ?? 0;
  return {
    commit,
    date,
    code,
    merging: changes?.merging ?? false,
    notes: readNotes(),
    ...(pending ? { claude: { chatId: pending.chatId, files: pending.paths.length } } : {}),
  };
}

function machine() {
  const m = readMachine();
  return { concurrency: m.concurrency, default: defaultConcurrency(), cores: os.availableParallelism() };
}

route("GET", "/api/system", async () => {
  const [checks, ver] = await Promise.all([Promise.all([checkNode(), checkFfmpeg(), checkGit(), checkClaude(), checkYoutube()]), version()]);
  const v = videos();
  return { json: { checks, machine: machine(), disk: { drafts: sizeOf(v.drafts), finals: sizeOf(v.finals) }, version: ver } };
});

route("PUT", "/api/system/machine", async (req) => {
  const body = await req.json<{ concurrency?: unknown }>();
  const c = body?.concurrency;
  if (typeof c !== "number" || !Number.isInteger(c) || c < 1 || c > 16) {
    throw new UserError("Số luồng phải là số nguyên từ 1 đến 16.", "Chọn lại số luồng rồi lưu.");
  }
  writeMachine({ concurrency: c });
  return { json: machine() };
});

route("POST", "/api/system/delete-drafts", () => {
  const { drafts } = videos();
  let count = 0;
  let bytes = 0;
  for (const f of drafts) {
    const size = fs.statSync(f, { throwIfNoEntry: false })?.size ?? 0;
    try {
      fs.unlinkSync(f);
      count++;
      bytes += size;
    } catch {
      // gone already, or held open by a player: leave it
    }
  }
  return { json: { count, bytes } };
});

// A waiting job would start as soon as the queue looks at it, in the middle of the update.
const busy = () => listJobs().some((j) => j.state === "running" || j.state === "waiting");

// The last lines a failed command printed, for the "chi tiết" button.
const tail = (r: Ran) => (r.stderr.trim() || r.stdout.trim()).split(/\r?\n/).slice(-20).join("\n");

// npm without a shell where possible: under `npm run` npm names its own JS file; else on Windows
// the npm that ships beside node.exe, and npm.cmd through a shell as the last resort.
function npm(): { cmd: string; pre: string[]; shell: boolean } {
  const own = process.env.npm_execpath;
  if (own && own.endsWith(".js") && fs.existsSync(own)) return { cmd: process.execPath, pre: [own], shell: false };
  if (!win) return { cmd: "npm", pre: [], shell: false };
  const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  if (fs.existsSync(cli)) return { cmd: process.execPath, pre: [cli], shell: false };
  return { cmd: "npm.cmd", pre: [], shell: true };
}

// An update stopped half-way by a closed window is finished before any request comes (update.ts).
await finishStopped().catch((err: unknown) => console.error(err));

let updating = false;

// The steps are in update.ts. discard = the page asked the user and they agreed to drop the code changed on this
// machine (a patch of it is kept); seen = the fingerprint of the list they were shown: if the list changed since,
// they are asked again. Without them, code changes only make the update ask (json.ask). Scripts the user changed and
// files made again never ask.
route("POST", "/api/system/update", async (req) => {
  const body = await req.json<{ discard?: unknown; seen?: unknown }>();
  if (updating) throw new UserError("Đang cập nhật rồi.", "Đợi lần cập nhật này xong.");
  // a change of Claude's is kept or dropped first, never taken for code changed by hand
  refuseWhilePending();
  updating = true;
  try {
    if (!(await run("git", ["--version"])).ok) {
      throw new UserError("Máy chưa có git nên chưa cập nhật được.", "Xem dòng git ở mục 'Máy này đã có đủ chưa' để biết cách cài, rồi bấm cập nhật lại.");
    }
    const target = await fetchNew();
    if (busy()) {
      // renders, and the prepare step of each format that has one, in its words
      const kinds = ["render", ...new Set(FORMAT_CLIS.filter((c) => c.prepare).map((c) => `nhập ${c.words.short}`))];
      throw new UserError(`Đang có việc ${orList(kinds)} trong hàng đợi.`, "Đợi các việc đó xong (hoặc huỷ chúng) rồi bấm cập nhật lại.");
    }
    // no job and no write of a script may start from here (set before any await) to the end of the install
    await startUpdate();
    try {
      const plan = await planUpdate(target);
      // a page opened before this version of the app asks without the list it showed: it cannot be told apart from
      // a "yes" to another list, so it is sent to load the new page
      if (plan.ask && body.discard === true && typeof body.seen !== "string") {
        throw new UserError("Trang đang mở là bản cũ của ứng dụng nên chưa cập nhật được.", "Tải lại trang rồi bấm cập nhật lại.");
      }
      const agreed = plan.ask !== null && body.discard === true && body.seen === plan.ask.list;
      if (plan.ask && !agreed) return { json: { ask: plan.ask } };
      // Studio reads the files the update replaces
      stopStudio();
      const done = await applyUpdate(plan, agreed);
      // a new version whose install failed is still new to the app that runs: the next update that ends well says so
      if (done.changed) writeJson(INSTALL, true);
      const n = npm();
      const install = await run(n.cmd, [...n.pre, "install"], { timeout: 600_000, shell: n.shell });
      if (!install.ok) {
        console.error(install.stderr);
        throw new UserError("Đã tải bản mới nhưng cài thư viện bị lỗi.", "Kiểm tra mạng rồi bấm cập nhật lại; nếu vẫn lỗi, nhờ Claude xem.", tail(install));
      }
      const changed = readJson<unknown>(INSTALL, false) === true;
      writeJson(INSTALL, false);
      return { json: { changed, restart: true, notes: readNotes() } };
    } finally {
      endUpdate();
    }
  } finally {
    updating = false;
  }
});

// What the last updates had to say; gone once the user has read it.
route("GET", "/api/system/notes", () => ({ json: { notes: readNotes() } }));
route("POST", "/api/system/notes/clear", () => {
  clearNotes();
  return { json: { notes: [] } };
});

let studio: ChildProcess | null = null;

const studioRuns = () => studio !== null && studio.exitCode === null && studio.signalCode === null;

// Studio and whatever it started (it runs in its own process group).
function stopStudio(sync = false): void {
  if (studio?.pid && studioRuns()) killTree(studio.pid, sync);
  studio = null;
}
process.on("exit", () => stopStudio(true));

// Studio opens its own browser tab. One per app run: a second click while it runs starts nothing.
route("POST", "/api/system/studio", () => {
  if (studioRuns()) return { json: { started: false } };
  const child = spawn(process.execPath, [remotionBin(), "studio"], { cwd: root, detached: true, stdio: "ignore", windowsHide: true });
  child.on("error", (err) => console.error(err));
  child.unref();
  studio = child;
  return { json: { started: true, pid: child.pid } };
});
