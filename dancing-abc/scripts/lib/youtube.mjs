// YouTube from this machine, over Google's plain HTTP API (no package): signing in to a channel, calling the API,
// uploading a video so that a lost connection goes on from where it stopped, and the time a video goes public.
// Rules kept here, whoever calls: a video is always uploaded private and with no time (uploadVideo), and a time is
// only given to a video that is private now and only if it is still ahead (setPublishAt).
// Every failure is a YoutubeError: `reason` for the code, `what` + `next` for the person (Vietnamese). No message holds
// a token, a code or the address of an upload session.
// `hosts` is there for scripts/youtube/check.mjs, which runs all of this against a stand-in.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";

export const GOOGLE = {
  auth: "https://accounts.google.com/o/oauth2/v2/auth",
  token: "https://oauth2.googleapis.com/token",
  revoke: "https://oauth2.googleapis.com/revoke",
  api: "https://www.googleapis.com/youtube/v3",
  upload: "https://www.googleapis.com/upload/youtube/v3",
};
// uploading, reading the channel's private videos, and changing a video's time and tags
const SCOPE = "https://www.googleapis.com/auth/youtube";
const CALL_MS = 60_000;

// --- errors ---

const AGAIN = "Đợi một lát rồi thử lại.";
const OWNER = "Mở Cài đặt, khối YouTube, rồi nhờ chủ kênh đăng nhập lại.";
// what each reason means for the person; Google's own reasons and this file's
const TEXTS = {
  network: ["Không kết nối được với YouTube.", "Kiểm tra mạng rồi thử lại."],
  server: ["YouTube đang trục trặc.", AGAIN],
  client: ["File khoá Google này không dùng được.", "Tải lại file khoá loại \"Desktop app\" từ Google Cloud rồi chọn file đó."],
  expired: ["Cần chủ kênh đăng nhập lại YouTube trên máy này.", OWNER],
  login: ["Google không nhận lần đăng nhập này.", "Bấm Đăng nhập Google để thử lại từ đầu."],
  denied: ["Chủ kênh chưa đồng ý cho ứng dụng dùng kênh.", "Đăng nhập lại và bấm đồng ý ở màn hình của Google."],
  scope: ["Ứng dụng chưa được phép quản lý video của kênh.", "Đăng nhập lại và để nguyên dấu tích ở quyền YouTube."],
  nochannel: ["Tài khoản Google này không có kênh YouTube.", "Đăng nhập lại bằng tài khoản của chủ kênh và chọn đúng kênh."],
  timeout: ["Chưa thấy ai đăng nhập.", "Bấm Đăng nhập Google để mở lại."],
  session: ["YouTube đã bỏ lần tải lên này.", "Bấm Chạy lại để tải lên lại."],
  past: ["Giờ hẹn đã qua hoặc còn quá sát.", "Chọn một giờ muộn hơn."],
  published: ["Video này không còn riêng tư trên YouTube.", "Muốn đổi thì mở YouTube Studio."],
  gone: ["Video này không còn trên kênh.", "Làm mới trạng thái của kênh."],
  invalidPublishAt: ["YouTube không nhận giờ hẹn này.", "Video từng công khai thì không hẹn giờ lại được. Nếu chưa từng, chọn giờ khác."],
  quotaExceeded: ["Ứng dụng đã dùng hết lượt gọi YouTube của hôm nay.", "Lượt mới có vào khoảng 14 đến 15 giờ chiều mỗi ngày (giờ Việt Nam)."],
  uploadLimitExceeded: ["Kênh đã tải lên hết số video cho phép trong ngày.", "Thử lại vào ngày mai."],
  youtubeSignupRequired: ["Tài khoản Google này không có kênh YouTube.", OWNER],
  accessNotConfigured: ["Dự án Google chưa bật YouTube Data API.", "Bật YouTube Data API v3 trong Google Cloud theo hướng dẫn rồi thử lại."],
  playlistNotFound: ["Danh sách phát này không còn trên kênh.", "Chọn danh sách khác."],
  playlistContainsMaximumNumberOfVideos: ["Danh sách phát này đã đầy.", "Chọn danh sách khác."],
  invalidTitle: ["YouTube không nhận tiêu đề này.", "Sửa tiêu đề rồi thử lại."],
  invalidDescription: ["YouTube không nhận mô tả này.", "Sửa mô tả rồi thử lại."],
  invalidTags: ["YouTube không nhận các thẻ này.", "Bớt thẻ rồi thử lại."],
  forbidden: ["YouTube không cho làm việc này.", "Nhờ chủ kênh kiểm tra kênh trong YouTube Studio."],
  other: ["YouTube báo lỗi.", "Thử lại. Nếu vẫn lỗi, gửi phần 'chi tiết' cho chủ dự án."],
};

export class YoutubeError extends Error {
  constructor(reason, message = "", status = 0) {
    super(message || reason);
    this.name = "YoutubeError";
    this.reason = reason;
    this.status = status;
    [this.what, this.next] = TEXTS[reason] ?? TEXTS.other;
  }
}

// Google's answer to a call that failed. Its own words go along as the message, for "chi tiết".
async function refusal(res) {
  let e = null;
  try {
    e = (await res.json())?.error;
  } catch {
    // not JSON: the status says it all
  }
  const given = e?.errors?.[0]?.reason;
  const reason = res.status >= 500 ? "server" : res.status === 401 && given !== "youtubeSignupRequired" ? "expired" : TEXTS[given] ? given : res.status === 403 ? "forbidden" : "other";
  return new YoutubeError(reason, `${res.status} ${given ?? ""} ${e?.message ?? ""}`.trim(), res.status);
}

// fetch, its failures told as ours. Never follows a redirect: the token would go along.
async function send(url, init, signal, ms = CALL_MS) {
  try {
    return await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.any([AbortSignal.timeout(ms), ...(signal ? [signal] : [])]) });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new YoutubeError("network", String(err?.cause?.code ?? err?.name ?? "fetch"));
  }
}

// --- signing in ---

/** the key of a "Desktop app" client, as Google Cloud gives it to download */
export function readClient(json) {
  let c;
  try {
    c = JSON.parse(json)?.installed;
  } catch {
    // told below
  }
  if (typeof c?.client_id !== "string" || !c.client_id) throw new YoutubeError("client", "no installed.client_id in the file");
  return { clientId: c.client_id, ...(typeof c.client_secret === "string" ? { clientSecret: c.client_secret } : {}) };
}

export function authUrl({ client, redirect, state, challenge }, hosts = GOOGLE) {
  const q = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: redirect,
    response_type: "code",
    scope: SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    // a refresh token, also when this app was allowed before; and the choice of account and channel every time
    access_type: "offline",
    prompt: "consent select_account",
    hl: "vi",
  });
  return `${hosts.auth}?${q}`;
}

async function askToken(client, more, hosts) {
  const body = new URLSearchParams({ client_id: client.clientId, ...(client.clientSecret ? { client_secret: client.clientSecret } : {}), ...more });
  const res = await send(hosts.token, { method: "POST", body });
  let v = null;
  try {
    v = await res.json();
  } catch {
    // told below
  }
  if (res.ok && v?.access_token) return v;
  if (res.status >= 500) throw new YoutubeError("server", `token ${res.status}`, res.status);
  const bad = ["invalid_client", "unauthorized_client", "deleted_client"].includes(v?.error);
  throw new YoutubeError(bad ? "client" : more.refresh_token ? "expired" : "login", `token ${res.status} ${v?.error ?? ""}`, res.status);
}

/** the code Google sent back, for tokens */
export async function exchange({ client, code, verifier, redirect }, hosts = GOOGLE) {
  const v = await askToken(client, { code, code_verifier: verifier, redirect_uri: redirect, grant_type: "authorization_code" }, hosts);
  if (!String(v.scope ?? "").split(" ").includes(SCOPE)) throw new YoutubeError("scope");
  if (!v.refresh_token) throw new YoutubeError("login", "no refresh token");
  return { refreshToken: v.refresh_token, accessToken: v.access_token };
}

/** the sign-in taken back at Google; a token no longer good is as good as gone */
export async function revoke(refreshToken, hosts = GOOGLE) {
  const res = await send(hosts.revoke, { method: "POST", body: new URLSearchParams({ token: refreshToken }) });
  if (!res.ok && res.status !== 400) throw await refusal(res);
}

const escape = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (title, text) =>
  `<!doctype html><html lang="vi"><meta charset="utf-8"><title>${escape(title)}</title><body style="font:18px/1.6 system-ui;max-width:32rem;margin:15vh auto;padding:0 1.5rem"><h1 style="font-size:1.6rem">${escape(title)}</h1><p>${escape(text)}</p>`;

/**
 * One sign-in. Google sends the browser back to a server of its own on 127.0.0.1 (the app's refuses requests other
 * sites start), open only until the answer came, cancel() or timeoutMs. url = the page to open; done = the refresh
 * token and the channel it is for, or a YoutubeError.
 */
export async function startLogin(client, { hosts = GOOGLE, timeoutMs = 10 * 60_000 } = {}) {
  const state = crypto.randomBytes(24).toString("base64url");
  const verifier = crypto.randomBytes(48).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  let settle;
  const done = new Promise((resolve, reject) => (settle = { resolve, reject }));
  // the caller may look at it later
  done.catch(() => {});
  let taken = false;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const answer = (status, title, text) => res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", connection: "close" }).end(page(title, text));
    // a stray request (the browser's favicon) or someone else's answer: the sign-in goes on waiting
    if (taken || req.method !== "GET" || url.pathname !== "/" || url.searchParams.get("state") !== state) return void answer(400, "Không dùng được", "Đường dẫn này không phải của lần đăng nhập đang chờ.");
    taken = true;
    void (async () => {
      try {
        const code = url.searchParams.get("code");
        if (!code) throw new YoutubeError(url.searchParams.get("error") === "access_denied" ? "denied" : "login", url.searchParams.get("error") ?? "no code");
        const { refreshToken } = await exchange({ client, code, verifier, redirect }, hosts);
        const channel = await myChannel(connect(client, refreshToken, hosts));
        if (!channel) throw new YoutubeError("nochannel");
        answer(200, "Đăng nhập xong", `Kênh: ${channel.title}. Đóng cửa sổ này rồi quay lại ứng dụng để xác nhận.`);
        settle.resolve({ refreshToken, channel });
      } catch (err) {
        const e = err instanceof YoutubeError ? err : new YoutubeError("other", String(err));
        answer(400, e.what, `${e.next} Đóng cửa sổ này rồi quay lại ứng dụng.`);
        settle.reject(e);
      } finally {
        close();
      }
    })();
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const redirect = `http://127.0.0.1:${server.address().port}/`;
  const close = () => {
    clearTimeout(timer);
    server.close();
  };
  const stop = (reason) => {
    // an answer being looked at ends by itself
    if (taken) return;
    taken = true;
    close();
    settle.reject(new YoutubeError(reason));
  };
  const timer = setTimeout(() => stop("timeout"), timeoutMs);
  return { url: authUrl({ client, redirect, state, challenge }, hosts), done, cancel: () => stop("denied") };
}

// --- calling the API ---

/** the API as the channel of this sign-in; the access token is asked for when needed and kept in memory only */
export function connect(client, refreshToken, hosts = GOOGLE) {
  let access = null;
  let asking = null;
  const renew = () => (asking ??= askToken(client, { refresh_token: refreshToken, grant_type: "refresh_token" }, hosts)
    .then((v) => void (access = v.access_token))
    .finally(() => (asking = null)));
  // a request with the token, made again once with a new one when it is refused
  const raw = async (url, init = {}, signal, ms) => {
    for (let again = false; ; again = true) {
      if (!access) await renew();
      const used = access;
      const res = await send(url, { ...init, headers: { ...init.headers, authorization: `Bearer ${used}` } }, signal, ms);
      if (res.status !== 401 || again) return res;
      await res.body?.cancel();
      if (access === used) access = null;
    }
  };
  const call = async (method, path, query = {}, body) => {
    const res = await raw(`${hosts.api}${path}?${new URLSearchParams(query)}`, { method, ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) });
    if (!res.ok) throw await refusal(res);
    return res.status === 204 ? null : res.json();
  };
  return { hosts, raw, call };
}

/** the channel signed in to; uploads = the playlist of its uploads. null = the account has none */
export async function myChannel(api) {
  const c = (await api.call("GET", "/channels", { part: "snippet,contentDetails", mine: "true" })).items?.[0];
  if (!c) return null;
  const thumb = c.snippet?.thumbnails?.default?.url;
  return { id: c.id, title: c.snippet?.title ?? "", ...(thumb ? { thumb } : {}), uploads: c.contentDetails?.relatedPlaylists?.uploads ?? "" };
}

// --- uploading ---

// Google wants a multiple of 256 KiB
const CHUNK = 8 * 1024 * 1024;
const CHUNK_MS = 20 * 60_000;
const WAIT_MS = [1000, 2000, 4000, 8000, 16_000, 32_000, 60_000];

/**
 * The file as a new private video of the channel: its id. Sent piece by piece; after a lost connection or a failing
 * server YouTube is asked how much it has and the rest is sent, waiting waitMs between tries (from the start again
 * each time something arrived). Only one upload session is ever started, so one call makes one video at most.
 */
export async function uploadVideo(api, { file, snippet, status, onProgress = () => {}, signal, waitMs = WAIT_MS }) {
  const total = fs.statSync(file).size;
  // private and with no time, whatever was asked: setPublishAt comes after
  const { publishAt: _, ...rest } = status;
  let tries = 0;
  const pause = async (err, res) => {
    if (tries >= waitMs.length) throw err;
    const asked = Number(res?.headers.get("retry-after")) * 1000;
    await new Promise((r) => setTimeout(r, Math.max(waitMs[tries++], Number.isFinite(asked) ? Math.min(asked, 5 * 60_000) : 0)));
    signal?.throwIfAborted();
  };

  let session = null;
  while (!session) {
    const res = await api.raw(
      `${api.hosts.upload}/videos?${new URLSearchParams({ uploadType: "resumable", part: "snippet,status" })}`,
      {
        method: "POST",
        headers: { "content-type": "application/json; charset=UTF-8", "x-upload-content-length": String(total), "x-upload-content-type": "video/mp4" },
        body: JSON.stringify({ snippet, status: { ...rest, privacyStatus: "private" } }),
      },
      signal,
    );
    if (res.ok) session = res.headers.get("location");
    if (session) break;
    const err = res.ok ? new YoutubeError("server", "no upload session") : await refusal(res);
    if (err.reason !== "server") throw err;
    await pause(err, res);
  }

  const fd = fs.openSync(file, "r");
  try {
    let at = 0;
    // after a failure: how much YouTube has is not known, so it is asked
    let lost = false;
    for (;;) {
      signal?.throwIfAborted();
      let body = "";
      let range = `bytes */${total}`;
      if (!lost) {
        body = Buffer.alloc(Math.min(CHUNK, total - at));
        if (fs.readSync(fd, body, 0, body.length, at) !== body.length) throw new YoutubeError("other", "the file changed while it was uploaded");
        range = `bytes ${at}-${at + body.length - 1}/${total}`;
      }
      let res = null;
      let err;
      try {
        res = await api.raw(session, { method: "PUT", headers: { "content-range": range }, body }, signal, CHUNK_MS);
      } catch (e) {
        if (!(e instanceof YoutubeError) || (e.reason !== "network" && e.reason !== "server")) throw e;
        err = e;
      }
      if (res?.ok) {
        const id = (await res.json())?.id;
        if (!id) throw new YoutubeError("other", "no video id in the answer");
        onProgress(1);
        return id;
      }
      if (res?.status === 308) {
        await res.body?.cancel();
        const has = Number(/-(\d+)$/.exec(res.headers.get("range") ?? "")?.[1] ?? -1) + 1;
        const more = has > at;
        // asked after a failure, "as much as before" is an answer, not progress
        if (more) tries = 0;
        else if (!lost) await pause(new YoutubeError("server", "nothing arrives"), res);
        at = has;
        lost = false;
        onProgress(at / total);
        continue;
      }
      if (res) {
        if (res.status === 404 || res.status === 410) throw new YoutubeError("session", `upload ${res.status}`, res.status);
        err = await refusal(res);
        if (err.reason !== "server") throw err;
      }
      await pause(err, res);
      lost = true;
    }
  } finally {
    fs.closeSync(fd);
  }
}

/** the picture of the video: a JPEG */
export async function setCover(api, id, jpeg) {
  const res = await api.raw(`${api.hosts.upload}/thumbnails/set?${new URLSearchParams({ videoId: id, uploadType: "media" })}`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: jpeg });
  if (!res.ok) throw await refusal(res);
}

// --- reading the channel ---

const PAGE = 50;
// a video id as YouTube makes them; anything else is never sent in a query
const isId = (id) => typeof id === "string" && /^[\w-]{1,64}$/.test(id);

/** the videos of the uploads playlist, newest first, up to `pages` pages of 50 */
async function uploadIds(api, uploads, pages) {
  const ids = [];
  let pageToken = "";
  for (let n = 0; n < pages; n++) {
    const r = await api.call("GET", "/playlistItems", { part: "contentDetails", playlistId: uploads, maxResults: String(PAGE), ...(pageToken ? { pageToken } : {}) });
    for (const it of r?.items ?? []) if (isId(it.contentDetails?.videoId)) ids.push(it.contentDetails.videoId);
    pageToken = r?.nextPageToken ?? "";
    if (!pageToken) break;
  }
  return ids;
}

function videoOf(v, now) {
  const st = v.status ?? {};
  const sn = v.snippet ?? {};
  const publishAt = st.publishAt ? Date.parse(st.publishAt) : NaN;
  const up = st.uploadStatus;
  const state =
    up === "failed" || up === "rejected" || up === "deleted" ? "failed"
    : up === "uploaded" ? "processing"
    : st.privacyStatus === "private" ? (publishAt > now ? "scheduled" : "private")
    : st.privacyStatus === "unlisted" ? "unlisted" : "public";
  const thumb = sn.thumbnails?.medium?.url ?? sn.thumbnails?.default?.url;
  const failure = st.failureReason ?? st.rejectionReason;
  return {
    id: v.id,
    title: sn.title ?? "",
    tags: Array.isArray(sn.tags) ? sn.tags : [],
    uploadedAt: Date.parse(sn.publishedAt ?? "") || 0,
    ...(thumb ? { thumb } : {}),
    views: Number(v.statistics?.viewCount ?? 0) || 0,
    state,
    ...(state === "scheduled" ? { publishAt } : {}),
    ...(state === "failed" && failure ? { failure } : {}),
  };
}

/** the videos with these ids; one missing is not in the answer */
async function videosById(api, ids, part, now) {
  const out = [];
  for (let i = 0; i < ids.length; i += PAGE) {
    const r = await api.call("GET", "/videos", { part, id: ids.slice(i, i + PAGE).join(","), maxResults: String(PAGE) });
    for (const v of r?.items ?? []) out.push(videoOf(v, now));
  }
  return out;
}

/**
 * The channel's videos, newest first: those of its uploads playlist, and the `known` ones (uploaded from this app, or
 * seen before) even when the playlist leaves them out. A known one YouTube no longer has is "gone". A page that fails
 * fails the whole read: no half list. pages = how many pages of the playlist (50 each) are read.
 */
export async function listChannel(api, uploads, known = [], { pages = Infinity, now = Date.now() } = {}) {
  const listed = await uploadIds(api, uploads, pages);
  const ids = [...new Set([...listed, ...known.filter(isId)])];
  const found = await videosById(api, ids, "snippet,status,statistics,processingDetails", now);
  const byId = new Map(found.map((v) => [v.id, v]));
  const gone = ids.filter((id) => !byId.has(id)).map((id) => ({ id, title: "", tags: [], uploadedAt: 0, views: 0, state: "gone" }));
  return [...found.sort((a, b) => b.uploadedAt - a.uploadedAt), ...gone];
}

/** a tag added to a video uploaded by hand, its snippet sent back whole (an update replaces all of it) */
export async function addTag(api, id, tag) {
  const v = (await api.call("GET", "/videos", { part: "snippet", id })).items?.[0];
  if (!v) throw new YoutubeError("gone");
  const sn = v.snippet ?? {};
  const tags = Array.isArray(sn.tags) ? sn.tags : [];
  if (tags.includes(tag)) return;
  if (tagsLength([...tags, tag]) > 500) throw new YoutubeError("invalidTags", "no room for one more tag");
  const kept = Object.fromEntries(["title", "description", "categoryId", "defaultLanguage", "defaultAudioLanguage"].filter((k) => sn[k] !== undefined).map((k) => [k, sn[k]]));
  await api.call("PUT", "/videos", { part: "snippet" }, { id, snippet: { ...kept, tags: [...tags, tag] } });
}

// --- playlists ---

/** the playlists the channel made itself, by name (not its uploads, which YouTube keeps) */
export async function listPlaylists(api) {
  const out = [];
  let pageToken = "";
  do {
    const r = await api.call("GET", "/playlists", { part: "snippet,status,contentDetails", mine: "true", maxResults: String(PAGE), ...(pageToken ? { pageToken } : {}) });
    for (const p of r?.items ?? []) {
      if (isId(p.id)) out.push({ id: p.id, title: p.snippet?.title ?? "", count: Number(p.contentDetails?.itemCount ?? 0) || 0, privacy: p.status?.privacyStatus ?? "public" });
    }
    pageToken = r?.nextPageToken ?? "";
  } while (pageToken);
  return out.sort((a, b) => a.title.localeCompare(b.title, "vi"));
}

/** a video put at the end of a playlist; one that is in it already is left as it is */
export async function addToPlaylist(api, playlistId, videoId) {
  const has = await api.call("GET", "/playlistItems", { part: "id", playlistId, videoId });
  if (has?.items?.length) return;
  await api.call("POST", "/playlistItems", { part: "snippet" }, { snippet: { playlistId, resourceId: { kind: "youtube#video", videoId } } });
}

// --- going public ---

/** a time nearer than this is refused: YouTube makes a video public at once when the time it gets has passed */
export const MIN_AHEAD_MS = 5 * 60_000;
// what of a video's status can be written, sent back as it was
const KEPT = ["selfDeclaredMadeForKids", "containsSyntheticMedia", "embeddable", "license", "publicStatsViewable"];

/** when a private video goes public by itself (ms); null = it stays private */
export async function setPublishAt(api, id, at, now = Date.now()) {
  // also refuses a time that is not a number
  if (at !== null && !(at >= now + MIN_AHEAD_MS)) throw new YoutubeError("past");
  const v = (await api.call("GET", "/videos", { part: "status", id })).items?.[0];
  if (!v) throw new YoutubeError("gone");
  if (v.status?.privacyStatus !== "private") throw new YoutubeError("published", String(v.status?.privacyStatus));
  const kept = Object.fromEntries(KEPT.filter((k) => v.status[k] !== undefined).map((k) => [k, v.status[k]]));
  await api.call("PUT", "/videos", { part: "status" }, { id, status: { privacyStatus: "private", ...(at === null ? {} : { publishAt: new Date(at).toISOString() }), ...kept } });
}

// --- texts and tags ---

const TAG = "abcz:";
/** the tag a video carries so any machine knows which one it is; YouTube silently drops a tag over 100 characters */
export function tagOf(key) {
  const tag = TAG + key;
  return tag.length <= 100 ? tag : `${TAG}#${crypto.createHash("sha256").update(key).digest("hex").slice(0, 16)}`;
}

/** the length YouTube counts (500 at most): a separator between tags, and quotes around one with a space */
export const tagsLength = (tags) => tags.reduce((n, t) => n + t.length + (/\s/.test(t) ? 2 : 0), Math.max(0, tags.length - 1));

/** what YouTube would refuse in the texts of a video, in words */
export function textProblems({ title, description, tags }) {
  const out = [];
  if (!title.trim()) out.push("Chưa có tiêu đề.");
  else if ([...title].length > 100) out.push("Tiêu đề dài quá 100 ký tự.");
  if (/[<>]/.test(title)) out.push("Tiêu đề không được có dấu < hoặc >.");
  if (Buffer.byteLength(description) > 5000) out.push("Mô tả dài quá.");
  if (/[<>]/.test(description)) out.push("Mô tả không được có dấu < hoặc >.");
  if (tagsLength(tags) > 500) out.push("Nhiều thẻ quá, bớt vài thẻ.");
  if (tags.some((t) => t.length > 100)) out.push("Có thẻ dài quá 100 ký tự.");
  return out;
}
