// Routing and the guard every request passes: the Host, Origin and token checks run here, before
// any route, static files included.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream";

export type Req = {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  json<T>(): Promise<T>;
  raw: IncomingMessage;
};

export type Res = {
  status?: number;
  json?: unknown;
  file?: string;
  // Plain text body.
  text?: string;
  // The handler takes over the response (event stream).
  stream?: (res: ServerResponse) => void;
  headers?: Record<string, string>;
};

export type Handler = (req: Req) => Promise<Res> | Res;

// An error the user can act on: what happened, and what to do next.
// `detail` is technical text for the "chi tiết" button (e.g. the last lines a command printed).
export class UserError extends Error {
  what: string;
  next: string;
  detail?: string;
  constructor(what: string, next: string, detail?: string) {
    super(what);
    this.what = what;
    this.next = next;
    this.detail = detail;
  }
}

type Route = { method: string; parts: string[]; handler: Handler };
const routes: Route[] = [];

// Pattern segments: literal, ":name", or a final "*" that takes the rest of the path.
// Routes with a "*" are kept after all the others, whatever the order they were added in.
export function route(method: string, pattern: string, h: Handler): void {
  routes.push({ method, parts: pattern.split("/").filter(Boolean), handler: h });
  routes.sort((a, b) => Number(a.parts.includes("*")) - Number(b.parts.includes("*")));
}

function match(parts: string[], segs: string[]): Record<string, string> | null {
  const params: Record<string, string> = {};
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p === "*" && i === parts.length - 1) {
      params["*"] = segs.slice(i).join("/");
      return params;
    }
    if (i >= segs.length) return null;
    if (p.startsWith(":")) params[p.slice(1)] = segs[i];
    else if (p !== segs[i]) return null;
  }
  return parts.length === segs.length ? params : null;
}

function find(method: string, segs: string[]): { handler: Handler; params: Record<string, string> } | null {
  for (const r of routes) {
    if (r.method !== method) continue;
    const params = match(r.parts, segs);
    if (params) return { handler: r.handler, params };
  }
  return null;
}

const digest = (s: string) => crypto.createHash("sha256").update(s).digest();

function tokenOk(got: string | undefined, token: string): boolean {
  return typeof got === "string" && crypto.timingSafeEqual(digest(got), digest(token));
}

function allowed(req: IncomingMessage, port: number, token: string): boolean {
  if (req.headers.host !== `127.0.0.1:${port}`) return false;
  const origin = req.headers.origin;
  if (origin !== undefined && origin !== `http://127.0.0.1:${port}`) return false;
  // Browsers mark requests another site makes (an <img>, a link) even when they send no Origin.
  const site = req.headers["sec-fetch-site"];
  if (site !== undefined && site !== "same-origin" && site !== "none") return false;
  if (req.method !== "GET") {
    const got = req.headers["x-app-token"];
    if (!tokenOk(Array.isArray(got) ? got[0] : got, token)) return false;
  }
  return true;
}

const MAX_BODY = 1024 * 1024;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new UserError("Dữ liệu gửi lên quá lớn.", "Tải lại trang rồi thử lại."));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

// Sends a file; honours a single "bytes=a-b" range so videos can be seeked. The file is closed as soon
// as the browser drops the request (it does on every seek): `pipe` would keep it open, and on Windows
// a file kept open cannot be replaced by a new render or deleted.
function sendFile(req: IncomingMessage, res: ServerResponse, file: string, status: number, headers: Record<string, string>) {
  let size: number;
  try {
    const st = fs.statSync(file);
    if (!st.isFile()) throw new Error("not a file");
    size = st.size;
  } catch {
    send(res, 404, { error: { what: "Không tìm thấy file.", next: "Tải lại trang rồi thử lại." } });
    return;
  }
  const type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const base = { "content-type": type, "accept-ranges": "bytes", ...headers };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      res.writeHead(416, { "content-range": `bytes */${size}` }).end();
      return;
    }
    res.writeHead(206, { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) });
    pipeline(fs.createReadStream(file, { start, end }), res, () => {});
    return;
  }
  res.writeHead(status, { ...base, "content-length": String(size) });
  pipeline(fs.createReadStream(file), res, () => {});
}

function send(res: ServerResponse, status: number, json: unknown, headers: Record<string, string> = {}) {
  const body = JSON.stringify(json);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...headers,
  });
  res.end(body);
}

async function handle(req: IncomingMessage, res: ServerResponse, port: number, token: string) {
  res.setHeader("x-content-type-options", "nosniff");
  if (!allowed(req, port, token)) {
    send(res, 403, { error: { what: "Yêu cầu bị từ chối.", next: "Mở ứng dụng từ đúng địa chỉ máy chủ đã in ra." } });
    return;
  }
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
  let segs: string[];
  try {
    segs = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    send(res, 400, { error: { what: "Địa chỉ không hợp lệ.", next: "Kiểm tra lại địa chỉ trên thanh trình duyệt." } });
    return;
  }
  const found = find(req.method ?? "GET", segs);
  if (!found) {
    send(res, 404, { error: { what: "Không có chức năng này.", next: "Tải lại trang rồi thử lại." } });
    return;
  }
  const r: Req = {
    method: req.method ?? "GET",
    path: "/" + segs.join("/"),
    params: found.params,
    query: url.searchParams,
    raw: req,
    // every route reads an object: anything else (null, a list, a number) is refused like text that is not JSON
    async json<T>() {
      const body = await readBody(req);
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = null;
      }
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new UserError("Dữ liệu gửi lên không đọc được.", "Tải lại trang rồi thử lại.");
      }
      return parsed as T;
    },
  };
  try {
    const out = await found.handler(r);
    const status = out.status ?? 200;
    const headers = out.headers ?? {};
    if (out.stream) out.stream(res);
    else if (out.file) sendFile(req, res, out.file, status, headers);
    else if (out.text !== undefined) {
      res.writeHead(status, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...headers });
      res.end(out.text);
    } else send(res, status, out.json ?? null, headers);
  } catch (err) {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    if (err instanceof UserError) send(res, 400, { error: { what: err.what, next: err.next, ...(err.detail ? { detail: err.detail } : {}) } });
    else {
      console.error(err);
      send(res, 500, {
        error: {
          what: "Có lỗi trong ứng dụng.",
          next: "Bấm 'chi tiết' rồi nhờ Claude xem.",
          detail: err instanceof Error ? (err.stack ?? err.message) : String(err),
        },
      });
    }
  }
}

// Listens on 127.0.0.1 only. Rejects if the port cannot be taken (e.g. EADDRINUSE).
export function serve(port: number, token: string): Promise<Server> {
  const server = http.createServer((req, res) => {
    void handle(req, res, port, token);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve(server);
    });
  });
}
