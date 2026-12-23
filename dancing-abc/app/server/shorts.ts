// Shorts: a vertical cut of a finished video (app/data/shorts.json, never in git). The person ticks parts of the video (its
// sung lines, its questions: FormatCli.short) and the parts next to each other become one piece; scripts/short.mjs (kind
// "short", machine lane, about = the Short's id) puts the pieces together. A Short has its own file in out/
// (short-<title>-<id>.mp4, named once) and is made from the 1080p version only: that one made again since makes it "nên
// làm lại". It stays when its video is deleted.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ShortPart } from "../../src/formats/cliTypes.ts";
import { derive } from "../../scripts/lib/derive.mjs";
import { root, setInfoOf, setInfos } from "../../scripts/lib/args.mjs";
import { isHeld, retryHeld } from "../../scripts/lib/files.mjs";
import { publish } from "./bus.ts";
import { formatOf, optionsOf, publicSet, readScript } from "./catalog.ts";
import { route, UserError } from "./http.ts";
import { addJob, listJobs, onJobEnd, onJobEvent, onJobRetry, type Job } from "./jobs.ts";
import { suggest } from "./shortSuggest.ts";
import { readJson, writeJson } from "./store.ts";
import { writing } from "./updating.ts";
import { videoView, type VideoView } from "./videos.ts";

export type Short = {
  // 8 hex digits: also its name on YouTube (keyOf)
  id: string;
  videoId: string;
  // as the video was called when it was made (kept for a video since deleted)
  videoTitle: string;
  setTitle: string;
  // the two lines above the picture; the title is also what the pages call it
  title: string;
  subtitle: string;
  // the parts ticked (indexes in the video's parts), what is said in them, and the pieces they make
  picks: number[];
  words: string[];
  pieces: [number, number][];
  file: string;
  createdAt: number;
  // the last job that ended well; videoAt = the 1080p file's time then
  made?: { at: number; seconds: number; videoAt: number };
};
export type ShortView = Short & {
  local?: { file: string; at: number };
  // remake = its video's 1080p version was made again since; gone = the video or that version is not here
  source: "ok" | "remake" | "gone";
};

const FILE = "shorts.json";
const SCRIPT = "scripts/short.mjs";
const outDir = path.join(root, "out");
const TITLE_CHARS = 60;
const SUBTITLE_CHARS = 40;
// YouTube's own limit for a Short
const MAX_SEC = 180;
// how much the page ticks by itself
const SUGGESTED_SEC = 40;
const reload = "Tải lại trang rồi thử lại.";

const saved = readJson<Short[]>(FILE, []);
let list: Short[] = Array.isArray(saved) ? saved : [];
const changed = () => {
  writeJson(FILE, list);
  publish("shorts", null);
};

export const keyOf = (s: { id: string }) => `short/${s.id}`;
const active = (j: Job) => j.state === "waiting" || j.state === "running";

function get(id: string): Short {
  const s = list.find((x) => x.id === id);
  if (!s) throw new UserError("Không tìm thấy Shorts này.", reload);
  return s;
}

function notBusy(s: Short): void {
  const job = listJobs().find((j) => active(j) && ((j.kind === "short" && j.about === s.id) || (j.kind === "upload" && j.about === keyOf(s))));
  if (job?.kind === "upload") throw new UserError("Shorts này đang được đăng lên YouTube.", "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi.");
  if (job) throw new UserError("Shorts này đang được làm.", "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi.");
}

async function view(s: Short): Promise<ShortView> {
  const st = fs.statSync(path.join(outDir, s.file), { throwIfNoEntry: false });
  const final = (await videoView(s.videoId))?.local.final;
  const source = !final ? "gone" : s.made && Math.abs(final.at - s.made.videoAt) >= 1 ? "remake" : "ok";
  return { ...s, ...(st?.isFile() ? { local: { file: s.file, at: st.mtimeMs } } : {}), source };
}

// For YouTube and the shared book: every Short's key and file, and one of them by its key.
export function shortKeys(): { key: string; file: string; title: string; setTitle: string }[] {
  return list.map((s) => ({ key: keyOf(s), file: s.file, title: s.title, setTitle: s.setTitle }));
}
export const shortByKey = (key: string): Short | undefined => list.find((s) => keyOf(s) === key);
export async function shortViewByKey(key: string): Promise<ShortView | null> {
  const s = shortByKey(key);
  return s ? view(s) : null;
}

// --- the parts of a video ---

async function sourceOf(videoId: unknown): Promise<{ v: VideoView; parts: ShortPart[]; first: number }> {
  const v = typeof videoId === "string" ? await videoView(videoId) : null;
  if (!v) throw new UserError("Không tìm thấy video này.", reload);
  if (!v.local.final) throw new UserError("Video này chưa có bản đẹp.", "Làm bản đẹp (1080p) trước rồi làm Shorts.");
  const cli = formatOf(v.format);
  if (!cli.short) throw new UserError("Dạng video này chưa làm Shorts được.", "Chọn một video khác.");
  const read = readScript(cli, v.script);
  if ("problem" in read) throw new UserError(read.problem, reload);
  // a song sung faster, or twice, has other times than the one on disk
  const made = await derive(cli, v.script, read.script, optionsOf(v.flags, cli.flags).flags);
  if (made && "problem" in made) throw new UserError(`Chưa làm Shorts được: ${made.problem}.`, "Đổi tuỳ chọn của video rồi thử lại.", made.detail);
  const s = cli.short(made ? made.script : read.script);
  return { v, parts: s.parts.filter((p) => p.end > p.start), first: s.first };
}

// The parts from the first one on that make about SUGGESTED_SEC.
function suggested(parts: ShortPart[], first: number): number[] {
  const out: number[] = [];
  let sec = 0;
  for (let i = first; i < parts.length; i++) {
    const d = parts[i].end - parts[i].start;
    if (out.length && sec + d > SUGGESTED_SEC) break;
    out.push(i);
    sec += d;
  }
  return out;
}

route("GET", "/api/videos/:id/short-parts", async (req) => {
  const { v, parts, first } = await sourceOf(req.params.id);
  const warnings: string[] = [];
  if (v.stale.final || v.staleOptions.final) warnings.push("Bản đẹp được làm trước lần sửa gần nhất: giờ của các câu dưới đây có thể lệch. Nên làm lại bản đẹp trước.");
  // the set is in the line under the title: Shorts of one song's videos are told apart by it, on YouTube too
  const set = publicSet(v.set, setInfoOf(await setInfos(), v.set)?.title);
  return { json: { title: v.title, subtitle: `${set} ${v.format === "song" ? "Song" : "Quiz"} for Kids`.slice(0, SUBTITLE_CHARS), file: v.local.final, parts, picks: suggested(parts, first), maxSec: MAX_SEC, warnings } };
});

// Asked apart from the parts: measuring the video takes a few seconds, the page opens at once.
route("GET", "/api/videos/:id/short-suggestions", async (req) => {
  const { v, parts } = await sourceOf(req.params.id);
  const final = v.local.final!;
  return { json: await suggest(path.join(outDir, final.file), final.at, parts) };
});

// --- making ---

type Asked = { title?: unknown; subtitle?: unknown; picks?: unknown };

function lineOf(v: unknown, max: number, what: string): string {
  // eslint-disable-next-line no-control-regex
  const s = typeof v === "string" ? v.replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().normalize("NFC") : "";
  if ([...s].length > max) throw new UserError(`${what} dài quá ${max} ký tự.`, "Viết ngắn hơn rồi thử lại.");
  return s;
}

// What the person asked for, checked against the video as it is now.
async function planOf(videoId: unknown, b: Asked) {
  const { v, parts } = await sourceOf(videoId);
  const title = lineOf(b.title, TITLE_CHARS, "Tiêu đề");
  if (!title) throw new UserError("Shorts chưa có tiêu đề.", "Gõ tiêu đề rồi thử lại.");
  const subtitle = lineOf(b.subtitle, SUBTITLE_CHARS, "Dòng phụ");
  const picks = Array.isArray(b.picks) ? [...new Set(b.picks as unknown[])].filter((i): i is number => Number.isInteger(i)).sort((x, y) => x - y) : [];
  if (!picks.length) throw new UserError("Chưa chọn câu nào.", "Đánh dấu ít nhất một câu.");
  if (picks.some((i) => !parts[i])) throw new UserError("Các câu của video đã đổi.", "Mở lại trang làm Shorts rồi chọn lại.");
  const pieces: [number, number][] = [];
  for (const i of picks) {
    const last = pieces.at(-1);
    if (last && Math.abs(last[1] - parts[i].start) < 0.001) last[1] = parts[i].end;
    else pieces.push([parts[i].start, parts[i].end]);
  }
  if (pieces.some(([a, z]) => z - a <= 0.3)) throw new UserError("Có một câu quá ngắn để đứng riêng.", "Đánh dấu thêm câu ngay cạnh nó.");
  if (pieces.reduce((s, [a, z]) => s + z - a, 0) > MAX_SEC) throw new UserError("Các câu đã chọn dài hơn 3 phút.", "Bỏ bớt vài câu.");
  const setTitle = setInfoOf(await setInfos(), v.set)?.title ?? v.set;
  return { videoId: v.id, videoTitle: v.title, setTitle, title, subtitle, picks, words: picks.map((i) => parts[i].label), pieces, final: v.local.final!.file };
}

const slugOf = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40)
    .replace(/-$/, "");

const runOf = (s: Short, final: string): Job["run"] => ({
  script: SCRIPT,
  args: [],
  input: JSON.stringify({ video: `out/${final}`, title: s.title, subtitle: s.subtitle, pieces: s.pieces, out: `out/${s.file}` }),
});
const start = (s: Short, final: string) => addJob({ lane: "machine", title: `Làm Shorts: ${s.title}, bộ ${s.setTitle}`, videoIds: [], kind: "short", about: s.id, run: runOf(s, final) });

route("GET", "/api/shorts", async () => ({ json: await Promise.all(list.map(view)) }));

route("POST", "/api/shorts", async (req) => {
  const b = await req.json<Asked & { videoId?: unknown }>();
  const { final, ...plan } = await planOf(b.videoId, b);
  let id: string;
  do id = crypto.randomUUID().slice(0, 8);
  while (list.some((x) => x.id === id));
  const slug = slugOf(plan.title);
  const s: Short = { id, ...plan, file: `short-${slug ? `${slug}-` : ""}${id}.mp4`, createdAt: Date.now() };
  start(s, final);
  list.push(s);
  changed();
  return { json: await view(s) };
});

// Made again: with what the page sends (other parts, other words above), or as it is.
route("POST", "/api/shorts/:id/make", async (req) => {
  const s = get(req.params.id);
  notBusy(s);
  const b = await req.json<Asked>();
  const { final, ...plan } = await planOf(s.videoId, { title: b.title ?? s.title, subtitle: b.subtitle ?? s.subtitle, picks: b.picks ?? s.picks });
  notBusy(s);
  start({ ...s, ...plan }, final);
  Object.assign(s, plan);
  changed();
  return { json: await view(s) };
});

route("DELETE", "/api/shorts/:id", (req) => writing(() => {
  const s = get(req.params.id);
  notBusy(s);
  try {
    retryHeld(() => fs.rmSync(path.join(outDir, s.file), { force: true }));
  } catch (err) {
    if (!isHeld(err)) throw err;
    throw new UserError("File của Shorts này đang được mở ở một chương trình khác (ví dụ một trình phát video).", "Đóng chương trình đó rồi xoá lại.", String(err));
  }
  list = list.filter((x) => x !== s);
  changed();
  return { json: { ok: true } };
}));

// --- its job ---

const shortened = new Map<string, { seconds: number; videoAt: number }>();
onJobEvent((job, e) => {
  if (job.kind === "short" && e.t === "shortened") shortened.set(job.id, e as unknown as { seconds: number; videoAt: number });
});
onJobEnd((job) => {
  if (job.kind !== "short") return;
  const m = shortened.get(job.id);
  shortened.delete(job.id);
  const s = list.find((x) => x.id === job.about);
  if (s && m && job.state === "done") s.made = { at: Date.now(), seconds: m.seconds, videoAt: m.videoAt };
  changed();
});

// "Chạy lại" makes the Short as it is planned now, not as the old job had it.
onJobRetry((old) => {
  if (old.kind !== "short") return;
  const s = list.find((x) => x.id === old.about);
  if (!s) throw new UserError("Shorts này đã bị xoá.", "Làm một Shorts mới từ trang video.");
  notBusy(s);
  // the 1080p file keeps its name when it is made again
  const { video } = JSON.parse(old.run.input ?? "{}") as { video?: string };
  if (!video) throw new UserError("Việc này không chạy lại được.", "Mở trang của Shorts rồi bấm Làm lại.");
  return { run: runOf(s, path.basename(video)) };
});
