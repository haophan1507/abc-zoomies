// The connected channel as the pages see it: its videos read from YouTube (kept in app/data/youtube-cache.json, read
// again when older than a minute, one read at a time), each matched to a video of this machine by its tag
// (abcz:<key>, youtube.mjs tagOf). The channel is the record: a video made public by hand in YouTube Studio shows as
// public here. The page can set, change or take off the time of a private video, and give a video uploaded by hand
// the tag of a video of this machine ("Đây là video…"). It never deletes a video and never makes one public.
import fs from "node:fs";
import path from "node:path";
import { root } from "../../scripts/lib/args.mjs";
import { addTag, listChannel, setPublishAt, tagOf, YoutubeError, type ChannelVideo } from "../../scripts/lib/youtube.mjs";
import { publish } from "./bus.ts";
import { isVideoKey } from "./catalog.ts";
import { compilationKeys } from "./compilations.ts";
import { shortKeys } from "./shorts.ts";
import { route, UserError } from "./http.ts";
import { onJobEnd } from "./jobs.ts";
import { readJson, writeJson } from "./store.ts";
import { videoKeys } from "./videos.ts";
import { connection, markExpired, told, uploadsPlaylist, youtubeApi } from "./youtube.ts";
import { uploading, uploadJobOf, uploads } from "./youtubePublish.ts";

type Cache = { channelId: string; fetchedAt: number; videos: ChannelVideo[] };
export type YoutubeView = {
  connection: ReturnType<typeof connection>;
  fetchedAt?: number;
  refreshing: boolean;
  error?: { what: string; next: string };
  // newest first; remade = the 1080p file on this machine is newer than the one uploaded; job = an upload waiting or running
  byKey: Record<string, { videos: ChannelVideo[]; remade: boolean; job?: string }>;
  // an abcz: tag, no such video on this machine
  elsewhere: ChannelVideo[];
  // uploaded by hand
  untagged: ChannelVideo[];
  // the videos waiting to go up, or going up: their titles on YouTube
  uploading: { key: string; title: string }[];
};

const CACHE = "youtube-cache.json";
const FRESH_MS = 60_000;
const AHEAD_MS = 15 * 60_000;
const outDir = path.join(root, "out");

let cache: Cache | null = readJson<Cache | null>(CACHE, null);
let reading: Promise<void> | null = null;
let error: YoutubeView["error"];

const changed = () => publish("youtube", null);

// One read of the channel at a time; a failure keeps the last read and says why.
function refresh(): Promise<void> {
  return (reading ??= (async () => {
    changed();
    try {
      const at = uploadsPlaylist();
      if (!at) return;
      const mine = cache?.channelId === at.channelId ? cache : null;
      const known = [...new Set([...uploads().filter((u) => u.channelId === at.channelId).map((u) => u.videoId), ...(mine?.videos.filter((v) => v.state !== "gone").map((v) => v.id) ?? [])])];
      const read = await listChannel(youtubeApi(), at.uploads, known);
      // what YouTube no longer has keeps the name it had
      const before = new Map(mine?.videos.map((v) => [v.id, v]));
      const videos = read.map((v) => (v.state === "gone" && before.has(v.id) ? { ...before.get(v.id)!, state: "gone" as const, publishAt: undefined } : v));
      cache = { channelId: at.channelId, fetchedAt: Date.now(), videos };
      writeJson(CACHE, cache);
      error = undefined;
    } catch (err) {
      if (err instanceof YoutubeError && err.reason === "expired") markExpired();
      const e = err instanceof YoutubeError || err instanceof UserError ? told(err) : null;
      error = e ? { what: e.what, next: e.next } : { what: "Chưa đọc được kênh.", next: "Bấm Làm mới để thử lại." };
    } finally {
      reading = null;
      changed();
    }
  })());
}

// The time of each 1080p file of this machine, by key.
function localFiles(): Map<string, number | undefined> {
  const out = new Map<string, number | undefined>();
  const at = (f: string) => fs.statSync(path.join(outDir, f), { throwIfNoEntry: false })?.mtimeMs;
  for (const v of videoKeys()) out.set(v.key, at(v.file));
  for (const c of [...compilationKeys(), ...shortKeys()]) out.set(c.key, at(c.file));
  return out;
}

export function youtubeView(): YoutubeView {
  const conn = connection();
  const at = uploadsPlaylist();
  if (at && !reading && (!cache || cache.channelId !== at.channelId || Date.now() - cache.fetchedAt > FRESH_MS)) void refresh();
  const view: YoutubeView = { connection: conn, refreshing: reading !== null, byKey: {}, elsewhere: [], untagged: [], uploading: uploading().map(({ key, title }) => ({ key, title })), ...(error ? { error } : {}) };
  if (!at || !cache || cache.channelId !== at.channelId) return view;
  view.fetchedAt = cache.fetchedAt;
  const files = localFiles();
  const tagged = new Map([...files.keys()].map((k) => [tagOf(k), k]));
  const sent = new Map(uploads().filter((u) => u.channelId === at.channelId).map((u) => [u.videoId, u]));
  for (const v of cache.videos) {
    const key = v.tags.map((t) => tagged.get(t)).find(Boolean) ?? (sent.get(v.id) && files.has(sent.get(v.id)!.key) ? sent.get(v.id)!.key : undefined);
    if (key) (view.byKey[key] ??= { videos: [], remade: false }).videos.push(v);
    else if (v.tags.some((t) => t.startsWith("abcz:")) || sent.has(v.id)) view.elsewhere.push(v);
    else if (v.state !== "gone") view.untagged.push(v);
  }
  for (const [key, e] of Object.entries(view.byKey)) {
    // the newest upload of this machine against the 1080p file now
    const last = e.videos.map((v) => sent.get(v.id)?.fileAt ?? 0).reduce((a, b) => Math.max(a, b), 0);
    const now = files.get(key);
    e.remade = Boolean(last && now && now - last >= 1);
  }
  for (const key of files.keys()) {
    const job = uploadJobOf(key)?.id;
    if (job) (view.byKey[key] ??= { videos: [], remade: false }).job = job;
  }
  return view;
}

// What the channel holds, for the shared book (ledger.ts), read again when older than `maxAge`; null = not connected, or
// not read yet. sent = the keys this machine uploaded, by the YouTube id.
export function channelNow(maxAge: number): { videos: ChannelVideo[]; sent: Map<string, string> } | null {
  const at = uploadsPlaylist();
  if (!at) return null;
  if (!reading && (!cache || cache.channelId !== at.channelId || Date.now() - cache.fetchedAt > maxAge)) void refresh();
  if (!cache || cache.channelId !== at.channelId) return null;
  return { videos: cache.videos, sent: new Map(uploads().filter((u) => u.channelId === at.channelId).map((u) => [u.videoId, u.key])) };
}

// After an upload the channel has changed.
onJobEnd((job) => {
  if (job.kind === "upload") void refresh();
});

route("GET", "/api/youtube", () => ({ json: youtubeView() }));

route("POST", "/api/youtube/refresh", async () => {
  youtubeApi();
  await refresh();
  return { json: youtubeView() };
});

const known = (id: string) => cache?.videos.find((v) => v.id === id);

// The time a private video goes public; null = it stays private.
route("PUT", "/api/youtube/videos/:id/publish-at", async (req) => {
  const { at } = await req.json<{ at?: unknown }>();
  const id = req.params.id;
  if (!known(id)) throw new UserError("Không tìm thấy video này trên kênh.", "Bấm Làm mới rồi thử lại.");
  if (at !== null && (typeof at !== "number" || !(at >= Date.now() + AHEAD_MS))) throw new UserError("Giờ công khai phải sau bây giờ ít nhất 15 phút.", "Chọn một giờ muộn hơn.");
  try {
    await setPublishAt(youtubeApi(), id, at as number | null);
  } catch (err) {
    if (err instanceof YoutubeError && err.reason === "expired") markExpired();
    if (err instanceof YoutubeError && err.reason === "published") {
      void refresh();
      throw new UserError("Video này đã công khai rồi.", "Muốn đổi thì mở YouTube Studio.");
    }
    throw told(err);
  }
  await refresh();
  return { json: youtubeView() };
});

// A video uploaded by hand is the video `key` of this machine: it gets that video's tag.
route("POST", "/api/youtube/videos/:id/adopt", async (req) => {
  const { key } = await req.json<{ key?: unknown }>();
  const id = req.params.id;
  if (!known(id)) throw new UserError("Không tìm thấy video này trên kênh.", "Bấm Làm mới rồi thử lại.");
  // a video made on another machine, or no longer here, can be named too: its script and its set are enough
  if (typeof key !== "string" || !(localFiles().has(key) || isVideoKey(key))) throw new UserError("Không tìm thấy video này trên máy.", "Tải lại trang rồi chọn lại.");
  try {
    await addTag(youtubeApi(), id, tagOf(key));
  } catch (err) {
    if (err instanceof YoutubeError && err.reason === "expired") markExpired();
    if (err instanceof YoutubeError && err.reason === "invalidTags") throw new UserError("Video này có nhiều thẻ quá, không thêm được thẻ để nhận ra nó.", "Bớt vài thẻ trong YouTube Studio rồi thử lại.");
    throw told(err);
  }
  await refresh();
  return { json: youtubeView() };
});
