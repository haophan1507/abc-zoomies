// The app's local server: `npm run app`. Serves the page from app/web/dist/ and the API under /api/.
// ABC_DEV=1 (the launchers set it): the page comes from Vite's dev server inside this one instead, on the same port,
// so a change to a page file shows at once (HMR) without a build.
// which process is starting, first of all (scripts/claude/rescue.mjs --watch stops one that hangs)
import "./starting.ts";
// the code this server loads is noted from here on (edits.ts restarts the server when Claude changed some of it)
import "./loaded.ts";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import open from "open";
import { dataDir, readMachine } from "../../scripts/lib/machine.mjs";
import { writeWordIndex } from "../../scripts/lib/words.mjs";
import { route, serve, type Req, type Res } from "./http.ts";
import type { Server } from "node:http";
import "./bus.ts";

const here = import.meta.dirname;
const web = path.join(here, "..", "web");
// ABC_DIST (relative to dancing-abc/) keeps a trial instance's build apart; vite.config.mts reads it too.
const dist = process.env.ABC_DIST ? path.resolve(here, "..", "..", process.env.ABC_DIST) : path.join(web, "dist");
// ABC_PORT runs a trial instance: that port only, and no browser opened.
const fixedPort = process.env.ABC_PORT ? Number(process.env.ABC_PORT) : null;
if (fixedPort !== null && !(Number.isInteger(fixedPort) && fixedPort >= 1 && fixedPort <= 65535)) {
  console.error(`ABC_PORT không phải số cổng: ${process.env.ABC_PORT}`);
  process.exit(1);
}
const publicDir = path.join(here, "..", "..", "public");
const dev = process.env.ABC_DEV === "1";
// written by a server that restarts itself (edits.ts RESTART_MARK): the page is open already, no new tab
const restartMark = path.join(dataDir, "restarting.json");

// One server per checkout. A second one would take the first one's running render for an orphan
// (jobs.ts does that clean-up on import) and rewrite the queue, so this check comes before the
// feature modules are loaded: a live first server gets the browser and this one leaves.
// The lock is taken (created, never overwritten) before the page is built, with port 0 until the
// server listens, so two starts a moment apart cannot both get past this point.
const lockFile = path.join(dataDir, "server.lock");
type Lock = { pid: number; port: number; startedAt: number };
// how long a second start waits for a first one that is still starting, and when such a lock is surely stale
const WAIT_FOR_START_MS = 60_000;
const START_STALE_MS = 10 * 60_000;

function readLock(): Lock | null {
  try {
    const lock = JSON.parse(fs.readFileSync(lockFile, "utf8")) as Lock;
    return Number.isInteger(lock.pid) && Number.isInteger(lock.port) ? lock : null;
  } catch {
    return null;
  }
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

// The server of a lock answers its own session route (a pid alone may have been reused).
function answers(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/api/session", timeout: 2000 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(false));
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function openRunning(port: number): Promise<never> {
  const url = `http://127.0.0.1:${port}`;
  console.log(`Ứng dụng đang chạy rồi: ${url}`);
  if (fixedPort === null) await open(url).catch(() => {});
  process.exit(0);
}

function takeLock(): boolean {
  try {
    fs.writeFileSync(lockFile, JSON.stringify({ pid: process.pid, port: 0, startedAt: Date.now() } satisfies Lock) + "\n", { flag: "wx" });
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw err;
  }
}

for (;;) {
  if (takeLock()) break;
  const lock = readLock();
  if (lock && pidAlive(lock.pid)) {
    if (lock.port === 0 && Date.now() - lock.startedAt < START_STALE_MS) {
      // the other one is still starting: its port comes once it listens
      console.log("Ứng dụng đang mở ở cửa sổ khác, đợi một chút…");
      const until = Date.now() + WAIT_FOR_START_MS;
      let now: Lock | null = lock;
      while (Date.now() < until && now?.pid === lock.pid && now.port === 0 && pidAlive(lock.pid)) {
        await sleep(500);
        now = readLock();
      }
      if (now?.pid === lock.pid && now.port > 0 && (await answers(now.port))) await openRunning(now.port);
      if (now?.pid === lock.pid && now.port === 0 && pidAlive(lock.pid)) {
        console.log("Ứng dụng ở cửa sổ khác vẫn chưa mở xong. Đợi thêm một lúc rồi mở lại.");
        process.exit(0);
      }
      // it stopped, or another start took its place: look again
      continue;
    }
    if (lock.port > 0 && (await answers(lock.port))) await openRunning(lock.port);
  }
  // A stale lock (its server gone, its pid reused, or unreadable) goes, unless another start replaced it meanwhile.
  if (JSON.stringify(readLock()) === JSON.stringify(lock)) fs.rmSync(lockFile, { force: true });
}
process.on("exit", () => {
  if (readLock()?.pid === process.pid) fs.rmSync(lockFile, { force: true });
});

// Newest modification time of a file or of any file under a folder; 0 if there is none.
function newest(p: string): number {
  const st = fs.statSync(p, { throwIfNoEntry: false });
  if (!st) return 0;
  if (!st.isDirectory()) return st.mtimeMs;
  return Math.max(0, ...fs.readdirSync(p).map((n) => newest(path.join(p, n))));
}

// The page is built when it has never been, or when its source changed since (e.g. after an
// update). The bundle also takes in the project's src/ (formats, kit, sets, review screens) and
// its packages. Vite runs as `node vite.js`, so no shell or .cmd shim is needed on Windows.
const root = path.join(here, "..", "..");
// the list of the word pictures (git ignores it: a fresh copy or an update has none, or an old one); the page's build
// and every render import it
writeWordIndex();
const built = newest(path.join(dist, "index.html"));
const source = Math.max(
  newest(path.join(web, "src")),
  newest(path.join(web, "index.html")),
  newest(path.join(web, "vite.config.mts")),
  newest(path.join(root, "src")),
  newest(path.join(root, "package-lock.json")),
);
if (!dev && built < source) {
  console.log("Đang build trang…");
  const vite = path.join(here, "..", "..", "node_modules", "vite", "bin", "vite.js");
  const r = spawnSync(process.execPath, [vite, "build", web], { stdio: "inherit", windowsHide: true });
  if (r.status !== 0) console.error("Build trang bị lỗi. Chạy npm run app:build để xem lỗi.");
}

// Any non-GET request must carry this; the page gets it from /api/session.
const token = crypto.randomBytes(32).toString("hex");

route("GET", "/api/session", () => ({ json: { token } }));

// Feature modules register their own routes on import. Each is loaded only once it exists.
for (const name of ["jobs", "claude", "words", "videos", "compilations", "shorts", "catalog", "media", "system", "scripts", "chats", "suggest", "youtube", "youtubePublish", "youtubeChannel", "ledger", "posted"]) {
  const file = path.join(here, `${name}.ts`);
  if (fs.existsSync(file)) await import(pathToFileURL(file).href);
}

// A file under `dir` for a request path, or null when there is none (or the path leaves `dir`).
function fileIn(dir: string, reqPath: string): string | null {
  const file = path.resolve(dir, "." + reqPath);
  const rel = path.relative(dir, file);
  const inside = rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel) && !file.includes("\0");
  return inside && fs.statSync(file, { throwIfNoEntry: false })?.isFile() ? file : null;
}

// Vite's dev server (ABC_DEV=1), started once this server listens: its HMR socket shares the port. Its cache of
// prepared packages lives under node_modules/, where neither the checks (eslint, tsc) nor git look. No error overlay
// of its own: a page that breaks shows the way out of src/Rescue.tsx instead.
type Vite = { middlewares: (req: Req["raw"], res: Parameters<NonNullable<Res["stream"]>>[0], next: (err?: unknown) => void) => void };
let vite: Promise<Vite> | null = null;
async function startVite(server: Server): Promise<Vite> {
  const { createServer } = await import("vite");
  return createServer({
    configFile: path.join(web, "vite.config.mts"),
    root: web,
    cacheDir: path.join(here, "..", "..", "node_modules", ".vite-abc"),
    appType: "spa",
    clearScreen: false,
    server: { middlewareMode: true, ws: { server }, hmr: { overlay: false } },
  });
}

// The page that offers to drop Claude's change when the page itself cannot be made (app/web/rescue.html: plain HTML,
// no build, no Vite): at /rescue.html, and instead of the page when Vite fails.
const rescuePage = path.join(web, "rescue.html");
const rescue = (status: number): Res => ({ file: rescuePage, status, headers: { "cache-control": "no-store" } });
const isPage = (req: Req) => /text\/html/.test(req.raw.headers.accept ?? "");

// The page: a file of dist/ when there is one (or Vite's answer, ABC_DEV), then a file of public/ (the pictures, fonts
// and music the preview's video loads: `staticFile("x")` asks for "/x"), and index.html for every other path.
route("GET", "/*", async (req) => {
  if (req.path === "/api" || req.path.startsWith("/api/") || (dev && req.path.startsWith("/media/"))) {
    return { status: 404, json: { error: { what: "Không có chức năng này.", next: "Tải lại trang rồi thử lại." } } };
  }
  if (req.path === "/rescue.html") return rescue(200);
  const shared = req.path.startsWith("/media/") ? null : fileIn(publicDir, req.path);
  // a word picture someone opens on its own runs nothing, whatever it holds
  const guard: Record<string, string> = req.path.startsWith("/words/") ? { "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'" } : {};
  if (vite) {
    if (shared) return { file: shared, headers: { "cache-control": "no-cache", ...guard } };
    let v: Vite;
    try {
      v = await vite;
    } catch {
      return isPage(req) ? rescue(500) : { status: 500, text: "Vite không chạy được." };
    }
    return {
      stream(res) {
        v.middlewares(req.raw, res, (err?: unknown) => {
          if (res.headersSent) return void res.end();
          if (!err) return void res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Không tìm thấy.");
          console.error(err);
          // a file of the page Vite cannot make (Claude's change broke it): the page's own entry shows the way out
          // (main.tsx), and a page that cannot be made at all gets rescue.html
          if (!isPage(req)) return void res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end(String(err));
          res.writeHead(500, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(fs.readFileSync(rescuePage));
        });
      },
    };
  }
  const index = path.join(dist, "index.html");
  if (!fs.existsSync(index)) return { text: "Trang chưa được build. Chạy: npm run app:build" };
  const file = fileIn(dist, req.path);
  if (file) return { file };
  if (shared) return { file: shared, headers: { "cache-control": "no-cache", ...guard } };
  return { file: index, headers: { "cache-control": "no-cache" } };
});

const first = fixedPort ?? readMachine().port;
let port = first;
let server: Server;
for (;;) {
  try {
    server = await serve(port, token);
    break;
  } catch (err) {
    const busy = (err as NodeJS.ErrnoException).code === "EADDRINUSE";
    if (busy && fixedPort !== null) {
      console.error(`Cổng ${fixedPort} (ABC_PORT) đang bận. Chọn cổng khác.`);
      process.exit(1);
    }
    if (!busy || port - first >= 9) throw err;
    port++;
  }
}

if (dev) {
  vite = startVite(server);
  vite.catch((err: unknown) => {
    console.error(err);
    console.error("Không mở được trang ở chế độ xem ngay (Vite). Tắt cửa sổ này rồi mở lại ứng dụng.");
  });
}

// Our own lock, now with the port a second start opens.
fs.writeFileSync(lockFile, JSON.stringify({ pid: process.pid, port, startedAt: Date.now() } satisfies Lock) + "\n");
// jobs.ts turns SIGINT/SIGTERM/SIGHUP into an exit; without it they would end the process with no exit event.
const EXIT_CODES = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143 } as const;
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  if (process.listenerCount(sig) === 0) process.once(sig, () => process.exit(EXIT_CODES[sig]));
}

const url = `http://127.0.0.1:${port}`;
console.log(`Mở ${url}`);
// a restart the server asked for itself (Claude changed its code): the page is open and finds it again
let restarted = false;
try {
  restarted = Date.now() - (JSON.parse(fs.readFileSync(restartMark, "utf8")) as { at: number }).at < 5 * 60_000;
} catch {
  // no restart
}
fs.rmSync(restartMark, { force: true });
if (fixedPort === null && !restarted) {
  open(url).then(
    (child) => child.on("error", () => {}),
    () => {},
  );
}
