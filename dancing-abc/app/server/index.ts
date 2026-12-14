// The app's local server: `npm run app`. Serves the page from app/web/dist/ and the API under /api/.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import open from "open";
import { readMachine } from "../../scripts/lib/machine.mjs";
import { route, serve } from "./http.ts";
import "./bus.ts";

const here = import.meta.dirname;
const web = path.join(here, "..", "web");
const dist = path.join(web, "dist");

// Newest modification time of a file or of any file under a folder; 0 if there is none.
function newest(p: string): number {
  const st = fs.statSync(p, { throwIfNoEntry: false });
  if (!st) return 0;
  if (!st.isDirectory()) return st.mtimeMs;
  return Math.max(0, ...fs.readdirSync(p).map((n) => newest(path.join(p, n))));
}

// The page is built when it has never been, or when its source changed since (e.g. after an
// update). Vite runs as `node vite.js`, so no shell or .cmd shim is needed on Windows.
const built = newest(path.join(dist, "index.html"));
const source = Math.max(newest(path.join(web, "src")), newest(path.join(web, "index.html")), newest(path.join(web, "vite.config.mts")));
if (built < source) {
  console.log("Đang build trang…");
  const vite = path.join(here, "..", "..", "node_modules", "vite", "bin", "vite.js");
  const r = spawnSync(process.execPath, [vite, "build", web], { stdio: "inherit", windowsHide: true });
  if (r.status !== 0) console.error("Build trang bị lỗi. Chạy npm run app:build để xem lỗi.");
}

// Any non-GET request must carry this; the page gets it from /api/session.
const token = crypto.randomBytes(32).toString("hex");

route("GET", "/api/session", () => ({ json: { token } }));

// Feature modules register their own routes on import. Each is loaded only once it exists.
for (const name of ["jobs", "videos", "catalog", "media", "system"]) {
  const file = path.join(here, `${name}.ts`);
  if (fs.existsSync(file)) await import(pathToFileURL(file).href);
}

// The page: a file of dist/ when there is one, index.html for every other path.
route("GET", "/*", (req) => {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    return { status: 404, json: { error: { what: "Không có chức năng này.", next: "Tải lại trang rồi thử lại." } } };
  }
  const index = path.join(dist, "index.html");
  if (!fs.existsSync(index)) return { text: "Trang chưa được build. Chạy: npm run app:build" };
  const file = path.resolve(dist, "." + req.path);
  const rel = path.relative(dist, file);
  const inside = rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel) && !file.includes("\0");
  if (inside && fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return { file };
  return { file: index, headers: { "cache-control": "no-cache" } };
});

const first = readMachine().port;
let port = first;
for (;;) {
  try {
    await serve(port, token);
    break;
  } catch (err) {
    const busy = (err as NodeJS.ErrnoException).code === "EADDRINUSE";
    if (!busy || port - first >= 9) throw err;
    port++;
  }
}

const url = `http://127.0.0.1:${port}`;
console.log(`Mở ${url}`);
open(url).then(
  (child) => child.on("error", () => {}),
  () => {},
);
