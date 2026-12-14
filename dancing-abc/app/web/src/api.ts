// Calls to the app's local server. Every non-GET request carries the token from /api/session;
// every failure is thrown as an ApiError that says what happened and what to do next.

type ErrorBody = { error?: { what?: unknown; next?: unknown; detail?: unknown } };

export class ApiError extends Error {
  what: string;
  next: string;
  detail?: string;
  // 0 when the server could not be reached at all.
  status: number;
  body: unknown;
  constructor(p: { what: string; next: string; detail?: string; status: number; body: unknown }) {
    super(p.what);
    this.what = p.what;
    this.next = p.next;
    this.detail = p.detail;
    this.status = p.status;
    this.body = p.body;
  }
}

const unreachable = (detail: string) =>
  new ApiError({
    what: "Không kết nối được với ứng dụng.",
    next: "Bấm đúp lại file mở ứng dụng rồi tải lại trang.",
    detail,
    status: 0,
    body: null,
  });

let session: Promise<string> | null = null;

function token(): Promise<string> {
  session ??= fetch("/api/session")
    .then((r) => (r.ok ? (r.json() as Promise<{ token: string }>) : Promise.reject(new Error(`session: ${r.status}`))))
    .then((j) => j.token)
    .catch((e: unknown) => {
      // A failed fetch is not kept: the next call asks again.
      session = null;
      throw e;
    });
  return session;
}

// A Blob goes as it is (a file upload); anything else as JSON.
async function send<T>(method: string, path: string, body: unknown, retry: boolean): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== "GET") headers["x-app-token"] = await token().catch((e: unknown) => Promise.reject(unreachable(String(e))));
  const raw = body instanceof Blob;
  if (body !== undefined) headers["content-type"] = raw ? "application/octet-stream" : "application/json";
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  } catch (e) {
    throw unreachable(String(e));
  }
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  if (res.ok) return parsed as T;
  // The server hands out a new token each time it starts: after a restart, fetch it again once.
  if (res.status === 403 && method !== "GET" && retry) {
    session = null;
    return send(method, path, body, false);
  }
  const e = (parsed as ErrorBody | null)?.error;
  throw new ApiError({
    what: typeof e?.what === "string" ? e.what : "Ứng dụng trả lời lỗi.",
    next: typeof e?.next === "string" ? e.next : "Tải lại trang rồi thử lại.",
    detail: typeof e?.detail === "string" ? e.detail : e ? undefined : `${res.status} ${text.slice(0, 500)}`,
    status: res.status,
    body: parsed,
  });
}

export const api = {
  get: <T>(path: string) => send<T>("GET", path, undefined, true),
  post: <T>(path: string, body?: unknown) => send<T>("POST", path, body, true),
  put: <T>(path: string, body: unknown) => send<T>("PUT", path, body, true),
  del: <T = unknown>(path: string) => send<T>("DELETE", path, undefined, true),
  // The file itself is the request body (PUT).
  upload: <T>(path: string, file: Blob) => send<T>("PUT", path, file, true),
};

// Any thrown value as the two parts every message on the page has.
export function asProblem(err: unknown): { what: string; next: string; detail?: string } {
  if (err instanceof ApiError) return { what: err.what, next: err.next, detail: err.detail };
  return {
    what: "Có lỗi trên trang.",
    next: "Tải lại trang rồi thử lại; nếu vẫn lỗi, bấm 'chi tiết' rồi nhờ Claude xem.",
    detail: err instanceof Error ? (err.stack ?? err.message) : String(err),
  };
}
