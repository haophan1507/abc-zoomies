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
import { route, UserError } from "./http.ts";
import { killTree, listJobs, setUpdating } from "./jobs.ts";

const root = path.resolve(import.meta.dirname, "..", "..");
const outDir = path.join(root, "out");
const win = process.platform === "win32";

type Ran = { ok: boolean; stdout: string; stderr: string };

// A command with its arguments as an array, never a shell string. `shell` is only for the
// Windows .cmd shims (npm.cmd, claude.cmd), which cannot be started without one; their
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

type Check = { id: "node" | "ffmpeg" | "claude" | "youtube"; ok: boolean; found?: string; fix: { mac: string; windows: string } };

async function checkNode(): Promise<Check> {
  const major = Number(process.versions.node.split(".")[0]);
  return {
    id: "node",
    ok: major >= 24,
    found: process.version,
    fix: {
      mac: "Cài Node 24 trở lên: brew install node, rồi mở lại ứng dụng.",
      windows: "Cài Node 24 trở lên: winget install OpenJS.NodeJS.LTS, rồi mở lại ứng dụng.",
    },
  };
}

async function checkFfmpeg(): Promise<Check> {
  const r = await run("ffmpeg", ["-version"]);
  return {
    id: "ffmpeg",
    ok: r.ok,
    ...(r.ok ? { found: firstLine(r.stdout) } : {}),
    fix: {
      mac: "brew install ffmpeg, rồi mở lại ứng dụng.",
      windows: "winget install Gyan.FFmpeg, rồi mở lại ứng dụng.",
    },
  };
}

async function checkClaude(): Promise<Check> {
  // On Windows the installer puts claude.exe in PATH; an npm install gives claude.cmd instead.
  let r = await run("claude", ["--version"], { timeout: 15_000 });
  if (!r.ok && win) r = await run("claude.cmd", ["--version"], { timeout: 15_000, shell: true });
  return {
    id: "claude",
    ok: r.ok,
    ...(r.ok ? { found: firstLine(r.stdout) } : {}),
    fix: {
      mac: "Mở Terminal, chạy: curl -fsSL https://claude.ai/install.sh | bash, rồi mở lại ứng dụng.",
      windows: "Mở PowerShell, chạy: irm https://claude.ai/install.ps1 | iex, rồi mở lại ứng dụng.",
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

async function version(): Promise<{ commit: string; date: string; dirty: boolean }> {
  const [log, status] = await Promise.all([run("git", ["log", "-1", "--format=%h%n%cI"]), run("git", ["status", "--porcelain", "--untracked-files=no"])]);
  const [commit = "", date = ""] = log.stdout.trim().split(/\r?\n/);
  // Tracked files only: scripts added through the app are untracked files, and `git pull --ff-only`
  // refuses by itself when an incoming file would overwrite one.
  return { commit, date, dirty: !status.ok || status.stdout.trim() !== "" };
}

function machine() {
  const m = readMachine();
  return { concurrency: m.concurrency, default: defaultConcurrency(), cores: os.availableParallelism() };
}

route("GET", "/api/system", async () => {
  const [checks, ver] = await Promise.all([Promise.all([checkNode(), checkFfmpeg(), checkClaude(), checkYoutube()]), version()]);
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

let updating = false;

route("POST", "/api/system/update", async () => {
  if (updating) throw new UserError("Đang cập nhật rồi.", "Đợi lần cập nhật này xong.");
  updating = true;
  try {
    if ((await version()).dirty) {
      throw new UserError("Thư mục dự án có thay đổi chưa lưu, nên chưa cập nhật được.", "Nhờ Claude lưu hoặc bỏ các thay đổi đó, rồi bấm cập nhật lại.");
    }
    if (busy()) {
      // renders, and the prepare step of each format that has one, in its words
      const kinds = ["render", ...new Set(FORMAT_CLIS.filter((c) => c.prepare).map((c) => `nhập ${c.words.short}`))];
      throw new UserError(`Đang có việc ${orList(kinds)} trong hàng đợi.`, "Đợi các việc đó xong (hoặc huỷ chúng) rồi bấm cập nhật lại.");
    }
    // jobs too wait for the update: none may be added between this check and the end of the install
    setUpdating(true);
    // Studio reads the files the update replaces
    stopStudio();
    const before = await run("git", ["rev-parse", "HEAD"]);
    const pull = await run("git", ["pull", "--ff-only"], { timeout: 120_000 });
    if (!pull.ok) {
      console.error(pull.stderr);
      throw new UserError("Không tải được bản mới.", "Kiểm tra mạng rồi bấm cập nhật lại; nếu vẫn lỗi, nhờ Claude xem.", tail(pull));
    }
    const after = await run("git", ["rev-parse", "HEAD"]);
    const n = npm();
    const install = await run(n.cmd, [...n.pre, "install"], { timeout: 600_000, shell: n.shell });
    if (!install.ok) {
      console.error(install.stderr);
      throw new UserError("Đã tải bản mới nhưng cài thư viện bị lỗi.", "Kiểm tra mạng rồi bấm cập nhật lại; nếu vẫn lỗi, nhờ Claude xem.", tail(install));
    }
    return { json: { changed: before.stdout.trim() !== after.stdout.trim(), restart: true } };
  } finally {
    updating = false;
    setUpdating(false);
  }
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
