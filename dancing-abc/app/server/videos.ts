// The videos of this machine (app/data/videos.json): one script with one letter set, the jobs
// that render them, and the prepare step that makes a new script from a source file first.
// A video file in out/ that no entry knows (rendered from the command line) gets an entry of its own.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { FORMAT_CLIS } from "../../src/formats/cli.ts";
import type { SetInfo } from "../../src/formats/cliTypes.ts";
import { isHeld, retryHeld } from "../../scripts/lib/files.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { flagsOf, MIX_ID, root, setIds, setInfoOf, setInfos, withMix } from "../../scripts/lib/args.mjs";
import { thumbnailOf } from "../../scripts/lib/thumbnail.mjs";
import { derive } from "../../scripts/lib/derive.mjs";
import { publish } from "./bus.ts";
import {
  checkMix,
  checkOptions,
  formatOf,
  optionsOf,
  originalFile,
  readFlags,
  readScript,
  scriptFile,
  scriptName,
  setsOf,
  titleOf,
  valuesFor,
  type Cli,
  type FlagValues,
} from "./catalog.ts";
import { route, UserError } from "./http.ts";
import { addJob, linkVideos, listJobs, onJobEnd, type Job } from "./jobs.ts";
import { readJson, writeJson } from "./store.ts";
import { writing } from "./updating.ts";
import { wordPictures } from "./words.ts";

export type Video = {
  // `${format}/${script}/${set}`
  id: string;
  format: string;
  script: string;
  set: string;
  // the format's own options (FormatCli.flags), as given
  flags: FlagValues;
  createdAt: number;
};
export type VideoView = Video & {
  // the script's name to show: "zoomies-sing-it" -> "Zoomies Sing It"
  title: string;
  // the format's name (FormatCli.title); its id when the format is gone
  formatTitle: string;
  local: { draft?: { file: string; at: number }; final?: { file: string; at: number } };
  // its YouTube thumbnail (scripts/lib/thumbnail.mjs); null = not made yet, absent = its format draws none
  thumbnail?: { file: string; at: number } | null;
  // review = nothing rendered yet, and the script cannot make a full-quality video or still has guesses
  stage: "review" | "ready" | "draft" | "final";
  // a format with a review step: places the machine still guessed, and how many mistakes the script has
  review?: { pending: number; problems: number };
  // a video file made from an older script (the script was edited since its render started)
  stale: { draft?: true; final?: true };
  // a video file made with other options than the video has now (read from the last job that made it): their names
  staleOptions: { draft?: string[]; final?: string[] };
  // a video file made before a picture it shows changed, came or went (FormatCli.assets)
  staleAssets: { draft?: true; final?: true };
  // the format's options of the video (FormatCli.defaultOptions), exactly what a render gives the composition
  options: Record<string, unknown>;
  // how long the video lasts with its options (a song sung faster or twice lasts otherwise), when the format says
  seconds?: number;
  // from the format's gate for a full-quality render, in the page's words: its messages when it does not pass;
  // its remarks that never block (and its messages when it passes) as warnings
  problems: string[];
  warnings: string[];
  // the job waiting or running for this video
  job?: string;
};

const FILE = "videos.json";
const outDir = path.join(root, "out");
const inbox = path.join(dataDir, "inbox");
const reload = "Tải lại trang rồi thử lại.";

const saved = readJson<Video[]>(FILE, []);
let videos: Video[] = Array.isArray(saved) ? saved : [];
const save = () => writeJson(FILE, videos);

const idOf = (format: string, script: string, set: string) => `${format}/${script}/${set}`;
const fileOf = (v: Video, draft: boolean) => `${v.format}-${v.script}-${v.set}${draft ? "-draft" : ""}.mp4`;
const active = (j: Job) => j.state === "waiting" || j.state === "running";
const jobOf = (v: Video) => listJobs().find((j) => active(j) && j.videoIds.includes(v.id));

const MAKE = "scripts/make.mjs";

// The format and the script a prepare job (scripts/make.mjs <format> <source> <options>) makes,
// read back from its arguments the way make.mjs reads them; null for any other job.
// onlyScript = it was asked for `--set none`: no video comes of it.
function preparing(job: Job): { cli: Cli; scriptId: string; onlyScript: boolean } | null {
  if (job.run.script !== MAKE) return null;
  const cli = FORMAT_CLIS.find((c) => c.id === job.run.args[0]);
  if (!cli?.prepare) return null;
  try {
    const valued = ["--set", "--concurrency", ...[...cli.prepare.flags, ...cli.flags].filter((f) => f.valued).map((f) => f.name)];
    const a = flagsOf(job.run.args.slice(1), valued);
    const scriptId = cli.prepare.scriptId(a.rest, a);
    return scriptId ? { cli, scriptId, onlyScript: a.opt("--set") === "none" } : null;
  } catch {
    return null;
  }
}

// A waiting or running prepare job is making (or remaking) this script.
export function preparingScript(cli: Cli, scriptId: string): boolean {
  return listJobs().some((j) => {
    const p = active(j) ? preparing(j) : null;
    return p?.cli.id === cli.id && p.scriptId === scriptId;
  });
}

function local(v: Video): VideoView["local"] {
  const out: VideoView["local"] = {};
  for (const draft of [true, false]) {
    const file = fileOf(v, draft);
    const st = fs.statSync(path.join(outDir, file), { throwIfNoEntry: false });
    if (st?.isFile()) out[draft ? "draft" : "final"] = { file, at: st.mtimeMs };
  }
  return out;
}

// The video's YouTube thumbnail in out/: a 1080p render makes it, or the job of "Làm ảnh bìa" (kind "thumbnail").
const THUMBNAIL = "thumbnail";
function thumbnailFile(v: Video): { file: string; at: number } | null {
  const file = path.basename(thumbnailOf(v.format, v.script, v.set));
  const st = fs.statSync(path.join(outDir, file), { throwIfNoEntry: false });
  return st?.isFile() ? { file, at: st.mtimeMs } : null;
}
/** when the design of a format's thumbnail last changed on this machine: the newest of the files that draw it (an update writes them anew) */
const designAt = (files: string[] = []) => Math.max(0, ...files.map((f) => fs.statSync(path.join(root, f), { throwIfNoEntry: false })?.mtimeMs ?? 0));
/** the thumbnail to offer as the cover: null also for one drawn to an earlier design, so that an old picture never goes up with a new video */
function thumbnail(v: Video, files?: string[]): { file: string; at: number } | null {
  const made = thumbnailFile(v);
  return made && made.at >= designAt(files) ? made : null;
}
const drawing = (v: Video) => listJobs().find((j) => active(j) && j.kind === THUMBNAIL && j.about === v.id);

// out/<format>-<script>-<set>[-draft].mp4 -> its parts; null for any other name (a .part.mp4 included).
function parseOut(name: string): { format: string; script: string; set: string } | null {
  if (!name.endsWith(".mp4") || name.endsWith(".part.mp4")) return null;
  const base = name.slice(0, -4).replace(/-draft$/, "");
  for (const cli of FORMAT_CLIS) {
    if (!base.startsWith(`${cli.id}-`)) continue;
    for (const set of [...setIds(), MIX_ID]) {
      if (!base.endsWith(`-${set}`)) continue;
      const script = base.slice(cli.id.length + 1, -(set.length + 1));
      if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(script)) return { format: cli.id, script, set };
    }
  }
  return null;
}

function add(format: string, script: string, set: string, flags: FlagValues, createdAt = Date.now()): Video {
  const id = idOf(format, script, set);
  const had = videos.find((v) => v.id === id);
  if (had) return had;
  const v: Video = { id, format, script, set, flags, createdAt };
  videos.push(v);
  return v;
}

// Videos rendered from the command line: every file of out/ that no entry knows yet.
function sync(): void {
  const before = videos.length;
  for (const name of fs.existsSync(outDir) ? fs.readdirSync(outDir) : []) {
    const p = parseOut(name);
    if (!p || videos.some((v) => v.id === idOf(p.format, p.script, p.set))) continue;
    add(p.format, p.script, p.set, {}, fs.statSync(path.join(outDir, name)).mtimeMs);
  }
  if (videos.length !== before) save();
}

// The last job that ended having made a video file; null = no such job is kept.
function madeBy(file: string): Job | null {
  let last: Job | null = null;
  for (const j of listJobs()) {
    if (j.state === "done" && j.files.some((f) => path.basename(f) === file) && (j.endedAt ?? 0) >= (last?.endedAt ?? 0)) last = j;
  }
  return last;
}

// the names of the options that differ between two sets of values, as the page shows them (FlagDef.label)
const differing = (cli: Cli, a: FlagValues, b: FlagValues): string[] => {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);
  return [...new Set(keys.map((k) => cli.flags.find((f) => f.name === k)?.label ?? k))];
};

// how long a video of the script lasts with these options: the derived script's length, else the script's own
function secondsOf(cli: Cli, scriptId: string, script: unknown, values: FlagValues): number | undefined {
  const flags = optionsOf(values, cli.flags).flags;
  const plan = cli.derive?.({ script, scriptId, flags }) ?? null;
  if (plan && !("problem" in plan)) return plan.seconds;
  return plan ? undefined : (cli.seconds?.(script) ?? cli.listen?.(script)?.seconds);
}

function view(v: Video, infos: SetInfo[], pictures: ReturnType<typeof wordPictures>): VideoView {
  const cli = FORMAT_CLIS.find((c) => c.id === v.format);
  const job = jobOf(v)?.id;
  const problems: string[] = [];
  const warnings: string[] = [];
  let ok = false;
  let review: VideoView["review"];
  let scriptAt = 0;
  let assetsAt = 0;
  const set = setInfoOf(infos, v.set);
  const read = cli ? readScript(cli, v.script) : null;
  if (!cli || !read) problems.push(`Dạng video "${v.format}" không còn trong dự án.`);
  else if ("problem" in read) {
    // a script being made by a waiting or running job is not there yet: nothing to review
    if (read.missing && job) ok = true;
    else problems.push(read.problem);
  } else if (!set) problems.push(`Bộ chữ "${v.set}" không còn trong dự án.`);
  else {
    const g = cli.gate({ script: read.script, scriptId: v.script, set, draft: false, flags: optionsOf(v.flags, cli.flags).flags, plain: true });
    ok = g.ok;
    (ok ? warnings : problems).push(...g.messages);
    warnings.push(...(g.warnings ?? []));
  }
  if (cli && read && "script" in read) {
    if (cli.review) review = { pending: cli.review.pending(read.script), problems: cli.review.problems(read.script).length };
    scriptAt = fs.statSync(scriptFile(cli, v.script), { throwIfNoEntry: false })?.mtimeMs ?? 0;
    // a word picture counts from its file's time, or from when the app took it away or brought the project's back
    for (const f of cli.assets?.(read.script, pictures.index) ?? []) {
      assetsAt = Math.max(assetsAt, fs.statSync(path.join(root, f), { throwIfNoEntry: false })?.mtimeMs ?? 0, pictures.changedAt(f));
    }
  }
  const files = local(v);
  const stale: VideoView["stale"] = {};
  const staleOptions: VideoView["staleOptions"] = {};
  const staleAssets: VideoView["staleAssets"] = {};
  for (const q of ["draft", "final"] as const) {
    const f = files[q];
    if (!f) continue;
    // a script saved while the job rendered is newer than what the job read at its start
    const maker = madeBy(f.file);
    if ((maker?.startedAt ?? f.at) < scriptAt) stale[q] = true;
    if ((maker?.startedAt ?? f.at) < assetsAt) staleAssets[q] = true;
    const changed = cli && maker ? differing(cli, valuesFor(cli, v.set, valuesFromArgs(cli, maker.run.args)), v.flags) : [];
    if (changed.length) staleOptions[q] = changed;
  }
  return {
    ...v,
    title: cli ? scriptName(cli, v.script) : titleOf(v.script),
    formatTitle: cli?.title ?? v.format,
    local: files,
    ...(cli?.thumbnail ? { thumbnail: thumbnail(v, cli.thumbnailFiles) } : {}),
    stage: files.final ? "final" : files.draft ? "draft" : ok && !review?.pending ? "ready" : "review",
    ...(review ? { review } : {}),
    stale,
    staleOptions,
    staleAssets,
    options: cli ? cli.defaultOptions(v.script, v.set, withMix(optionsOf(v.flags, cli.flags).flags, v.set, infos)) : {},
    ...(cli && read && "script" in read ? { seconds: secondsOf(cli, v.script, read.script, v.flags) } : {}),
    problems,
    warnings,
    job,
  };
}

async function views(list: Video[]): Promise<VideoView[]> {
  const infos = await setInfos();
  const pictures = wordPictures();
  return list.map((v) => view(v, infos, pictures));
}

// One video as the pages see it; null when there is no such video (chats.ts tells Claude about it).
export async function videoView(id: string): Promise<VideoView | null> {
  sync();
  const v = videos.find((x) => x.id === id);
  return v ? (await views([v]))[0] : null;
}

// Every video's id and its 1080p file in out/ (whether there or not), for YouTube (youtubeChannel.ts).
export function videoKeys(): { key: string; file: string }[] {
  sync();
  return videos.map((v) => ({ key: v.id, file: fileOf(v, false) }));
}

function get(id: string): Video {
  const v = videos.find((x) => x.id === id);
  if (!v) throw new UserError("Không tìm thấy video này.", reload);
  return v;
}

function notBusy(v: Video): void {
  if (jobOf(v)) throw new UserError("Video này đang có việc chờ hoặc đang chạy.", "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi.");
}

// The options a format reads back from the arguments of a job it ran.
function valuesFromArgs(cli: Cli, args: string[]): FlagValues {
  const a = flagsOf(args, cli.flags.filter((f) => f.valued).map((f) => f.name));
  const values: FlagValues = {};
  for (const f of cli.flags) {
    const v = f.valued ? a.opt(f.name) : a.flag(f.name);
    if (v) values[f.name] = v;
  }
  return values;
}

sync();

// A prepare step with `--set auto` that made its script but no video (the render failed or was
// cancelled): the video of the set the format picks, as `render.mjs --set auto` would.
async function addPicked(job: Job, cli: Cli, scriptId: string): Promise<void> {
  const read = readScript(cli, scriptId);
  if ("problem" in read) return;
  const set = cli.pickSet(read.script, await setInfos(), scriptId);
  const had = videos.length;
  const v = add(cli.id, scriptId, set, valuesFor(cli, set, valuesFromArgs(cli, job.run.args)));
  if (videos.length !== had) save();
  linkVideos(job, [v.id]);
  publish("videos", null);
}

// The videos a job made (a prepare step with `--set auto` learns its set only now), and the
// entries a failed prepare step leaves with no script and no file: they go.
onJobEnd((job) => {
  let changed = false;
  const made: string[] = [];
  for (const f of job.files) {
    const p = parseOut(path.basename(f));
    if (!p) continue;
    made.push(idOf(p.format, p.script, p.set));
    if (videos.some((v) => v.id === idOf(p.format, p.script, p.set))) continue;
    add(p.format, p.script, p.set, valuesFor(formatOf(p.format), p.set, valuesFromArgs(formatOf(p.format), job.run.args)));
    changed = true;
  }
  const auto = !job.videoIds.length ? preparing(job) : null;
  const wantsVideo = auto && !auto.onlyScript;
  linkVideos(job, made);
  // the script was made again by the machine (written after the job started, however the job ended):
  // the copy kept of its last machine-made version is out of date
  const prepared = job.startedAt ? preparing(job) : null;
  const scriptAt = prepared ? (fs.statSync(scriptFile(prepared.cli, prepared.scriptId), { throwIfNoEntry: false })?.mtimeMs ?? 0) : 0;
  if (prepared && scriptAt > (job.startedAt ?? 0)) fs.rmSync(originalFile(prepared.cli, prepared.scriptId), { force: true });
  if (auto && wantsVideo && !made.length) void addPicked(job, auto.cli, auto.scriptId).catch((err) => console.error(err));
  if (job.state !== "done") {
    const left = videos.filter((v) => {
      if (!job.videoIds.includes(v.id) || jobOf(v)) return true;
      const cli = FORMAT_CLIS.find((c) => c.id === v.format);
      const files = local(v);
      return !cli || fs.existsSync(scriptFile(cli, v.script)) || Boolean(files.draft || files.final);
    });
    changed ||= left.length !== videos.length;
    videos = left;
  }
  if (changed) save();
  publish("videos", null);
});

type NewVideos = { format?: unknown; script?: unknown; sets?: unknown; flags?: unknown };

route("GET", "/api/videos", async () => {
  sync();
  return { json: await views(videos) };
});

// One video per set; one that exists already is returned as it is.
route("POST", "/api/videos", async (req) => {
  const b = await req.json<NewVideos>();
  const cli = formatOf(b.format);
  if (typeof b.script !== "string") throw new UserError(`Chưa chọn ${cli.words.short}.`, reload);
  const read = readScript(cli, b.script);
  if ("problem" in read) throw new UserError(read.problem, reload);
  const sets = setsOf(b.sets);
  const opts = readFlags(b.flags, cli.flags);
  checkOptions(cli, opts.flags);
  if (sets.includes(MIX_ID)) await checkMix(opts.values);
  const made = sets.map((set) => add(cli.id, b.script as string, set, valuesFor(cli, set, opts.values)));
  save();
  publish("videos", null);
  return { json: await views(made) };
});

// The videos of one script, as the list holds them.
export function videosOfScript(cli: Cli, scriptId: string): Video[] {
  sync();
  return videos.filter((v) => v.format === cli.id && v.script === scriptId);
}

// Why a video cannot be deleted now, in words: a job waiting or running for it, or a join or a Short reading its files
// (the job's plan names them).
export function guardVideo(v: Video): void {
  notBusy(v);
  if (drawing(v)) throw new UserError("Máy đang làm ảnh bìa cho video này.", "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi.");
  const mine = [true, false].map((draft) => `out/${fileOf(v, draft)}`);
  const joining = listJobs().find((j) => active(j) && (j.kind === "join" || j.kind === "short") && mine.some((f) => (j.run.input ?? "").includes(JSON.stringify(f))));
  if (joining) throw new UserError(`Video này đang được dùng trong "${joining.title}".`, "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi, rồi xoá lại.");
}

// The videos taken off the list (guardVideo first); with files, their draft and final files and their thumbnail in out/ go too
// (otherwise the files would bring a video back at the next look at out/). What the shared book
// says of them stays (ledger.ts). Saves and publishes.
export function removeVideos(list: Video[], withFiles: boolean): void {
  if (withFiles) {
    for (const v of list) {
      const files = local(v);
      for (const f of [files.draft, files.final, thumbnailFile(v)]) {
        if (!f) continue;
        try {
          retryHeld(() => fs.rmSync(path.join(outDir, f.file), { force: true }));
        } catch (err) {
          if (!isHeld(err)) throw err;
          throw new UserError("File của video này đang được mở ở một chương trình khác (ví dụ một trình phát video).", "Đóng chương trình đó rồi xoá lại.", String(err));
        }
      }
    }
  }
  videos = videos.filter((x) => !list.includes(x));
  save();
  publish("videos", null);
}

route("DELETE", "/api/videos/:id", (req) => writing(() => {
  const v = get(req.params.id);
  guardVideo(v);
  const withFiles = req.query.get("files") === "1";
  // its files would bring it back at the next look at out/
  const files = local(v);
  if (!withFiles && (files.draft || files.final)) {
    throw new UserError("Video này còn file trên máy.", "Chọn xoá cả file để bỏ video khỏi danh sách.");
  }
  removeVideos([v], withFiles);
  return { json: { ok: true } };
}));

route("POST", "/api/videos/:id/render", async (req) => {
  const v = get(req.params.id);
  const { quality } = await req.json<{ quality?: unknown }>();
  if (quality !== "draft" && quality !== "final") throw new UserError("Chưa chọn bản nháp hay bản đẹp.", reload);
  const draft = quality === "draft";
  notBusy(v);
  const cli = formatOf(v.format);
  const read = readScript(cli, v.script);
  if ("problem" in read) throw new UserError(read.problem, reload);
  const set = setInfoOf(await setInfos(), v.set);
  if (!set) throw new UserError(`Bộ chữ "${v.set}" không còn trong dự án.`, "Xoá video này rồi làm lại với bộ chữ khác.");
  const opts = optionsOf(v.flags, cli.flags);
  checkOptions(cli, opts.flags);
  const g = cli.gate({ script: read.script, scriptId: v.script, set, draft, flags: opts.flags, plain: true });
  if (!g.ok) throw new UserError(`Chưa làm được ${draft ? "bản nháp" : "bản đẹp"}: ${g.messages.join(" ")}`, "Sửa những chỗ trên rồi thử lại.");
  const job = addJob({
    lane: "machine",
    title: `${draft ? "Bản nháp" : "Bản đẹp"}: ${scriptName(cli, v.script)}, bộ ${set.title}`,
    videoIds: [v.id],
    run: { script: "scripts/render.mjs", args: [cli.id, v.script, "--set", v.set, ...opts.argv, ...(draft ? ["--draft"] : [])] },
  });
  publish("videos", null);
  return { json: job };
});

// The video's YouTube thumbnail, made alone: for a video rendered before there were thumbnails, or after a change.
// It does not keep the video busy, and has a lane of its own: it runs beside a render, this video's too.
route("POST", "/api/videos/:id/thumbnail", async (req) => {
  const v = get(req.params.id);
  const cli = formatOf(v.format);
  if (!cli.thumbnail) throw new UserError("Dạng video này chưa có mẫu ảnh bìa.", "Trên trang đăng, lấy một khung hình của video làm ảnh bìa.");
  if (drawing(v)) throw new UserError("Máy đang làm ảnh bìa cho video này rồi.", "Đợi việc đó xong, hoặc huỷ nó trong hàng đợi.");
  const read = readScript(cli, v.script);
  if ("problem" in read) throw new UserError(read.problem, reload);
  const set = setInfoOf(await setInfos(), v.set);
  if (!set) throw new UserError(`Bộ chữ "${v.set}" không còn trong dự án.`, "Xoá video này rồi làm lại với bộ chữ khác.");
  const opts = optionsOf(v.flags, cli.flags);
  checkOptions(cli, opts.flags);
  const job = addJob({
    lane: "picture",
    title: `Ảnh bìa: ${scriptName(cli, v.script)}, bộ ${set.title}`,
    videoIds: [],
    kind: THUMBNAIL,
    about: v.id,
    run: { script: "scripts/thumbnail.mjs", args: [cli.id, v.script, "--set", v.set, ...opts.argv] },
  });
  return { json: job };
});

// The system's file manager, open on the folder of the file with the file picked out. Explorer
// answers 1 even when it opened, so its answer tells nothing.
export function reveal(file: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (process.platform === "win32") {
      // the path quoted as Explorer wants it after /select, (a Windows path holds no ")
      execFile("explorer.exe", [`/select,"${file}"`], { windowsVerbatimArguments: true }, () => resolve());
      return;
    }
    const [cmd, args] = process.platform === "darwin" ? ["open", ["-R", file]] : ["xdg-open", [path.dirname(file)]];
    execFile(cmd, args, (err) => (err ? reject(err) : resolve()));
  });
}

// The folder of one of the video's own files; which one comes from the request, the path never does.
route("POST", "/api/videos/:id/reveal", async (req) => {
  const v = get(req.params.id);
  const { quality } = await req.json<{ quality?: unknown }>();
  if (quality !== "draft" && quality !== "final") throw new UserError("Chưa chọn bản nháp hay bản đẹp.", reload);
  const f = local(v)[quality];
  if (!f) throw new UserError("File này không còn trên máy.", reload);
  try {
    await reveal(path.join(outDir, f.file));
  } catch (err) {
    throw new UserError("Không mở được thư mục chứa file.", `File nằm trong thư mục ${outDir}.`, String(err));
  }
  return { json: { ok: true } };
});

// The script a video shows, as its options make it (FormatCli.derive: a song sung faster, or twice), for the page's
// live preview: made the first time (a few seconds), found ready after; the script on disk when the options change nothing.
route("GET", "/api/videos/:id/script", async (req) => {
  const v = get(req.params.id);
  const cli = formatOf(v.format);
  const read = readScript(cli, v.script);
  if ("problem" in read) throw new UserError(read.problem, reload);
  const made = await derive(cli, v.script, read.script, optionsOf(v.flags, cli.flags).flags);
  if (made && "problem" in made) throw new UserError(`Chưa xem thử được: ${made.problem}.`, "Đổi tuỳ chọn rồi thử lại.", made.detail);
  return { json: { script: made ? made.script : read.script } };
});

// The format's own options of a video (FormatCli.flags), for its next renders.
route("PUT", "/api/videos/:id/flags", async (req) => {
  const v = get(req.params.id);
  const { flags } = await req.json<{ flags?: unknown }>();
  if (flags === undefined) throw new UserError("Tuỳ chọn gửi lên không đọc được.", reload);
  notBusy(v);
  const cli = formatOf(v.format);
  const opts = readFlags(flags, cli.flags);
  checkOptions(cli, opts.flags);
  if (v.set === MIX_ID) await checkMix(opts.values);
  v.flags = valuesFor(cli, v.set, opts.values);
  save();
  publish("videos", null);
  return { json: (await views([v]))[0] };
});

type Prepare = { format?: unknown; source?: unknown; text?: unknown; id?: unknown; force?: unknown; sets?: unknown; flags?: unknown };

// A source file (uploaded to app/data/inbox/) becomes a script, then a draft of each set:
// `scripts/make.mjs`. With sets "auto" the format picks one set once the script exists; with "none" no video is made.
// Refused while the app updates (updating.ts), before any video is added for it.
route("POST", "/api/prepare", (req) => writing(async () => {
  const b = await req.json<Prepare>();
  const cli = formatOf(b.format);
  const prep = cli.prepare;
  const { script: noun, short } = cli.words;
  if (!prep) throw new UserError(`Dạng video này không có bước thêm ${short}.`, reload);

  const source = typeof b.source === "string" ? path.resolve(b.source) : "";
  const rel = path.relative(inbox, source);
  if (!source || rel.startsWith("..") || path.isAbsolute(rel) || !fs.statSync(source, { throwIfNoEntry: false })?.isFile()) {
    throw new UserError("Không thấy file đã tải lên.", "Tải file lên lại rồi thử lại.");
  }

  // the format's render options come from `flags`; the prepare step's only from the page's own fields
  const values = { ...readFlags(b.flags, cli.flags).values };
  const into = (name: string, valued: boolean, v: string | boolean, field: string) => {
    if (!prep.flags.some((f) => f.name === name && f.valued === valued)) throw new UserError(`Dạng video này không nhận "${field}".`, reload);
    values[name] = v;
  };
  if (typeof b.id === "string" && b.id.trim()) {
    if (b.id.trim().startsWith("--")) throw new UserError(`Tên ${short} "${b.id}" không dùng được.`, `Đặt tên khác cho ${short}.`);
    into("--id", true, b.id.trim(), `tên ${short}`);
  }
  if (b.force === true) into("--force", false, true, "nhập lại từ đầu");
  // pasted text: a file for the valued option the format names for it (prepare.text.flag)
  const text = typeof b.text === "string" && b.text.trim() ? b.text : null;
  const textFlag = prep.text && prep.flags.some((f) => f.valued && f.name === prep.text?.flag) ? prep.text.flag : null;
  if (text && !textFlag) throw new UserError("Dạng video này không nhận chữ dán vào.", reload);

  const checked = optionsOf(values, [...prep.flags, ...cli.flags]);
  const scriptId = prep.scriptId([source], checked.flags);
  if (!scriptId) throw new UserError("Tên file không có chữ cái Latin nào.", `Hãy đặt tên cho ${noun} ở ô 'Tên ${short}'.`);
  // a script that is there, or that a waiting or running prepare job is making
  const making = preparingScript(cli, scriptId);
  if ((fs.existsSync(scriptFile(cli, scriptId)) || making) && !checked.flags.flag("--force")) {
    return {
      status: 409,
      json: {
        error: { what: `Đã có ${short} "${scriptName(cli, scriptId)}".`, next: `Chọn 'nhập lại từ đầu' để thay ${short} cũ, hoặc đặt tên khác cho ${short}.` },
        exists: true,
      },
    };
  }
  // "none" = the script only, no video (scripts/make.mjs --set none)
  const sets = b.sets === "auto" || b.sets === "none" ? b.sets : setsOf(b.sets);
  checkOptions(cli, checked.flags);
  if (typeof sets !== "string" && sets.includes(MIX_ID)) await checkMix(values);

  if (text && textFlag) {
    const file = path.join(path.dirname(source), `${scriptId}.pasted.txt`);
    fs.writeFileSync(file, text);
    values[textFlag] = file;
  }
  const prepOpts = optionsOf(values, prep.flags);
  const missing = prep.files([source], prepOpts.flags).filter((f) => !fs.existsSync(f));
  if (missing.length) throw new UserError(`Thiếu file cần cho bước thêm ${short}.`, "Tải file lên lại rồi thử lại.");

  const render = optionsOf(Object.fromEntries(Object.entries(values).filter(([k]) => cli.flags.some((f) => f.name === k))), cli.flags);
  const made = typeof sets === "string" ? [] : sets.map((set) => add(cli.id, scriptId, set, valuesFor(cli, set, render.values)));
  if (made.length) save();
  const job = addJob({
    lane: "machine",
    title: `Thêm ${short}: ${scriptName(cli, scriptId)}`,
    videoIds: made.map((v) => v.id),
    // the page of scripts shows the job where the script will be
    kind: "prepare",
    about: `${cli.id}/${scriptId}`,
    run: { script: "scripts/make.mjs", args: [cli.id, source, ...prepOpts.argv, ...render.argv, "--set", typeof sets === "string" ? sets : sets.join(",")] },
  });
  publish("videos", null);
  return { json: { job, videos: await views(made) } };
}));
