// Publishing a video to the connected YouTube channel: the form's first values, the cover the person chose, and the
// job that uploads (scripts/youtube/upload.mjs, net lane, kind "upload", about = the video's key). A key is a video's
// id (<format>/<script>/<set>), a compilation's (ghep/<the beginning of its id>) or a Short's (short/<its id>). Only a 1080p file is published.
// The job always uploads private; the time it goes public comes last. What reached the channel is written down at once
// (app/data/youtube-uploads.json), so a job run again never makes a second video. Claude may draft the texts ("describe").
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { setInfoOf, setInfos } from "../../scripts/lib/args.mjs";
import { retryHeld } from "../../scripts/lib/files.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { listPlaylists, tagOf, textProblems, YoutubeError, type Playlist } from "../../scripts/lib/youtube.mjs";
import { formatOf, publicSet, readScript, scriptName } from "./catalog.ts";
import { addClaudeJob, contextOf, onClaudeReply } from "./claude.ts";
import { compilationByKey, partName } from "./compilations.ts";
import { shortByKey, shortViewByKey } from "./shorts.ts";
import { route, UserError } from "./http.ts";
import { addJob, listJobs, onJobEvent, onJobRetry, setResult, type Job } from "./jobs.ts";
import { receive } from "./media.ts";
import { readJson, writeJson } from "./store.ts";
import { videoView } from "./videos.ts";
import { connection, markExpired, told, youtubeApi } from "./youtube.ts";

export type Upload = { videoId: string; key: string; channelId: string; uploadKey: string; fileAt: number; at: number };
export type Target = {
  key: string;
  // as the queue and the page name it
  title: string;
  // from dancing-abc/, and its time
  file: string;
  fileAt: number;
  seconds: number;
  videoIds: string[];
  // the video's own thumbnail in out/, offered as the cover; null = not made yet; absent = none can be made (a compilation)
  thumbnail?: { file: string; at: number } | null;
  // the 1080p file is older than what the video is now: published anyway, if the person wants
  warnings: string[];
  // a Short: vertical, and YouTube takes no cover for it
  short?: true;
};
type Plan = {
  key: string;
  uploadKey: string;
  channelId: string;
  file: string;
  fileAt: number;
  title: string;
  description: string;
  tags: string[];
  kids: boolean;
  synthetic: boolean;
  cover: { at: number } | { file: string } | null;
  // added once the video is up, before its time
  playlists: { id: string; title: string }[];
  publishAt: number | null;
};

const UPLOADS = "youtube-uploads.json";
const FORM = "youtube-form.json";
const covers = path.join(dataDir, "covers");
const MAX_COVER = 20 * 1024 * 1024;
// a time nearer than this is refused here: the job may wait in the queue and take a while to upload
const AHEAD_MS = 15 * 60_000;
const UPLOAD = "scripts/youtube/upload.mjs";
const reload = "Tải lại trang rồi thử lại.";

export function uploads(): Upload[] {
  const v = readJson<Upload[]>(UPLOADS, []);
  return Array.isArray(v) ? v : [];
}

const active = (j: Job) => j.state === "waiting" || j.state === "running";
export const uploadJobOf = (key: string) => listJobs().find((j) => active(j) && j.kind === "upload" && j.about === key);

// The uploads waiting or running: title = on YouTube, videoId = once the video reached the channel.
export function uploading(): { key: string; title: string; uploadKey: string; publishAt: number | null; videoId?: string }[] {
  return listJobs()
    .filter((j) => active(j) && j.kind === "upload")
    .flatMap((j) => {
      try {
        const { key, title, uploadKey, publishAt } = JSON.parse(j.run.input ?? "") as Plan;
        const videoId = uploads().find((u) => u.uploadKey === uploadKey)?.videoId;
        return [{ key, title, uploadKey, publishAt, ...(videoId ? { videoId } : {}) }];
      } catch {
        return [];
      }
    });
}

// --- what is published ---

export async function targetOf(key: string): Promise<Target> {
  if (key.startsWith("ghep/")) {
    const c = await compilationByKey(key);
    if (!c) throw new UserError("Không tìm thấy video ghép này.", reload);
    if (!c.local || !c.made) throw new UserError("Video ghép này chưa có file.", "Bấm ghép trước rồi đăng.");
    if (c.made.parts.some((p) => p.file.endsWith("-draft.mp4"))) {
      throw new UserError("Video ghép chỉ đăng được khi mọi phần đều là bản đẹp.", "Làm bản đẹp cho các phần còn là bản nháp, ghép lại, rồi đăng.");
    }
    return {
      key,
      title: c.name,
      file: `out/${c.local.file}`,
      fileAt: c.local.at,
      seconds: c.made.seconds,
      videoIds: [],
      warnings: c.rejoin ? ["Danh sách hoặc các phần đã đổi từ lần ghép trước: video sẽ đăng là bản ghép cũ."] : [],
    };
  }
  if (key.startsWith("short/")) {
    const s = await shortViewByKey(key);
    if (!s) throw new UserError("Không tìm thấy Shorts này.", reload);
    if (!s.local || !s.made) throw new UserError("Shorts này chưa có file.", "Làm Shorts trước rồi đăng.");
    return {
      key,
      title: `Shorts ${s.title}, bộ ${s.setTitle}`,
      file: `out/${s.local.file}`,
      fileAt: s.local.at,
      seconds: s.made.seconds,
      videoIds: [],
      warnings: s.source === "remake" ? ["Bản đẹp của video đã được làm lại sau khi cắt Shorts này: Shorts sẽ đăng là bản cũ."] : [],
      short: true,
    };
  }
  const v = await videoView(key);
  if (!v) throw new UserError("Không tìm thấy video này.", reload);
  if (!v.local.final) throw new UserError("Video này chưa có bản đẹp.", "Làm bản đẹp trước rồi đăng.");
  const set = setInfoOf(await setInfos(), v.set)?.title ?? v.set;
  const warnings: string[] = [];
  if (v.stale.final) warnings.push(`Bản đẹp được làm trước khi ${v.formatTitle.toLowerCase()} này được sửa.`);
  if (v.staleOptions.final) warnings.push(`Bản đẹp được làm với tuỳ chọn khác bây giờ: ${v.staleOptions.final.join(", ")}.`);
  if (v.staleAssets.final) warnings.push("Bản đẹp được làm trước khi hình của một từ thay đổi.");
  return { key, title: `${v.title}, bộ ${set}`, file: `out/${v.local.final.file}`, fileAt: v.local.final.at, seconds: v.seconds ?? 0, videoIds: [v.id], ...(v.thumbnail !== undefined ? { thumbnail: v.thumbnail } : {}), warnings };
}

// What the format offers for the form, and the words of the video for Claude.
async function suggestion(key: string): Promise<{ title: string; description: string; tags: string[]; content: string }> {
  const empty = { title: "", description: "", tags: [], content: "" };
  const one = async (id: string) => {
    const v = await videoView(id);
    if (!v) return null;
    let cli;
    try {
      cli = formatOf(v.format);
    } catch {
      return null;
    }
    const read = readScript(cli, v.script);
    if (!cli.publish || !read || "problem" in read) return null;
    const set = publicSet(v.set, setInfoOf(await setInfos(), v.set)?.title);
    return cli.publish(read.script, { name: scriptName(cli, v.script), set });
  };
  if (key.startsWith("short/")) {
    const s = shortByKey(key);
    if (!s) return empty;
    const whole = await one(s.videoId);
    return {
      title: `${[s.title, s.subtitle].filter(Boolean).join(" | ").replace(/[<>]/g, "").slice(0, 92).trim()} #Shorts`,
      description: whole?.description ?? "",
      tags: whole?.tags ?? [],
      content: s.words.join("\n"),
    };
  }
  if (!key.startsWith("ghep/")) return (await one(key)) ?? empty;
  const c = await compilationByKey(key);
  if (!c) return empty;
  const parts = [];
  for (const p of c.parts) parts.push(await one(p.videoId));
  const first = parts.find(Boolean);
  return {
    title: c.name.slice(0, 100),
    description: first?.description ?? "",
    tags: first?.tags ?? [],
    content: parts.map((p, i) => (p ? `${partName(c.parts[i])}:\n${p.content}` : "")).filter(Boolean).join("\n\n"),
  };
}

// The form's choices of the last publish: kept for the next one.
// playlists = by group of videos (the same script with its other sets goes to the same ones)
type Form = { description?: string; kids?: boolean; synthetic?: boolean; hour?: number; minute?: number; playlists?: Record<string, string[]> };
// (Shorts apart from the whole videos of that script)
const groupOf = (key: string): string => {
  const s = shortByKey(key);
  return s ? `short:${groupOf(s.videoId)}` : key.slice(0, key.lastIndexOf("/"));
};

// Tomorrow at the hour of the last publish (19:00 the first time), on this machine's clock.
function tomorrowAt(f: Form): number {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(f.hour ?? 19, f.minute ?? 0, 0, 0);
  return d.getTime();
}

route("GET", "/api/youtube/form/*", async (req) => {
  const key = req.params["*"];
  const target = await targetOf(key);
  const s = await suggestion(key);
  const f = readJson<Form>(FORM, {});
  return {
    json: {
      target,
      channel: connection().channel ?? null,
      title: s.title,
      description: s.description,
      tags: s.tags,
      kids: f.kids ?? true,
      synthetic: f.synthetic ?? false,
      playlists: f.playlists?.[groupOf(key)] ?? [],
      publishAt: tomorrowAt(f),
    },
  };
});

// --- playlists ---

async function playlists(): Promise<Playlist[]> {
  try {
    return await listPlaylists(youtubeApi());
  } catch (err) {
    if (err instanceof YoutubeError && err.reason === "expired") markExpired();
    throw told(err);
  }
}

// Asked apart from the form: the form opens at once, and without the channel too.
route("GET", "/api/youtube/playlists", async () => ({ json: await playlists() }));

// The playlists asked for, as the channel has them now (nothing is asked of YouTube when none is).
async function chosenPlaylists(v: unknown): Promise<Plan["playlists"]> {
  const ids = Array.isArray(v) ? [...new Set(v)] : [];
  if (!ids.length) return [];
  const have = await playlists();
  return ids.map((id) => {
    const p = have.find((x) => x.id === id);
    if (!p) throw new UserError("Một danh sách phát đã chọn không còn trên kênh.", "Tải lại trang rồi chọn lại danh sách phát.");
    return { id: p.id, title: p.title };
  });
}

// --- the cover ---

// A picture the person chose, kept in app/data/covers/ until the job used it: its name.
route("PUT", "/api/youtube/cover", async (req) => {
  const type = String(req.raw.headers["content-type"] ?? "");
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[type.split(";")[0].trim()];
  if (!ext) throw new UserError("Ảnh bìa phải là file JPG, PNG hoặc WebP.", "Chọn một file ảnh như vậy.");
  const tooBig = () => new UserError("Ảnh lớn hơn 20 MB.", "Chọn một ảnh nhỏ hơn.");
  if (Number(req.raw.headers["content-length"] ?? 0) > MAX_COVER) throw tooBig();
  fs.mkdirSync(covers, { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  const size = await receive(req.raw, path.join(covers, name), tooBig, MAX_COVER);
  if (!size) throw new UserError("File ảnh rỗng.", "Chọn lại ảnh.");
  return { json: { file: name } };
});

function coverOf(v: unknown, { seconds, thumbnail }: Target): Plan["cover"] {
  if (v === null || v === undefined) return null;
  const c = v as { at?: unknown; file?: unknown; thumbnail?: unknown };
  // the video's own: which file that is comes from the video, never from the request
  if (c.thumbnail === true) {
    if (thumbnail) return { file: `out/${thumbnail.file}` };
    throw new UserError("Ảnh bìa của video này không còn trên máy.", "Bấm Làm ảnh bìa để làm lại, rồi đăng.");
  }
  if (typeof c.at === "number" && Number.isFinite(c.at)) return { at: Math.min(Math.max(0, c.at), Math.max(0, seconds - 0.1)) };
  if (typeof c.file === "string" && /^[\w-]+\.(jpg|png|webp)$/.test(c.file) && fs.existsSync(path.join(covers, c.file))) return { file: path.join(covers, c.file) };
  throw new UserError("Không tìm thấy ảnh bìa đã chọn.", "Chọn lại ảnh bìa rồi đăng.");
}

// --- publishing ---

const textOf = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim() : "");
function tagsOf(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((t): t is string => typeof t === "string").map((t) => t.replace(/[,<>]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean))];
}

// The texts as YouTube will get them, the two tags of this app included: what it would refuse, in words.
export function problemsOf(key: string, t: { title: string; description: string; tags: string[] }): string[] {
  return textProblems({ ...t, tags: [...t.tags, tagOf(key), `abcz-up:${crypto.randomUUID()}`] });
}

route("POST", "/api/youtube/publish", async (req) => {
  const b = await req.json<Record<string, unknown>>();
  const key = typeof b.key === "string" ? b.key : "";
  // the right messages for "not connected" and "sign in again"
  youtubeApi();
  const channel = connection().channel;
  if (!channel) throw new UserError("Máy này chưa nối với kênh YouTube.", "Mở Cài đặt, khối YouTube, để nối kênh.");
  const target = await targetOf(key);
  if (uploadJobOf(key)) throw new UserError("Video này đang được đăng lên YouTube.", "Đợi việc đó xong trong hàng đợi.");
  const texts = { title: textOf(b.title), description: textOf(b.description), tags: tagsOf(b.tags) };
  const wrong = problemsOf(key, texts);
  if (wrong.length) throw new UserError(wrong.join(" "), "Sửa những chỗ trên rồi bấm đăng lại.");
  let publishAt: number | null = null;
  if (b.publishAt !== null && b.publishAt !== undefined) {
    if (typeof b.publishAt !== "number" || !(b.publishAt >= Date.now() + AHEAD_MS)) throw new UserError("Giờ công khai phải sau bây giờ ít nhất 15 phút.", "Chọn một giờ muộn hơn.");
    publishAt = b.publishAt;
  }
  const plan: Plan = {
    key,
    uploadKey: crypto.randomUUID(),
    channelId: channel.id,
    file: target.file,
    fileAt: target.fileAt,
    ...texts,
    kids: b.kids !== false,
    synthetic: b.synthetic === true,
    cover: target.short ? null : coverOf(b.cover, target),
    playlists: await chosenPlaylists(b.playlists),
    publishAt,
  };
  const at = publishAt === null ? null : new Date(publishAt);
  const before = readJson<Form>(FORM, {});
  writeJson(FORM, {
    ...before,
    description: texts.description,
    kids: plan.kids,
    synthetic: plan.synthetic,
    ...(at ? { hour: at.getHours(), minute: at.getMinutes() } : {}),
    // absent = the page could not show them: the last choice stays for the next time
    ...(Array.isArray(b.playlists) ? { playlists: { ...before.playlists, [groupOf(key)]: plan.playlists.map((p) => p.id) } } : {}),
  } satisfies Form);
  const job = addJob({
    lane: "net",
    title: `Đăng lên YouTube: ${target.title}`,
    videoIds: target.videoIds,
    kind: "upload",
    about: key,
    run: { script: UPLOAD, args: [], input: JSON.stringify(plan) },
  });
  return { json: job };
});

// What the job says as it goes: the video reached the channel (written down at once), or the sign-in is gone.
onJobEvent((job, e) => {
  if (job.kind !== "upload") return;
  if (e.t === "expired") markExpired();
  if (e.t !== "uploaded" || typeof e.videoId !== "string") return;
  let plan: Plan;
  try {
    plan = JSON.parse(job.run.input ?? "") as Plan;
  } catch {
    return;
  }
  const list = uploads().filter((u) => u.videoId !== e.videoId);
  list.push({ videoId: e.videoId, key: plan.key, channelId: plan.channelId, uploadKey: plan.uploadKey, fileAt: plan.fileAt, at: Date.now() });
  writeJson(UPLOADS, list);
  // a picture of the person's own is no longer needed (the video's thumbnail in out/ stays)
  if (plan.cover && "file" in plan.cover && path.dirname(plan.cover.file) === covers) {
    const f = plan.cover.file;
    setTimeout(() => {
      if (!listJobs().some((j) => active(j) && (j.run.input ?? "").includes(JSON.stringify(f)))) retryHeld(() => fs.rmSync(f, { force: true }));
    }, 60_000).unref();
  }
});

// "Chạy lại": the same upload, under the same key, so a video that reached the channel is found and not made twice.
onJobRetry((old) => {
  if (old.kind !== "upload") return;
  let plan: Plan;
  try {
    plan = JSON.parse(old.run.input ?? "") as Plan;
  } catch {
    throw new UserError("Việc này không chạy lại được.", "Mở trang video rồi bấm Đăng lên YouTube.");
  }
  if (uploads().some((u) => u.uploadKey === plan.uploadKey)) {
    throw new UserError("Video này đã lên kênh rồi.", "Xem ở trang video. Ảnh bìa hay giờ hẹn chưa xong thì làm tiếp ở đó hoặc trong YouTube Studio.");
  }
  if (uploadJobOf(plan.key)) throw new UserError("Video này đang được đăng lên YouTube.", "Đợi việc đó xong trong hàng đợi.");
});

// --- Claude drafts the texts ---

const DESCRIBE = "describe";

route("POST", "/api/youtube/describe", async (req) => {
  const { key } = await req.json<{ key?: unknown }>();
  const target = await targetOf(typeof key === "string" ? key : "");
  const s = await suggestion(target.key);
  if (listJobs().some((j) => active(j) && j.kind === DESCRIBE && j.about === target.key)) {
    throw new UserError("Claude đang viết cho video này rồi.", "Đợi việc đó xong, hoặc huỷ nó, rồi bấm lại.");
  }
  const minutes = Math.max(1, Math.round(target.seconds / 60));
  const long = target.short ? `a vertical YouTube Short, about ${Math.round(target.seconds)} seconds long, cut from a longer video` : `about ${minutes} minute${minutes > 1 ? "s" : ""} long`;
  const prompt = [
    "Write the YouTube title, description and tags for a video for young children (2 to 5 years old), in English, for the parents who search for it.",
    `The video: "${target.title}", ${long}.`,
    // videos of one song differ by their letters: the title must keep saying which ones
    s.title && !target.key.startsWith("ghep/") ? `Its title for now: "${s.title}". Keep the name it starts with first, and the letters' name right after it, both word for word; only the rest is yours to write. Name the letters in the description too.` : "",
    s.content ? `Its words:\n${s.content}` : "",
    "Rules: the title at most 90 characters, no < or >, no emoji; the description 3 to 6 short lines, no < or >, no links, no hashtags, no made-up claims; 8 to 15 tags, each short, lower case.",
    'Answer with exactly one JSON object and nothing else: {"title": "...", "description": "...", "tags": ["...", "..."]}',
  ].filter(Boolean).join("\n\n");
  const job = await addClaudeJob({
    kind: DESCRIBE,
    about: target.key,
    title: `Viết tiêu đề YouTube: ${target.title}`,
    tools: "none",
    items: [{ id: DESCRIBE, label: "Viết tiêu đề và mô tả", prompt }],
    context: { key: target.key },
  });
  return { json: job };
});

// The answer, read and checked as YouTube would: the job's result is { title, description, tags } for the page.
onClaudeReply(DESCRIBE, (job, _id, text) => {
  const key = (contextOf(job) as { key?: unknown } | undefined)?.key;
  const json = /\{[\s\S]*\}/.exec(text)?.[0];
  const v = ((): { title?: unknown; description?: unknown; tags?: unknown } | null => {
    try {
      return json ? (JSON.parse(json) as { title?: unknown }) : null;
    } catch {
      return null;
    }
  })();
  if (!v || typeof key !== "string") return "Câu trả lời của Claude không đọc được. Bấm lại để thử lần nữa.";
  const texts = { title: textOf(v.title), description: textOf(v.description), tags: tagsOf(v.tags).slice(0, 20) };
  const wrong = problemsOf(key, texts);
  if (wrong.length) return `Chữ Claude viết chưa đúng luật của YouTube: ${wrong.join(" ")} Bấm lại để thử lần nữa.`;
  if (!setResult(job.id, texts)) return "Việc này đã bị xoá khỏi danh sách.";
});

