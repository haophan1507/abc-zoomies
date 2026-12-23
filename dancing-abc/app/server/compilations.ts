// "Ghép video dài": finished videos of this machine joined into one long video (app/data/compilations.json, never in
// git). A compilation keeps its parts in order (a video, and the file of it that was joined: the 1080p version when
// there is one, else the draft), whether cards go between them, and its own file in out/ (ghep-<name>-<id>.mp4, named
// once). Joining is a job of the machine lane (scripts/join.mjs, kind "join", about = the compilation's id). A part
// whose video was made again, got its 1080p version, or lost its file since the last join that ended well, or a list
// changed since and not joined yet, makes the compilation "cần ghép lại".
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { root, setInfoOf, setInfos } from "../../scripts/lib/args.mjs";
import { spaceProblem } from "../../scripts/lib/disk.mjs";
import { isHeld, retryHeld } from "../../scripts/lib/files.mjs";
import { publish } from "./bus.ts";
import { publicSet } from "./catalog.ts";
import { route, UserError } from "./http.ts";
import { addJob, listJobs, onJobEnd, onJobEvent, onJobRetry, type Job } from "./jobs.ts";
import { readJson, writeJson } from "./store.ts";
import { writing } from "./updating.ts";
import { videoView, type VideoView } from "./videos.ts";

type Quality = "draft" | "final";
export type Part = {
  videoId: string;
  // as the video was called when it was added (kept for a video since deleted)
  title: string;
  setTitle: string;
  // the file joined (or to join) and its time then; seconds = its length
  quality: Quality;
  file: string;
  at: number;
  seconds: number;
};
export type Compilation = {
  id: string;
  name: string;
  cards: boolean;
  parts: Part[];
  // its file in out/
  file: string;
  // the last join that ended well: when, how long the video is, how it was joined (scripts/join.mjs's words), and what
  // from: the cards, and each part's video and file (with its time) as they were joined
  made?: { at: number; seconds: number; how: string; cards: boolean; parts: { videoId: string; file: string; at: number }[] };
  createdAt: number;
};
// ok = joined as it is now, changed = the video has another file now (made again, or its 1080p version came),
// gone = no video or no file, new = not in the last join (the list was changed since)
export type PartView = Part & { state: "ok" | "changed" | "gone" | "new" };
export type CompilationView = Omit<Compilation, "parts"> & {
  parts: PartView[];
  // its file as it is now in out/ (none until a join ended well, or after it was removed by hand)
  local?: { file: string; at: number };
  rejoin: boolean;
};

const FILE = "compilations.json";
const outDir = path.join(root, "out");
const JOIN = "scripts/join.mjs";
const MAX_PARTS = 50;
const NAME_CHARS = 80;
// room besides the copied videos, as join.mjs keeps it
const SPARE = 100 * 1024 ** 2;
const reload = "Tải lại trang rồi thử lại.";

const saved = readJson<Compilation[]>(FILE, []);
let list: Compilation[] = Array.isArray(saved) ? saved : [];
const save = () => writeJson(FILE, list);
const changed = () => {
  save();
  publish("compilations", null);
};

const active = (j: Job) => j.state === "waiting" || j.state === "running";
// its join, or its upload to YouTube (youtubePublish.ts: about = its key)
const jobOf = (c: Compilation) => listJobs().find((j) => active(j) && ((j.kind === "join" && j.about === c.id) || (j.kind === "upload" && j.about === keyOf(c))));
// what YouTube knows it as: the beginning of its id, as the tag on the channel says it (youtubePublish.ts)
export const keyOf = (c: { id: string }) => `ghep/${c.id.slice(0, 8)}`;

function get(id: string): Compilation {
  const c = list.find((x) => x.id === id);
  if (!c) throw new UserError("Không tìm thấy video ghép này.", reload);
  return c;
}

function notBusy(c: Compilation): void {
  const job = jobOf(c);
  if (job?.kind === "upload") throw new UserError("Video ghép này đang được đăng lên YouTube.", "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi.");
  if (job) throw new UserError("Video ghép này đang được ghép.", "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi.");
}

// A name to show: trimmed, one line, not empty, not too long.
function nameOf(v: unknown): string {
  // eslint-disable-next-line no-control-regex
  const name = typeof v === "string" ? v.replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim() : "";
  if (!name) throw new UserError("Chưa đặt tên cho video ghép.", "Gõ một cái tên rồi thử lại.");
  if (name.length > NAME_CHARS) throw new UserError(`Tên dài quá ${NAME_CHARS} chữ.`, "Đặt tên ngắn hơn.");
  return name;
}

// out/ghep-<the name in plain latin letters>-<a piece of the id>.mp4: any system takes it, two compilations never share one
function fileName(name: string, id: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40)
    .replace(/-$/, "");
  return `ghep-${slug ? `${slug}-` : ""}${id.slice(0, 8)}.mp4`;
}

// --- lengths of the files in out/ (ffprobe), kept while the file stays the same ---

const lengths = new Map<string, { at: number; seconds: number | null }>();

function lengthOf(file: string): Promise<number | null> {
  const p = path.join(outDir, file);
  const at = fs.statSync(p, { throwIfNoEntry: false })?.mtimeMs;
  if (at === undefined) return Promise.resolve(null);
  const had = lengths.get(file);
  if (had && had.at === at) return Promise.resolve(had.seconds);
  return new Promise((resolve) => {
    execFile("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration:format=duration", "-of", "json", p], { windowsHide: true }, (err, out) => {
      let seconds: number | null = null;
      try {
        const j = JSON.parse(String(out)) as { streams?: { duration?: string }[]; format?: { duration?: string } };
        seconds = Number(j.streams?.[0]?.duration) || Number(j.format?.duration) || null;
      } catch {
        // not read: no length
      }
      if (!err) lengths.set(file, { at, seconds });
      resolve(seconds);
    });
  });
}

// --- parts ---

// The file of a video to join: its 1080p version when there is one, else its draft.
const fileOfVideo = (v: VideoView): { quality: Quality; file: string; at: number } | null => {
  const q: Quality | null = v.local.final ? "final" : v.local.draft ? "draft" : null;
  return q ? { quality: q, ...v.local[q]! } : null;
};

// The videos asked for, as parts to join now; a video with no file, or gone, is refused in plain words.
async function partsOf(ids: unknown): Promise<Part[]> {
  if (!Array.isArray(ids) || ids.some((x) => typeof x !== "string")) throw new UserError("Danh sách video gửi lên không đọc được.", reload);
  if (ids.length < 2) throw new UserError("Cần chọn ít nhất 2 video để ghép.", "Thêm video vào danh sách rồi thử lại.");
  if (ids.length > MAX_PARTS) throw new UserError(`Ghép được tối đa ${MAX_PARTS} video một lần.`, "Bớt video trong danh sách rồi thử lại.");
  const sets = await setInfos();
  const parts: Part[] = [];
  for (const id of ids as string[]) {
    const v = await videoView(id);
    if (!v) throw new UserError("Một video trong danh sách không còn trên máy.", "Tải lại trang rồi chọn lại.");
    const setTitle = setInfoOf(sets, v.set)?.title ?? v.set;
    const f = fileOfVideo(v);
    if (!f) throw new UserError(`"${v.title}, bộ ${setTitle}" chưa có bản nháp hay bản đẹp nào.`, "Làm bản nháp cho video đó trước, hoặc bỏ nó khỏi danh sách.");
    parts.push({ videoId: v.id, title: v.title, setTitle, ...f, seconds: (await lengthOf(f.file)) ?? 0 });
  }
  return parts;
}

// Part `i` as it stands now against the last join, `seen` keeping the videos already looked at for this answer.
async function partView(c: Compilation, i: number, seen: Map<string, VideoView | null>): Promise<PartView> {
  const p = c.parts[i];
  if (!seen.has(p.videoId)) seen.set(p.videoId, await videoView(p.videoId));
  const v = seen.get(p.videoId);
  const f = v ? fileOfVideo(v) : null;
  if (!v || !f) return { ...p, state: "gone" };
  const made = c.made?.parts[i];
  // the name it has now (the script may have been renamed)
  if (!made || made.videoId !== p.videoId) return { ...p, title: v.title, state: "new" };
  const same = f.file === made.file && Math.abs(f.at - made.at) < 1;
  return { ...p, title: v.title, state: same ? "ok" : "changed" };
}

async function view(c: Compilation, seen: Map<string, VideoView | null>): Promise<CompilationView> {
  const parts: PartView[] = [];
  for (const i of c.parts.keys()) parts.push(await partView(c, i, seen));
  const st = fs.statSync(path.join(outDir, c.file), { throwIfNoEntry: false });
  const local = st?.isFile() ? { file: c.file, at: st.mtimeMs } : undefined;
  const listChanged = !c.made || c.made.cards !== c.cards || c.made.parts.length !== c.parts.length;
  return { ...c, parts, ...(local ? { local } : {}), rejoin: !local || listChanged || parts.some((p) => p.state !== "ok") };
}

// For YouTube (youtubePublish.ts, youtubeChannel.ts): every compilation's key and file, and one of them by its key.
export function compilationKeys(): { key: string; file: string; name: string }[] {
  return list.map((c) => ({ key: keyOf(c), file: c.file, name: c.name }));
}
export async function compilationByKey(key: string): Promise<CompilationView | null> {
  const c = list.find((x) => keyOf(x) === key);
  return c ? view(c, new Map()) : null;
}

// --- joining ---

// Starts a job joining `c` as it is planned now. The disk must hold at least the videos once more (join.mjs checks
// again, knowing whether it copies or re-encodes).
function startJoin(c: Compilation): Job {
  notBusy(c);
  const sizes = c.parts.reduce((s, p) => s + (fs.statSync(path.join(outDir, p.file), { throwIfNoEntry: false })?.size ?? 0), 0);
  const full = spaceProblem(outDir, sizes + SPARE);
  if (full) throw new UserError(full, "Dọn bớt rồi bấm ghép lại.");
  const job = addJob({ lane: "machine", title: `Ghép video dài: ${c.name}`, videoIds: [], kind: "join", about: c.id, run: runOf(c) });
  publish("compilations", null);
  return job;
}

// A part as viewers read it, on the card before it: two videos of one song differ by their letter set.
export const partName = (p: Part): string => `${p.title} · ${publicSet(p.videoId.slice(p.videoId.lastIndexOf("/") + 1), p.setTitle)}`;

function runOf(c: Compilation): Job["run"] {
  const plan = { name: c.name, out: `out/${c.file}`, parts: c.parts.map((p) => ({ file: `out/${p.file}`, title: partName(p) })), cards: c.cards };
  return { script: JOIN, args: [], input: JSON.stringify(plan) };
}

// What the running join said it made (its `joined` event), until it ends.
type Joined = { seconds: number; how: string; parts: { file: string; at: number; seconds: number }[] };
const joined = new Map<string, Joined>();

onJobEvent((job, e) => {
  if (job.kind !== "join" || e.t !== "joined") return;
  joined.set(job.id, e as unknown as Joined);
});

// A join that ended well: the compilation now has that file, made from its list as it was (no list changes while a
// join waits or runs), the parts' files as the join found them.
onJobEnd((job) => {
  if (job.kind !== "join") return;
  const j = joined.get(job.id);
  joined.delete(job.id);
  const c = list.find((x) => x.id === job.about);
  if (c && job.state === "done" && j && j.parts.length === c.parts.length) {
    const parts = c.parts.map((p, i) => {
      const made = j.parts[i];
      if (`out/${p.file}` === made.file) Object.assign(p, { at: made.at, seconds: made.seconds });
      return { videoId: p.videoId, file: p.file, at: made.at };
    });
    c.made = { at: Date.now(), seconds: j.seconds, how: j.how, cards: c.cards, parts };
    save();
  }
  publish("compilations", null);
});

// "Chạy lại" in the queue joins the compilation as it was last planned (its parts and cards now, not the old job's).
onJobRetry((old) => {
  if (old.kind !== "join") return;
  const c = list.find((x) => x.id === old.about);
  if (!c) throw new UserError("Video ghép này đã bị xoá.", "Tạo lại nó bằng nút 'Ghép video dài' trên bảng video.");
  return { run: runOf(c) };
});

// --- API ---

route("GET", "/api/compilations", async () => {
  const seen = new Map<string, VideoView | null>();
  const out: CompilationView[] = [];
  for (const c of list) out.push(await view(c, seen));
  return { json: out };
});

// The length of each video file asked for (plain names in out/), for the total shown before joining; null = unknown.
route("POST", "/api/compilations/lengths", async (req) => {
  const { files } = await req.json<{ files?: unknown }>();
  if (!Array.isArray(files)) throw new UserError("Danh sách file gửi lên không đọc được.", reload);
  const named = files.filter((f): f is string => typeof f === "string" && /^[^\\/\0]+\.mp4$/i.test(f) && !/\.part\.mp4$/i.test(f)).slice(0, 200);
  const json: Record<string, number | null> = {};
  for (const f of named) json[f] = await lengthOf(f);
  return { json };
});

type Plan = { name?: unknown; cards?: unknown; videoIds?: unknown };

// A new compilation, joined at once.
route("POST", "/api/compilations", async (req) => {
  const b = await req.json<Plan>();
  const name = nameOf(b.name);
  const parts = await partsOf(b.videoIds);
  const id = crypto.randomUUID();
  const c: Compilation = { id, name, cards: b.cards === true, parts, file: fileName(name, id), createdAt: Date.now() };
  list.push(c);
  try {
    startJoin(c);
  } catch (err) {
    list = list.filter((x) => x !== c);
    throw err;
  }
  changed();
  return { json: await view(c, new Map()) };
});

// Join again: as it is (every part's current file), or with a new list, cards and name ("Sửa danh sách").
route("POST", "/api/compilations/:id/join", async (req) => {
  const c = get(req.params.id);
  notBusy(c);
  const b = await req.json<Plan>();
  const parts = await partsOf(b.videoIds ?? c.parts.map((p) => p.videoId));
  const name = b.name === undefined ? c.name : nameOf(b.name);
  const before = { parts: c.parts, cards: c.cards, name: c.name };
  Object.assign(c, { parts, name, ...(typeof b.cards === "boolean" ? { cards: b.cards } : {}) });
  try {
    startJoin(c);
  } catch (err) {
    Object.assign(c, before);
    throw err;
  }
  changed();
  return { json: await view(c, new Map()) };
});

// Only the name the pages show changes: the file keeps its name.
route("PUT", "/api/compilations/:id/name", async (req) => {
  const c = get(req.params.id);
  const { name } = await req.json<{ name?: unknown }>();
  c.name = nameOf(name);
  changed();
  return { json: await view(c, new Map()) };
});

route("DELETE", "/api/compilations/:id", (req) => writing(() => {
  const c = get(req.params.id);
  notBusy(c);
  try {
    retryHeld(() => fs.rmSync(path.join(outDir, c.file), { force: true }));
  } catch (err) {
    if (!isHeld(err)) throw err;
    throw new UserError("File của video ghép này đang được mở ở một chương trình khác (ví dụ một trình phát video).", "Đóng chương trình đó rồi xoá lại.", String(err));
  }
  list = list.filter((x) => x !== c);
  changed();
  return { json: { ok: true } };
}));
