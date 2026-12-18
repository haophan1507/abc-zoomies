// Checks of scripts/lib/youtube.mjs against a stand-in for Google on 127.0.0.1: nothing goes on the network and no
// account is needed. Run: npm run youtube:check
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { runUpload, upTag } from "./upload.mjs";
import { addTag, addToPlaylist, authUrl, connect, listChannel, listPlaylists, myChannel, readClient, setCover, setPublishAt, startLogin, tagOf, tagsLength, textProblems, uploadVideo } from "../lib/youtube.mjs";

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};
// the error a call throws, or null
const thrown = async (fn) => {
  try {
    await fn();
    return null;
  } catch (err) {
    return err;
  }
};

// --- the stand-in ---

const google = {};
const reset = () =>
  Object.assign(google, {
    access: "access-1", renewals: 0, refuse: null, scope: "https://www.googleapis.com/auth/youtube", channels: [{ id: "UC1", title: "Kênh thử" }],
    // method + path of each request, in order; the bodies of those that carry JSON
    calls: [], bodies: [], revoked: [],
    sessions: 0, meta: null, got: Buffer.alloc(0), total: 0, videos: [],
    // what goes wrong in the upload: fail503 = answers 503 once after half a chunk was taken; cutLast = the line is cut
    // after the last byte was taken; noSession = the session is not known; stuck = takes nothing, ever
    fail503: false, cutLast: false, noSession: false, stuck: false,
    status: { privacyStatus: "private", selfDeclaredMadeForKids: true, embeddable: true, license: "youtube", publicStatsViewable: true, uploadStatus: "processed", madeForKids: true },
    cover: null, coverRefused: false,
    // the channel's videos for the playlist and for videos.list by ids: { id, tags, status, ... }; null = the old answer
    list: null, failPage: 0, hidden: [],
    // its playlists, and the videos put in one: "<playlist> <video>"
    playlists: [], inPlaylist: [],
  });
reset();
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const json = (status, v, headers = {}) => res.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(v));
  google.calls.push(`${req.method} ${url.pathname}`);
  if (url.pathname === "/token") {
    const p = new URLSearchParams(body.toString());
    google.bodies.push(Object.fromEntries(p));
    if (google.refuse) return json(400, { error: google.refuse });
    if (p.get("grant_type") === "refresh_token") google.access = `access-${++google.renewals + 1}`;
    return json(200, { access_token: google.access, expires_in: 3600, scope: google.scope, ...(p.get("code") ? { refresh_token: "refresh-1" } : {}) });
  }
  if (url.pathname === "/revoke") return json(200, {});
  if (req.headers.authorization !== `Bearer ${google.access}`) return json(401, { error: { code: 401, message: "Invalid Credentials", errors: [{ reason: "authError" }] } });
  if (url.pathname === "/api/channels") return json(200, { items: google.channels.map((c) => ({ id: c.id, snippet: { title: c.title, thumbnails: { default: { url: "https://yt/x.jpg" } } }, contentDetails: { relatedPlaylists: { uploads: "UU1" } } })) });
  if (url.pathname === "/api/playlists") {
    const from = Number(url.searchParams.get("pageToken") || 0);
    return json(200, { items: google.playlists.slice(from, from + 50), ...(from + 50 < google.playlists.length ? { nextPageToken: String(from + 50) } : {}) });
  }
  if (url.pathname === "/api/playlistItems" && req.method === "POST") {
    const { playlistId, resourceId } = JSON.parse(body.toString()).snippet;
    if (playlistId === "PLgone") return json(404, { error: { errors: [{ reason: "playlistNotFound" }] } });
    google.inPlaylist.push(`${playlistId} ${resourceId.videoId}`);
    return json(200, {});
  }
  if (url.pathname === "/api/playlistItems" && url.searchParams.get("videoId")) {
    const has = google.inPlaylist.includes(`${url.searchParams.get("playlistId")} ${url.searchParams.get("videoId")}`);
    return json(200, { items: has ? [{ id: "x" }] : [] });
  }
  if (url.pathname === "/api/playlistItems") {
    const all = google.list.filter((v) => !google.hidden.includes(v.id));
    const from = Number(url.searchParams.get("pageToken") || 0);
    if (google.failPage && from / 50 + 1 === google.failPage) return json(500, {});
    const next = from + 50 < all.length ? { nextPageToken: String(from + 50) } : {};
    return json(200, { items: all.slice(from, from + 50).map((v) => ({ contentDetails: { videoId: v.id } })), ...next });
  }
  if (url.pathname === "/api/videos" && req.method === "GET" && google.list) {
    const ids = url.searchParams.get("id").split(",");
    const items = google.list.filter((v) => ids.includes(v.id)).map((v) => ({ id: v.id, snippet: { title: v.title ?? v.id, tags: v.tags, publishedAt: v.publishedAt ?? "2026-12-01T00:00:00Z", description: "d", categoryId: "27" }, status: v.status, statistics: { viewCount: "7" } }));
    return json(200, { items });
  }
  if (url.pathname === "/api/videos" && req.method === "GET") return json(200, { items: google.status ? [{ id: url.searchParams.get("id"), status: google.status }] : [] });
  if (url.pathname === "/api/videos" && req.method === "PUT") {
    google.bodies.push(JSON.parse(body.toString()));
    return json(200, {});
  }
  if (url.pathname === "/upload/thumbnails/set") {
    if (google.coverRefused) return json(403, { error: { errors: [{ reason: "forbidden" }] } });
    google.cover = body;
    return json(200, {});
  }
  if (url.pathname === "/upload/videos" && req.method === "POST") {
    google.sessions++;
    google.meta = JSON.parse(body.toString());
    google.total = Number(req.headers["x-upload-content-length"]);
    return json(200, {}, { location: `http://127.0.0.1:${server.address().port}/session?upload_id=secret-session` });
  }
  if (url.pathname === "/session") {
    if (google.noSession) return json(404, {});
    const range = req.headers["content-range"];
    const where = () => (google.got.length === google.total ? json(201, { id: "vid1" }) : res.writeHead(308, google.got.length ? { range: `bytes=0-${google.got.length - 1}` } : {}).end());
    if (range.startsWith("bytes */")) return where();
    if (google.stuck) return json(503, {});
    const from = Number(/^bytes (\d+)-/.exec(range)[1]);
    if (from !== google.got.length) return json(400, { error: { message: `expected ${google.got.length}, got ${from}` } });
    if (google.fail503 && from > 0) {
      google.fail503 = false;
      google.got = Buffer.concat([google.got, body.subarray(0, 4 * 1024 * 1024)]);
      return json(503, {});
    }
    google.got = Buffer.concat([google.got, body]);
    if (google.got.length === google.total && !google.videos.length) {
      google.videos.push("vid1");
      google.list?.unshift({ id: "vid1", tags: google.meta.snippet.tags, status: { privacyStatus: "private", uploadStatus: "uploaded" } });
    }
    if (google.cutLast && google.got.length === google.total) {
      google.cutLast = false;
      return req.socket.destroy();
    }
    return where();
  }
  json(404, {});
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const hosts = { auth: `${base}/auth`, token: `${base}/token`, revoke: `${base}/revoke`, api: `${base}/api`, upload: `${base}/upload` };
const client = { clientId: "id-1", clientSecret: "shh" };

// --- texts and tags ---

check("a tag names the video", tagOf("song/zoomies/neon") === "abcz:song/zoomies/neon");
const long = tagOf(`song/${"x".repeat(120)}/neon`);
check("a tag that would be too long is a short hash", /^abcz:#[0-9a-f]{16}$/.test(long) && long === tagOf(`song/${"x".repeat(120)}/neon`), long);
check("tags counted as YouTube counts them", tagsLength(["abc", "kids song"]) === 3 + 1 + 9 + 2 && tagsLength([]) === 0);
const texts = (t) => textProblems({ title: "ABC", description: "", tags: [], ...t }).length;
check("good texts pass", texts({}) === 0 && texts({ title: "a".repeat(100) }) === 0 && texts({ title: "Bài hát ABC 🎵" }) === 0);
check("title: empty, too long, < or >", texts({ title: " " }) === 1 && texts({ title: "a".repeat(101) }) === 1 && texts({ title: "A <3" }) === 1);
check("description: counted in bytes, < or >", texts({ description: "ă".repeat(2500) }) === 0 && texts({ description: "ă".repeat(2501) }) === 1 && texts({ description: "a > b" }) === 1);
check("tags: too many, one too long", texts({ tags: Array(60).fill("alphabet x") }) === 1 && texts({ tags: ["a".repeat(101)] }) === 1);

// --- the key file ---

const file = (v) => thrown(() => readClient(typeof v === "string" ? v : JSON.stringify(v)));
check("a Desktop app key is read", readClient(JSON.stringify({ installed: { client_id: "a", client_secret: "b" } })).clientId === "a");
check("other files are refused", (await file("not json"))?.reason === "client" && (await file({ web: { client_id: "a" } }))?.reason === "client" && (await file("null"))?.reason === "client");

// --- signing in ---

const link = new URL(authUrl({ client, redirect: "http://127.0.0.1:5/", state: "s", challenge: "c" }, hosts));
check("the sign-in link asks for what is needed", link.searchParams.get("access_type") === "offline" && link.searchParams.get("code_challenge_method") === "S256" && link.searchParams.get("scope") === "https://www.googleapis.com/auth/youtube" && /consent/.test(link.searchParams.get("prompt")));
// opens the link as a browser would come back from Google
const back = (url, more) => {
  const u = new URL(url);
  return fetch(`${u.searchParams.get("redirect_uri")}?${new URLSearchParams({ state: u.searchParams.get("state"), ...more })}`);
};
{
  reset();
  const l = await startLogin(client, { hosts });
  const wrong = await back(l.url, { state: "other", code: "x" });
  const page = await back(l.url, { code: "good" });
  const got = await l.done;
  const sent = google.bodies[0];
  const challenge = new URL(l.url).searchParams.get("code_challenge");
  check("sign-in: a wrong state is refused, the right one gives the channel", wrong.status === 400 && page.status === 200 && got.refreshToken === "refresh-1" && got.channel.title === "Kênh thử" && got.channel.uploads === "UU1");
  check("sign-in: the verifier sent matches the challenge", crypto.createHash("sha256").update(sent.code_verifier).digest("base64url") === challenge && sent.redirect_uri === new URL(l.url).searchParams.get("redirect_uri"));
  check("sign-in: its server is closed after", (await thrown(() => back(l.url, { code: "again" }))) !== null);
}
for (const [name, set, query, reason] of [
  ["the person said no", {}, { error: "access_denied" }, "denied"],
  ["the YouTube tick was taken off", { scope: "openid" }, { code: "x" }, "scope"],
  ["an account with no channel", { channels: [] }, { code: "x" }, "nochannel"],
]) {
  reset();
  Object.assign(google, set);
  const l = await startLogin(client, { hosts });
  const done = thrown(() => l.done);
  await back(l.url, query);
  check(`sign-in: ${name}`, (await done)?.reason === reason);
}
{
  const l = await startLogin(client, { hosts, timeoutMs: 50 });
  check("sign-in: nobody came", (await thrown(() => l.done))?.reason === "timeout");
}

// --- tokens ---

{
  reset();
  const api = connect(client, "refresh-1", hosts);
  await myChannel(api);
  google.access = "another";
  const c = await myChannel(api);
  check("a token refused is renewed and the call made again", c?.id === "UC1" && google.renewals === 2);
  reset();
  google.refuse = "invalid_grant";
  const err = await thrown(() => myChannel(connect(client, "refresh-1", hosts)));
  check("a sign-in no longer good is told as such", err?.reason === "expired" && Boolean(err.what && err.next));
  const off = { ...hosts, token: "http://127.0.0.1:1/token" };
  check("no network is told as such", (await thrown(() => myChannel(connect(client, "refresh-1", off))))?.reason === "network");
}

// --- upload ---

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "abc-youtube-"));
const video = path.join(dir, "v.mp4");
const bytes = crypto.randomBytes(20 * 1024 * 1024 + 123);
fs.writeFileSync(video, bytes);
const waitMs = [1, 1, 1];
const upload = async (set) => {
  reset();
  Object.assign(google, set);
  const seen = [];
  const a = { file: video, snippet: { title: "ABC" }, status: { privacyStatus: "public", publishAt: "2020-01-01T00:00:00Z", selfDeclaredMadeForKids: true }, onProgress: (p) => seen.push(p), waitMs };
  let id = null;
  const err = await thrown(async () => (id = await uploadVideo(connect(client, "refresh-1", hosts), a)));
  return { id, err, seen };
};
const same = () => google.got.equals(bytes) && google.sessions === 1 && google.videos.length === 1;
{
  const r = await upload({});
  check("the whole file arrives", r.id === "vid1" && same(), r.err?.message);
  check("always private, whatever is asked, with no time", google.meta.status.privacyStatus === "private" && !("publishAt" in google.meta.status) && google.meta.status.selfDeclaredMadeForKids === true);
  check("progress goes up to 1", r.seen.at(-1) === 1 && r.seen.every((p, i) => !i || p >= r.seen[i - 1]));
}
check("503 in the middle: goes on from where it stopped", (await upload({ fail503: true })).id === "vid1" && same());
check("the line cut after the last byte: one video, its id found", (await upload({ cutLast: true })).id === "vid1" && same());
{
  const r = await upload({ noSession: true });
  check("a session gone: told, no second one started", r.err?.reason === "session" && google.sessions === 1);
  const s = await upload({ stuck: true });
  check("a server that never takes it: gives up", s.err?.reason === "server" && !/secret-session|access-|refresh-/.test(`${s.err.message}${s.err.what}${s.err.stack}`));
}
{
  reset();
  await setCover(connect(client, "refresh-1", hosts), "vid1", Buffer.from("jpeg"));
  check("the cover is sent", google.cover?.toString() === "jpeg");
}

// --- the time it goes public ---

const now = Date.now();
const at = async (time, status) => {
  reset();
  google.status = status === undefined ? google.status : status;
  const err = await thrown(() => setPublishAt(connect(client, "refresh-1", hosts), "vid1", time, now));
  return { err, sent: google.bodies.find((b) => b.status)?.status, calls: google.calls.length };
};
{
  const soon = await at(now + 4 * 60_000);
  check("a time too near or past: nothing sent", soon.err?.reason === "past" && soon.calls === 0 && (await at(now - 1)).err?.reason === "past" && (await at(NaN)).err?.reason === "past");
  const open = await at(now + 3_600_000, { privacyStatus: "public" });
  check("a video already public is left alone", open.err?.reason === "published" && !open.sent);
  check("a video no longer there", (await at(now + 3_600_000, null)).err?.reason === "gone");
  const ok = await at(now + 3_600_000);
  check("set: private, the time in UTC, the rest as it was", !ok.err && JSON.stringify(ok.sent) === JSON.stringify({ privacyStatus: "private", publishAt: new Date(now + 3_600_000).toISOString(), selfDeclaredMadeForKids: true, embeddable: true, license: "youtube", publicStatsViewable: true }), JSON.stringify(ok.sent));
  const none = await at(null);
  check("taken off: private, no time", !none.err && none.sent.privacyStatus === "private" && !("publishAt" in none.sent));
}

// --- the upload job ---

{
  const plan = (more) => ({ key: "song/abc/neon", uploadKey: "u1", channelId: "UC1", file: video, fileAt: fs.statSync(video).mtimeMs, title: "ABC", description: "", tags: ["abc"], kids: true, synthetic: false, cover: { at: 3 }, publishAt: now + 3_600_000, ...more });
  const job = async (set, more = {}, clock = () => now) => {
    reset();
    Object.assign(google, { list: [] }, set);
    const out = [];
    const write = process.stdout.write;
    process.stdout.write = (s) => (out.push(String(s)), true);
    const errWrite = console.error;
    console.error = (s) => out.push(String(s));
    let ok;
    try {
      ok = await runUpload(plan(more), connect(client, "refresh-1", hosts), { makeCover: async () => Buffer.from("jpeg"), now: clock, waitMs });
    } finally {
      process.stdout.write = write;
      console.error = errWrite;
    }
    const order = google.calls.filter((c) => /POST \/upload\/videos|thumbnails|PUT \/api\/videos/.test(c)).map((c) => c.split(" ")[1].split("/").pop() + (c.startsWith("PUT") ? ":put" : ""));
    return { ok, out: out.join(""), order, sent: google.bodies.find((b) => b.status)?.status };
  };
  const r = await job({});
  check("job: insert private, then the cover, then the time", r.ok && r.order.join(",") === "videos,set,videos:put" && google.meta.status.privacyStatus === "private" && !("publishAt" in google.meta.status) && r.sent?.publishAt === new Date(now + 3_600_000).toISOString(), r.order.join(","));
  check("job: tags carry the key and the job", google.meta.snippet.tags.includes("abcz:song/abc/neon") && google.meta.snippet.tags.includes(upTag("u1")) && google.meta.snippet.categoryId === "27");
  const late = await job({}, {}, (() => { let n = 0; return () => (n++ ? now + 3_600_000 : now); })());
  check("job: the time passed while uploading: stays private, ok with a problem", late.ok && !late.order.includes("videos:put") && /Giờ hẹn đã qua/.test(late.out));
  const refused = await job({ coverRefused: true });
  check("job: the cover refused: ok with a problem, the time still set", refused.ok && /youtube.com\/verify/.test(refused.out) && refused.order.includes("videos:put"));
  const again = await job({ list: [{ id: "old1", tags: [upTag("u1")], status: { privacyStatus: "private", uploadStatus: "processed" } }] });
  check("job: run again after its video arrived: no second insert", again.ok && !again.order.includes("videos") && again.order.includes("set") && google.sessions === 0, again.order.join(","));
  const lists = await job({}, { playlists: [{ id: "PL1", title: "Một" }, { id: "PLgone", title: "Mất" }, { id: "PL2", title: "Hai" }] });
  check("job: put in its playlists; one that is gone: ok with a problem, the rest and the time go on", lists.ok && google.inPlaylist.join() === "PL1 vid1,PL2 vid1" && /"Mất"/.test(lists.out) && lists.order.at(-1) === "videos:put", google.inPlaylist.join());
  await addToPlaylist(connect(client, "refresh-1", hosts), "PL1", "vid1");
  check("playlist: a video already in it is not added twice", google.inPlaylist.length === 2);
  google.playlists = Array.from({ length: 60 }, (_, i) => ({ id: `PL${i}`, snippet: { title: `T${String(60 - i).padStart(2, "0")}` }, status: { privacyStatus: "private" }, contentDetails: { itemCount: i } }));
  const read = await listPlaylists(connect(client, "refresh-1", hosts));
  check("playlists: all pages, by name", read.length === 60 && read[0].id === "PL59" && read[0].count === 59 && read[0].privacy === "private");
  const other = await job({}, { channelId: "UC2" });
  check("job: another channel connected: stops before uploading", other.ok === false && google.sessions === 0);
  const changed = await job({}, { fileAt: 1 });
  check("job: the file made again since: stops", changed.ok === false && google.sessions === 0);
  check("job: nothing printed holds a token or the session", ![r, late, refused, again, other].some((x) => /access-|refresh-1|secret-session/.test(x.out)));
}

// --- reading the channel ---

{
  const many = Array.from({ length: 120 }, (_, i) => ({ id: `v${String(i).padStart(4, "0")}`, tags: [], status: { privacyStatus: "public", uploadStatus: "processed" }, publishedAt: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString() }));
  const read = async (set, known = []) => {
    reset();
    Object.assign(google, { list: many.map((v) => ({ ...v })) }, set);
    let list = null;
    const err = await thrown(async () => (list = await listChannel(connect(client, "refresh-1", hosts), "UU1", known, { now })));
    return { list, err };
  };
  const all = await read({});
  check("channel: 120 videos over 3 pages", all.list?.length === 120 && new Set(all.list.map((v) => v.id)).size === 120 && all.list[0].id === "v0119" && all.list[0].views === 7);
  const later = new Date(now + 3_600_000).toISOString();
  const sched = await read({ list: [{ id: "s1", tags: ["abcz:x"], status: { privacyStatus: "private", publishAt: later, uploadStatus: "processed" } }] });
  check("channel: private with a time ahead is scheduled", sched.list?.[0].state === "scheduled" && sched.list[0].publishAt === now + 3_600_000 && sched.list[0].tags[0] === "abcz:x");
  const hidden = await read({ hidden: ["v0005"] }, ["v0005", "nothere1"]);
  check("channel: a known video the playlist leaves out is there; one YouTube lost is gone", hidden.list?.some((v) => v.id === "v0005" && v.state === "public") && hidden.list.find((v) => v.id === "nothere1")?.state === "gone");
  const broken = await read({ failPage: 2 });
  check("channel: a page failing fails the whole read", broken.err !== null && broken.list === null);
}
{
  reset();
  google.list = [{ id: "h1", tags: ["kids"], status: {} }];
  await addTag(connect(client, "refresh-1", hosts), "h1", "abcz:song/abc/neon");
  const sent = google.bodies.find((b) => b.snippet)?.snippet;
  check("adopt: the snippet sent back whole with the tag added", sent?.title === "h1" && sent.description === "d" && sent.categoryId === "27" && JSON.stringify(sent.tags) === JSON.stringify(["kids", "abcz:song/abc/neon"]));
  reset();
  google.list = [{ id: "h1", tags: Array(50).fill("alphabet song"), status: {} }];
  const full = await thrown(() => addTag(connect(client, "refresh-1", hosts), "h1", "abcz:song/abc/neon"));
  check("adopt: no room for the tag: refused, nothing sent", full?.reason === "invalidTags" && !google.bodies.some((b) => b.snippet));
}

fs.rmSync(dir, { recursive: true, force: true });
server.closeAllConnections();
server.close();
console.log(failed ? `\n${failed} mục hỏng` : "\nMọi mục đều đạt");
process.exit(failed ? 1 : 0);
