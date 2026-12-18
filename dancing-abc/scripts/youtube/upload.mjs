// The job "Đăng lên YouTube" (app/server/youtubePublish.ts adds it to the net lane): one 1080p video uploaded to the
// connected channel, private; then its cover and its playlists; then, last, the time it goes public. Its plan comes on stdin (JSON):
//   { key, uploadKey, channelId, file, fileAt, title, description, tags, kids, synthetic,
//     cover: { at } | { file } | null, playlists?: { id, title }[], publishAt: number | null }
// file and cover.file from dancing-abc/. Events (scripts/lib/events.mjs) and two of its own:
//   { t: "uploaded", videoId }   the video is on the channel (printed at once, before the cover and the time)
//   { t: "expired" }             the sign-in is no longer good: the app asks the channel's owner for a new one
// Once the video has an id the job ends well: a cover, a playlist or a time that failed is a problem, with what to do next. The job
// fails only when nothing reached the channel. A job run again first looks for a video tagged with its uploadKey, so
// a lost answer never makes a second video. Nothing printed holds a token or the address of an upload session.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { emit, jsonMode, say } from "../lib/events.mjs";
import { dataDir } from "../lib/machine.mjs";
import { addToPlaylist, connect, listChannel, MIN_AHEAD_MS, myChannel, readClient, setCover, setPublishAt, tagOf, uploadVideo, YoutubeError } from "../lib/youtube.mjs";

const root = path.resolve(import.meta.dirname, "..", "..");
const problem = (text) => (jsonMode ? emit({ t: "problem", text }) : console.error(text));
const told = (err) => (err instanceof YoutubeError ? `${err.what} ${err.next}` : `Có lỗi: ${err instanceof Error ? err.message : String(err)}`);

/** the tag that says which job made a video: a job run again finds its own */
export const upTag = (uploadKey) => `abcz-up:${uploadKey}`;

// A frame of the video at `at` seconds, or the person's picture, as the JPEG YouTube takes (1280×720, under 2 MB).
export function coverOf(plan) {
  const fit = "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=black";
  const from = "at" in plan.cover ? ["-ss", String(Math.max(0, Number(plan.cover.at) || 0)), "-i", path.resolve(root, plan.file)] : ["-i", path.resolve(root, plan.cover.file)];
  const args = ["-hide_banner", "-nostdin", "-v", "error", ...from, "-frames:v", "1", "-vf", fit, "-q:v", "3", "-f", "image2", "-c:v", "mjpeg", "pipe:1"];
  return new Promise((resolve, reject) => {
    execFile("ffmpeg", args, { encoding: "buffer", maxBuffer: 20 * 1024 * 1024, windowsHide: true }, (err, out) => {
      if (err || !out.length) reject(new Error(err?.code === "ENOENT" ? "Máy chưa có ffmpeg." : "Không lấy được hình cho ảnh bìa."));
      else resolve(out);
    });
  });
}

/**
 * The job's work with an API at hand (check.mjs gives a stand-in): true when the video is on the channel.
 * makeCover = the JPEG for plan.cover (ffmpeg here); now = the clock.
 */
export async function runUpload(plan, api, { makeCover = coverOf, now = Date.now, waitMs } = {}) {
  emit({ t: "step", id: "check", label: "Kiểm tra kênh và file" });
  const me = await myChannel(api);
  if (!me || me.id !== plan.channelId) {
    problem("Máy này đang nối với một kênh khác với lúc bấm đăng. Mở trang video, xem tên kênh rồi bấm đăng lại.");
    return false;
  }
  const file = path.resolve(root, plan.file);
  const st = fs.statSync(file, { throwIfNoEntry: false });
  if (!st) {
    problem("Không còn file bản đẹp của video này. Làm lại bản đẹp rồi đăng lại.");
    return false;
  }
  if (Math.abs(st.mtimeMs - plan.fileAt) >= 1) {
    problem("Bản đẹp của video đã được làm lại sau lúc bấm đăng. Mở trang đăng để xem lại rồi bấm đăng lần nữa.");
    return false;
  }

  // a job run again: the video it made before, if its answer was lost
  const mine = upTag(plan.uploadKey);
  const had = (await listChannel(api, me.uploads, [], { pages: 1 })).find((v) => v.tags.includes(mine));
  let id = had?.id;
  if (id) say("Video này đã lên kênh ở lần chạy trước, làm tiếp phần còn lại.");
  else {
    emit({ t: "step", id: "upload", label: "Tải video lên YouTube", part: 1, parts: 1 });
    id = await uploadVideo(api, {
      file,
      snippet: { title: plan.title, description: plan.description, tags: [...plan.tags, tagOf(plan.key), mine], categoryId: "27", defaultLanguage: "en", defaultAudioLanguage: "en" },
      status: { privacyStatus: "private", selfDeclaredMadeForKids: plan.kids === true, containsSyntheticMedia: plan.synthetic === true, embeddable: true, license: "youtube", publicStatsViewable: true },
      onProgress: (pct) => emit({ t: "progress", pct }),
      ...(waitMs ? { waitMs } : {}),
    });
  }
  emit({ t: "uploaded", videoId: id });
  say("Video đã lên kênh, đang ở chế độ riêng tư.");

  if (plan.cover) {
    emit({ t: "step", id: "cover", label: "Đặt ảnh bìa" });
    try {
      await setCover(api, id, await makeCover(plan));
    } catch (err) {
      const verify = err instanceof YoutubeError && err.status === 403;
      problem(verify ? "YouTube chưa cho đặt ảnh bìa: kênh cần được xác minh tại youtube.com/verify. Sau đó đặt ảnh bìa trong YouTube Studio." : `Chưa đặt được ảnh bìa. ${told(err)} Có thể đặt trong YouTube Studio.`);
    }
  }

  const lists = plan.playlists ?? [];
  if (lists.length) emit({ t: "step", id: "playlists", label: "Thêm vào danh sách phát" });
  for (const p of lists) {
    try {
      await addToPlaylist(api, p.id, id);
      say(`Đã thêm vào danh sách phát "${p.title}".`);
    } catch (err) {
      problem(`Chưa thêm được vào danh sách phát "${p.title}". ${told(err)} Có thể thêm trong YouTube Studio.`);
    }
  }

  if (plan.publishAt !== null && plan.publishAt !== undefined) {
    emit({ t: "step", id: "schedule", label: "Hẹn giờ công khai" });
    if (!(plan.publishAt >= now() + MIN_AHEAD_MS)) problem("Giờ hẹn đã qua trong lúc chờ tải lên. Video vẫn riêng tư; mở trang video để chọn giờ khác.");
    else {
      try {
        await setPublishAt(api, id, plan.publishAt, now());
        say("Đã hẹn giờ công khai.");
      } catch (err) {
        problem(`Chưa hẹn được giờ công khai, video vẫn riêng tư. ${told(err)} Mở trang video để hẹn lại.`);
      }
    }
  }
  return true;
}

async function main() {
  let ok = false;
  try {
    const plan = JSON.parse(fs.readFileSync(0, "utf8"));
    const client = readClient(fs.readFileSync(path.join(dataDir, "google-client.json"), "utf8"));
    const token = JSON.parse(fs.readFileSync(path.join(dataDir, "youtube-token.json"), "utf8"));
    if (token.expired) throw new YoutubeError("expired");
    ok = await runUpload(plan, connect(client, token.refreshToken));
  } catch (err) {
    if (err?.code === "ENOENT") problem("Máy này chưa nối với kênh YouTube. Mở Cài đặt, khối YouTube, để nối kênh.");
    else {
      if (err instanceof YoutubeError && err.reason === "expired") emit({ t: "expired" });
      problem(told(err));
    }
  }
  emit({ t: "done", ok, files: [], failed: [], skipped: [] });
  process.exitCode = ok ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) await main();
