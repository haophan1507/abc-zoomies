// The job queue: renders, imports and questions to Claude run one at a time per lane as child
// processes (`node <script> <args> --json`), their JSON lines (scripts/lib/events.mjs) turned into progress.
// The queue is kept in app/data/queue.json and survives a restart: a job that was running is
// marked interrupted, waiting jobs stay but the lanes pause until the user resumes them (thumbnails go on by themselves).
import { execFile, spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { retryHeld } from "../../scripts/lib/files.mjs";
import { publish } from "./bus.ts";
import { route, UserError } from "./http.ts";
import { readJson, writeJson } from "./store.ts";
import { refuseWhileUpdating } from "./updating.ts";

// picture = YouTube thumbnails: a still takes seconds, so it runs beside a render instead of after it
export type Lane = "machine" | "picture" | "net" | "claude";
export type JobState = "waiting" | "running" | "done" | "failed" | "cancelled" | "interrupted";
export type Job = {
  id: string;
  lane: Lane;
  // Vietnamese, e.g. "Bản nháp: Zoomies Theme, bộ neon"
  title: string;
  // the videos this job works for
  videoIds: string[];
  state: JobState;
  step?: string;
  // 0..1 of the whole job
  pct?: number;
  frame?: number;
  frames?: number;
  etaSec?: number;
  problems: string[];
  files: string[];
  // the last LOG_LINES lines
  log: string[];
  // what the job is, for the module that reads its answers (a Claude job: see claude.ts), and what it is about
  kind?: string;
  about?: string;
  // the text the job is writing now (a Claude job: Claude's answer as it comes)
  text?: string;
  // Claude's explanation of why this job failed (claude.ts)
  explain?: { text: string; at: number };
  // what came of a Claude job, for the page that asked (scripts.ts: a format's assist)
  result?: unknown;
  // when the page that asked took the result (offered once, then dropped)
  taken?: number;
  createdAt: number;
  startedAt?: number;
  endedAt?: number;
  // script relative to dancing-abc/ (or absolute); `input` is written to its stdin
  run: { script: string; args: string[]; input?: string };
};

const root = path.resolve(import.meta.dirname, "..", "..");
const outDir = path.join(root, "out");
const win = process.platform === "win32";
const LANES: Lane[] = ["machine", "picture", "net", "claude"];
const QUEUE = "queue.json";
const LOG_LINES = 500;
// the end of a job's text that is kept and shown
const TEXT_CHARS = 20_000;
const KEEP_ENDED = 100;
const KILL_AFTER_MS = 5000;
// progress messages per job: at most one every PUBLISH_MS (4 a second)
const PUBLISH_MS = 250;
const ETA_WINDOW_MS = 20_000;
// a part file untouched this long belongs to no running render
const STALE_PART_MS = 60_000;
const OLD_BUNDLE_MS = 24 * 60 * 60_000;

// A render's share of its part of the job: one bundle for every set, then each set's frames and encode.
const BUNDLE = 0.1;
const RENDER = 0.75;
const ENCODE = 0.15;

type Saved = { jobs: Job[]; pids: Record<string, number> };

const ended = (s: JobState) => s !== "waiting" && s !== "running";

// How far a running job is: the part of the job the current top-level step covers ([segStart,
// segStart + segSize]), the range of the current sub-step inside it, and recent frame counts.
type Track = {
  segStart: number;
  segSize: number;
  lo: number;
  hi: number;
  render?: { index: number; of: number };
  samples: [number, number][];
};

type Running = {
  child: ChildProcess;
  track: Track;
  // what the child said it may leave half-written (`temp` events), from dancing-abc/
  temp: string[];
  ok?: boolean;
  // an answer the server did not accept (onJobReply): the job ends as failed
  rejected?: boolean;
  cancel: boolean;
  // stopped by "Dừng tất cả": it goes back to waiting, in its old place, instead of ending
  requeue?: boolean;
  // what it made is out of this machine already (an upload whose video is on the channel): only its last touches are left
  past?: boolean;
  killTimer?: NodeJS.Timeout;
};

const saved = readJson<Saved>(QUEUE, { jobs: [], pids: {} });
let jobs: Job[] = Array.isArray(saved.jobs) ? saved.jobs : [];
// The child process of each running job, kept so a server killed hard can clean up on its next start.
const pids: Record<string, number> = {};
const running = new Map<string, Running>();
const paused = new Set<Lane>();
// the paused lanes the user stopped ("Dừng tất cả"): a new job does not make them go on
const stopped = new Set<Lane>();
const endListeners: ((job: Job) => void)[] = [];
const replyListeners: ((job: Job, id: string, text: string) => string | void)[] = [];
const retryListeners: ((old: Job) => Retried | void)[] = [];
const eventListeners: ((job: Job, e: Record<string, unknown>) => void)[] = [];

function save(): void {
  const live = jobs.filter((j) => !ended(j.state));
  const done = jobs.filter((j) => ended(j.state)).sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0));
  const keep = new Set([...live, ...done.slice(-KEEP_ENDED)]);
  jobs = jobs.filter((j) => keep.has(j));
  writeJson(QUEUE, { jobs, pids } satisfies Saved);
}

const lastPublish = new Map<string, number>();
const pending = new Map<string, NodeJS.Timeout>();

function publishNow(job: Job): void {
  clearTimeout(pending.get(job.id));
  pending.delete(job.id);
  lastPublish.set(job.id, Date.now());
  publish("job", job);
}

// Progress, steps and log lines: grouped, at most 4 messages a second for a job.
function publishSoon(job: Job): void {
  if (pending.has(job.id)) return;
  const wait = PUBLISH_MS - (Date.now() - (lastPublish.get(job.id) ?? 0));
  if (wait <= 0) publishNow(job);
  else pending.set(job.id, setTimeout(() => publishNow(job), wait));
}

// A state change: saved and published at once.
function changed(job: Job): void {
  save();
  publishNow(job);
}

function addLog(job: Job, line: string): void {
  job.log.push(line);
  if (job.log.length > LOG_LINES) job.log.splice(0, job.log.length - LOG_LINES);
}

function finish(job: Job, state: JobState): void {
  job.state = state;
  job.endedAt = Date.now();
  job.etaSec = undefined;
  // the text it was writing is only shown while it runs
  job.text = undefined;
  delete pids[job.id];
  running.delete(job.id);
  changed(job);
  for (const fn of endListeners) {
    try {
      fn(job);
    } catch (err) {
      console.error(err);
    }
  }
  kick(job.lane);
}

// --- process trees ---

// The child runs in its own process group (detached), so the group holds its Chrome too.
// `sync` for the process's "exit" event, where nothing asynchronous runs any more.
export function killTree(pid: number, sync = false): void {
  if (win) {
    const args = ["/pid", String(pid), "/T", "/F"];
    if (sync) spawnSync("taskkill", args, { windowsHide: true });
    else execFile("taskkill", args, { windowsHide: true }, () => {});
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    // the group is gone already
  }
}

// Half-written videos whose last change passes `test` (its mtime in ms): out/*.part.mp4 and what
// Remotion writes next to one before it becomes that file (*.part.mp4.<id>.remotion-in-progress).
function removeParts(test: (mtimeMs: number) => boolean): void {
  for (const name of fs.existsSync(outDir) ? fs.readdirSync(outDir) : []) {
    if (!name.includes(".part.mp4")) continue;
    const file = path.join(outDir, name);
    const mtime = fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs;
    if (mtime !== undefined && test(mtime)) fs.rmSync(file, { force: true });
  }
}

// At start-up: only parts nobody has written to for a while. A render started from the command
// line may be writing a fresher one right now; if it was abandoned, the next start removes it.
const removeStaleParts = () => removeParts((mtime) => Date.now() - mtime > STALE_PART_MS);

// Remotion's render bundles in the system's temporary folder that no render removed (the window was
// closed in the middle of one, or a virus scan held it): only those a day old, so none a render
// running now still uses. Nothing else, and nothing outside that folder.
function removeOldBundles(): void {
  const tmp = os.tmpdir();
  let names: string[] = [];
  try {
    names = fs.readdirSync(tmp).filter((n) => n.startsWith("remotion-webpack-bundle-"));
  } catch {
    return;
  }
  for (const name of names) {
    const dir = path.join(tmp, name);
    try {
      const st = fs.lstatSync(dir);
      if (st.isDirectory() && Date.now() - st.mtimeMs > OLD_BUNDLE_MS) fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // held, or not ours to remove: left
    }
  }
}

// After a tree was killed on Windows, where a script gets no chance to clean up after itself: what
// it said it may leave half-written. A `temp` path is a file, or the start of the names of files in
// its folder; a folder of that name goes only once it is empty. Nothing outside this checkout (the
// folder that holds dancing-abc/, where the source files of the scripts live too), except a bundle
// Remotion made for a render in the system's temporary folder, which goes whole. A file the killed
// programs still hold for a moment is tried again.
function removeTemp(temp: string[]): void {
  const checkout = path.dirname(root);
  for (const rel of [...temp].reverse()) {
    const p = path.resolve(root, rel);
    const dir = path.dirname(p);
    const base = path.basename(p);
    try {
      if (dir === os.tmpdir() && base.startsWith("remotion-webpack-bundle-")) {
        retryHeld(() => fs.rmSync(p, { recursive: true, force: true }));
        continue;
      }
      const inside = path.relative(checkout, p);
      if (!inside || inside.startsWith("..") || path.isAbsolute(inside)) continue;
      if (fs.statSync(p, { throwIfNoEntry: false })?.isDirectory()) {
        if (!fs.readdirSync(p).length) fs.rmdirSync(p);
        continue;
      }
      for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (name.startsWith(base)) retryHeld(() => fs.rmSync(path.join(dir, name), { force: true }));
    } catch {
      // still held, or gone: left for the script's next run (and half-written videos for the app's next start)
    }
  }
}

// --- progress ---

const clamp = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

// The range of the whole job a step covers, from what the step tells about itself: `index`/`of` of a
// top-level step (or of a render's set), `part`/`parts` of a step that is one of equal parts.
function onStep(job: Job, t: Track, e: { id?: unknown; label?: unknown; set?: unknown; index?: unknown; of?: unknown; part?: unknown; parts?: unknown }): void {
  const index = typeof e.index === "number" ? e.index : 0;
  const of = typeof e.of === "number" ? e.of : 0;
  const part = typeof e.part === "number" ? e.part : 0;
  const parts = typeof e.parts === "number" ? e.parts : 0;
  const id = String(e.id ?? "");
  // lo..hi: the part of the current top-level step this step covers
  let lo: number;
  let hi: number;
  t.render = undefined;
  if (e.set === undefined && index >= 1 && of >= index) {
    // a top-level step (make: prepare, render): an equal share of the job
    t.segStart = (index - 1) / of;
    t.segSize = 1 / of;
    [lo, hi] = [0, 0];
  } else if (id === "check") [lo, hi] = [0, 0];
  else if (id === "bundle") [lo, hi] = [0, BUNDLE];
  else if ((id === "render" || id === "encode") && index >= 1 && of >= index) {
    // after the bundle every set has an equal share, split between its frames and its encode
    const share = (1 - BUNDLE) / of;
    const start = BUNDLE + share * (index - 1);
    const mid = start + (share * RENDER) / (RENDER + ENCODE);
    [lo, hi] = id === "render" ? [start, mid] : [mid, start + share];
    if (id === "render") t.render = { index, of };
  } else if (part >= 1 && parts >= part) [lo, hi] = [(part - 1) / parts, part / parts];
  else {
    // a step this queue does not know: the bar waits where it is
    lo = hi = Math.max(0, (t.lo - t.segStart) / t.segSize);
  }
  t.lo = t.segStart + t.segSize * lo;
  t.hi = t.segStart + t.segSize * hi;
  t.samples = [];
  job.step = typeof e.label === "string" ? e.label : id;
  // a new question to Claude: a new answer
  job.text = undefined;
  job.pct = Math.max(job.pct ?? 0, t.lo);
  job.frame = undefined;
  job.frames = undefined;
  job.etaSec = undefined;
}

function onProgress(job: Job, t: Track, e: { pct?: unknown; frame?: unknown; frames?: unknown }): void {
  job.pct = Math.max(job.pct ?? 0, t.lo + (t.hi - t.lo) * clamp(Number(e.pct)));
  const frame = typeof e.frame === "number" ? e.frame : undefined;
  const frames = typeof e.frames === "number" ? e.frames : undefined;
  job.frame = frame;
  job.frames = frames;
  if (!t.render || frame === undefined || !frames) return;
  // frames a second over the last 20 seconds of drawing; the sets still to come take as long as this one
  const now = Date.now();
  t.samples.push([now, frame]);
  while (t.samples.length > 2 && now - t.samples[0][0] > ETA_WINDOW_MS) t.samples.shift();
  const [t0, f0] = t.samples[0];
  const rate = now > t0 ? ((frame - f0) * 1000) / (now - t0) : 0;
  const left = frames - frame + (t.render.of - t.render.index) * frames;
  job.etaSec = rate > 0 ? Math.round(left / rate) : undefined;
}

function onLine(job: Job, r: Running, line: string): void {
  let e: Record<string, unknown> | null = null;
  try {
    const v: unknown = JSON.parse(line);
    if (v && typeof v === "object" && !Array.isArray(v) && typeof (v as { t?: unknown }).t === "string") e = v as Record<string, unknown>;
  } catch {
    // not an event: kept as a log line
  }
  if (e) {
    for (const fn of eventListeners) {
      try {
        fn(job, e);
      } catch (err) {
        console.error(err);
      }
    }
  }
  if (!e) {
    if (line.trim()) addLog(job, line);
  } else if (e.t === "step") onStep(job, r.track, e);
  else if (e.t === "progress") onProgress(job, r.track, e);
  else if (e.t === "log") addLog(job, String(e.text ?? ""));
  else if (e.t === "file") {
    if (typeof e.path === "string" && !job.files.includes(e.path)) job.files.push(e.path);
  } else if (e.t === "temp") {
    if (typeof e.path === "string" && !r.temp.includes(e.path)) r.temp.push(e.path);
  } else if (e.t === "problem") {
    const text = String(e.text ?? "");
    job.problems.push(text);
    addLog(job, text);
  } else if (e.t === "text") {
    job.text = ((job.text ?? "") + String(e.text ?? "")).slice(-TEXT_CHARS);
  } else if (e.t === "reply") {
    // an answer for the server to check: a listener that refuses it says why, in Vietnamese
    for (const fn of replyListeners) {
      let problem: string | void;
      try {
        problem = fn(job, String(e.id ?? ""), String(e.text ?? ""));
      } catch (err) {
        console.error(err);
        problem = "Ứng dụng không dùng được câu trả lời này.";
      }
      if (problem) {
        job.problems.push(problem);
        addLog(job, problem);
        r.rejected = true;
      }
    }
  } else if (e.t === "uploaded") r.past = true;
  else if (e.t === "done") {
    r.ok = e.ok === true;
    for (const f of Array.isArray(e.files) ? e.files : []) if (typeof f === "string" && !job.files.includes(f)) job.files.push(f);
  }
  publishSoon(job);
}

// --- running ---

function start(job: Job): void {
  const script = path.resolve(root, job.run.script);
  const child = spawn(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", script, ...job.run.args, "--json"], {
    cwd: root,
    stdio: [job.run.input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    // its own process group, so a cancel reaches its Chrome too
    detached: !win,
    windowsHide: true,
  });
  const r: Running = { child, track: { segStart: 0, segSize: 1, lo: 0, hi: 0, samples: [] }, temp: [], cancel: false };
  running.set(job.id, r);
  Object.assign(job, { state: "running", startedAt: Date.now(), pct: 0, problems: [], files: [], log: [], text: undefined });
  if (child.stdin) {
    child.stdin.on("error", () => {});
    child.stdin.end(job.run.input);
  }
  if (child.pid) pids[job.id] = child.pid;
  changed(job);

  readline.createInterface({ input: child.stdout! }).on("line", (line) => onLine(job, r, line));
  readline.createInterface({ input: child.stderr! }).on("line", (line) => {
    addLog(job, line);
    publishSoon(job);
  });
  child.on("error", (err) => {
    addLog(job, `không chạy được: ${err.message}`);
    if (!child.pid) finish(job, "failed");
  });
  // Whatever the child left behind in its group goes with it, so its pipes close too.
  child.on("exit", () => {
    clearTimeout(r.killTimer);
    if (child.pid && !win) killTree(child.pid);
  });
  child.on("close", (code) => {
    if (running.get(job.id) !== r) return;
    // one that ended well before the stop reached it is done all the same
    if (r.requeue && !(code === 0 && r.ok)) {
      if (win) removeTemp(r.temp);
      waitAgain(job);
    } else if (r.cancel) {
      // a tree killed on Windows had no chance to remove its half-written files
      if (win) removeTemp(r.temp);
      finish(job, "cancelled");
    } else if (code === 0 && r.ok !== false && !r.rejected) {
      job.pct = 1;
      finish(job, "done");
    } else finish(job, "failed");
  });
}

// Why the jobs that are not Claude's wait (a step shown on each), while Claude changes the app (edits.ts): what they
// write would look like Claude's change. null = they run.
let held: string | null = null;
const STOPPED = "Hàng đợi đang dừng";

// What a waiting job waits for, shown as its step; none = its turn.
function setWait(job: Job): void {
  const why = job.lane === "claude" ? undefined : (held ?? (stopped.has(job.lane) ? STOPPED : undefined));
  if (why) job.step = why;
  else delete job.step;
}
function setWaits(): void {
  for (const job of jobs) {
    if (job.state !== "waiting") continue;
    const was = job.step;
    setWait(job);
    if (job.step !== was) changed(job);
  }
}

// A job that was stopped, waiting as if it had never started. The lane may have been started again meanwhile.
function waitAgain(job: Job): void {
  delete pids[job.id];
  running.delete(job.id);
  Object.assign(job, { state: "waiting", startedAt: undefined, pct: undefined, frame: undefined, frames: undefined, etaSec: undefined, text: undefined, problems: [], files: [], log: [] });
  setWait(job);
  changed(job);
  kick(job.lane);
}

function kick(lane: Lane): void {
  if (paused.has(lane)) return;
  if (held && lane !== "claude") return;
  if (jobs.some((j) => j.lane === lane && j.state === "running")) return;
  const next = jobs.find((j) => j.lane === lane && j.state === "waiting");
  if (next) start(next);
}

function get(id: string): Job {
  const job = jobs.find((j) => j.id === id);
  if (!job) throw new UserError("Không tìm thấy việc này.", "Tải lại trang rồi thử lại.");
  return job;
}

// --- API ---

export function addJob(j: Pick<Job, "lane" | "title" | "videoIds" | "run" | "kind" | "about" | "result">): Job {
  // no job may be added while the app updates itself (updating.ts)
  refuseWhileUpdating();
  const job: Job = {
    id: crypto.randomUUID(),
    lane: j.lane,
    title: j.title,
    videoIds: [...j.videoIds],
    state: "waiting",
    problems: [],
    files: [],
    log: [],
    createdAt: Date.now(),
    run: { script: j.run.script, args: [...j.run.args], ...(j.run.input !== undefined ? { input: j.run.input } : {}) },
    ...(j.kind !== undefined ? { kind: j.kind } : {}),
    ...(j.about !== undefined ? { about: j.about } : {}),
    ...(j.result !== undefined ? { result: j.result } : {}),
  };
  // A new job is the user asking the lane to go on: one paused at start-up runs its older jobs first. A lane the user
  // stopped stays so until "Bắt đầu lại tất cả", unless nothing is left in it to start again; a thumbnail just runs.
  const left = jobs.some((x) => x.lane === job.lane && !ended(x.state));
  if (job.lane === "picture" || !left) stopped.delete(job.lane);
  const goesOn = !stopped.has(job.lane) && paused.delete(job.lane);
  setWait(job);
  jobs.push(job);
  changed(job);
  if (goesOn) {
    setWaits();
    publish("jobs", null);
  }
  kick(job.lane);
  return job;
}

// Videos a job turned out to work for once it ended (a prepare step learns its set only then).
export function linkVideos(job: Job, ids: string[]): void {
  const added = ids.filter((id) => !job.videoIds.includes(id));
  if (!added.length) return;
  job.videoIds.push(...added);
  changed(job);
}

export function listJobs(): Job[] {
  return jobs;
}

export function cancelJob(id: string): void {
  const job = get(id);
  if (job.state === "waiting") {
    finish(job, "cancelled");
    return;
  }
  const r = running.get(id);
  if (!r || r.cancel) return;
  r.cancel = true;
  addLog(job, "Đã huỷ.");
  // being stopped already: now it ends instead of waiting again
  if (r.requeue) {
    r.requeue = false;
    return;
  }
  kill(r);
}

// The job's processes asked to stop, and killed when they do not.
function kill(r: Running): void {
  const pid = r.child.pid;
  if (!pid) return;
  // Windows has no signal a console program can catch: the tree goes at once.
  if (win) {
    killTree(pid);
    return;
  }
  r.child.kill("SIGTERM");
  r.killTimer = setTimeout(() => killTree(pid), KILL_AFTER_MS);
}

// What a job run again starts with, from the module that knows its kind (onJobRetry): the run (a job that dropped
// what it no longer needed when it ended gets it back) and its first result. A UserError says it cannot run again.
type Retried = { run?: Job["run"]; result?: unknown };

// A new job with the same run, at the end of the queue.
export function retryJob(id: string): Job {
  const old = get(id);
  if (!ended(old.state)) throw new UserError("Việc này vẫn đang chờ hoặc đang chạy.", "Đợi việc xong rồi mới chạy lại.");
  const again: Retried = {};
  for (const fn of retryListeners) Object.assign(again, fn(old) ?? {});
  return addJob({ ...old, run: again.run ?? old.run, result: again.result });
}

export function onJobRetry(fn: (old: Job) => Retried | void): void {
  retryListeners.push(fn);
}

// A change to a job made by the module that knows its kind (claude.ts drops what an ended job no longer needs); false when the job is gone.
export function editJob(id: string, fn: (job: Job) => void): boolean {
  const job = jobs.find((j) => j.id === id);
  if (!job) return false;
  fn(job);
  changed(job);
  return true;
}

export function onJobEnd(fn: (job: Job) => void): void {
  endListeners.push(fn);
}

// Every event of a running job, as its script printed it, before the queue reads it (chats.ts follows Claude's text and tools).
export function onJobEvent(fn: (job: Job, e: Record<string, unknown>) => void): void {
  eventListeners.push(fn);
}

// An ended job taken off the list (the page's "Xoá khỏi danh sách", and chats.ts for its own jobs).
export function removeJob(id: string): void {
  const job = get(id);
  if (!ended(job.state)) throw new UserError("Việc này vẫn đang chờ hoặc đang chạy.", "Huỷ việc trước rồi mới xoá khỏi danh sách.");
  jobs = jobs.filter((j) => j !== job);
  save();
  publish("jobs", null);
}

// A `reply` event of a running job (scripts/claude/ask.mjs): `id` is what the answer is for.
// Returning a text (Vietnamese) refuses the answer: it becomes a problem and the job ends as failed.
export function onJobReply(fn: (job: Job, id: string, text: string) => string | void): void {
  replyListeners.push(fn);
}

// Claude's explanation of a job, kept with the job (a new one replaces the old); false when the job is gone.
export function setExplain(id: string, explain: NonNullable<Job["explain"]>): boolean {
  const job = jobs.find((j) => j.id === id);
  if (!job) return false;
  job.explain = explain;
  changed(job);
  return true;
}

// What came of a Claude job, kept with it for the page that asked.
export function setResult(id: string, result: unknown): boolean {
  const job = jobs.find((j) => j.id === id);
  if (!job) return false;
  job.result = result;
  changed(job);
  return true;
}

export function findJob(id: string): Job | undefined {
  return jobs.find((j) => j.id === id);
}

const pausedLanes = () => LANES.filter((l) => paused.has(l));

/** The jobs that are not Claude's wait, saying `why` (null: they go on). Running ones are not stopped. */
export function holdLanes(why: string | null): void {
  if (held === why) return;
  held = why;
  setWaits();
  if (!why) for (const lane of LANES) kick(lane);
}

// No waiting job starts until the user resumes (or adds one to its lane): the server is about to restart (edits.ts).
export function pauseLanes(): void {
  for (const lane of LANES) paused.add(lane);
  publish("jobs", null);
}

const queue = () => ({ json: { jobs, paused: pausedLanes(), stopped: LANES.filter((l) => stopped.has(l)) } });

route("GET", "/api/jobs", queue);

// "Dừng tất cả": nothing new starts, and what runs is stopped and waits again, to be made from the beginning. Not
// Claude's jobs: a question or an edit cut in the middle cannot be run again as it was (each has its own "Dừng").
route("POST", "/api/jobs/stop", () => {
  for (const lane of LANES) {
    if (lane === "claude" || !jobs.some((j) => j.lane === lane && !ended(j.state))) continue;
    paused.add(lane);
    stopped.add(lane);
  }
  for (const [id, r] of running) {
    const job = get(id);
    if (job.lane === "claude" || r.cancel || r.requeue || r.past) continue;
    r.requeue = true;
    job.step = "Dừng lại";
    publishNow(job);
    kill(r);
  }
  setWaits();
  publish("jobs", null);
  return queue();
});

route("POST", "/api/jobs/resume", () => {
  paused.clear();
  stopped.clear();
  setWaits();
  publish("jobs", null);
  for (const lane of LANES) kick(lane);
  return queue();
});

route("POST", "/api/jobs/:id/cancel", (req) => {
  cancelJob(req.params.id);
  return { json: get(req.params.id) };
});

route("POST", "/api/jobs/:id/retry", (req) => ({ json: retryJob(req.params.id) }));

// The page that asked has taken the job's result (or the user chose to keep their own): it is not offered again, nor kept.
route("POST", "/api/jobs/:id/taken", (req) => {
  const job = get(req.params.id);
  if (!ended(job.state)) throw new UserError("Việc này vẫn đang chạy.", "Đợi việc xong rồi thử lại.");
  if (job.taken === undefined) {
    job.taken = Date.now();
    job.result = undefined;
    changed(job);
  }
  return { json: job };
});

route("DELETE", "/api/jobs/:id", (req) => {
  removeJob(req.params.id);
  return { json: { ok: true } };
});

// --- start and stop of the server ---

// The command line of process `pid` (null once it is gone) and how many other processes are left
// in its process group (always 0 on Windows, which has no groups).
function lookUp(pid: number): Promise<{ leader: string | null; others: number }> {
  return new Promise((resolve) => {
    if (win) {
      // UTF-8 out, or a folder name with accents comes back in the console's code page and never matches
      const ps = `[Console]::OutputEncoding = [Text.Encoding]::UTF8; (Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`;
      execFile("powershell", ["-NoProfile", "-Command", ps], { windowsHide: true }, (err, out) => {
        resolve({ leader: err ? null : String(out).trim() || null, others: 0 });
      });
      return;
    }
    execFile("ps", ["-ax", "-o", "pid=,pgid=,command="], { maxBuffer: 16 * 1024 * 1024 }, (err, out) => {
      const rows = err ? [] : String(out).split("\n").map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l));
      let leader: string | null = null;
      let others = 0;
      for (const m of rows) {
        if (!m) continue;
        if (Number(m[1]) === pid) leader = m[3];
        else if (Number(m[2]) === pid) others++;
      }
      resolve({ leader, others });
    });
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A job that was running when the server last stopped. If the server was killed hard its process
// tree may still run. A live process with the old pid is ours only if its command line still names
// the job's script (a pid can be reused). With the process gone, what is left in its group is ours:
// a pid is not given out again while a group of that number still has members.
async function stopOrphan(job: Job, pid: number): Promise<void> {
  const script = path.resolve(root, job.run.script);
  const found = await lookUp(pid);
  // Windows: the same folder may come back in other letter case
  const named = (line: string) => (win ? line.toLowerCase().includes(script.toLowerCase()) : line.includes(script));
  if (found.leader !== null ? !named(found.leader) : found.others === 0) return;
  killTree(pid);
  for (let i = 0; i < 30; i++) {
    const now = await lookUp(pid);
    if (now.leader === null && now.others === 0) break;
    await sleep(100);
  }
}

for (const job of jobs) {
  if (job.state !== "running") continue;
  const pid = saved.pids?.[job.id];
  if (pid) await stopOrphan(job, pid);
  job.state = "interrupted";
  job.endedAt = Date.now();
  job.etaSec = undefined;
  addLog(job, "Ứng dụng đã tắt khi việc này đang chạy.");
}
// thumbnails were jobs of the machine lane once: one left waiting there would stay behind its paused renders for good
for (const job of jobs) if (job.kind === "thumbnail") job.lane = "picture";
// Renders wait for the user's word after a start; a thumbnail is a matter of seconds and just goes on (once every
// module is loaded and listens to the queue).
for (const lane of LANES) if (lane !== "picture" && jobs.some((j) => j.lane === lane && j.state === "waiting")) paused.add(lane);
setTimeout(() => kick("picture"), 1000);
// a wait for Claude ended with the server that held it
for (const job of jobs) if (job.state === "waiting") delete job.step;
removeStaleParts();
removeOldBundles();
save();

// The server stopping: running jobs are interrupted and their processes stopped, none left rendering.
let stopping = false;
const EXIT_CODES: Partial<Record<NodeJS.Signals, number>> = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143 };
async function stop(signal: NodeJS.Signals): Promise<void> {
  if (stopping) return;
  stopping = true;
  const runs = [...running.values()];
  const children = runs.map((r) => r.child);
  for (const [id, r] of running) {
    const job = jobs.find((j) => j.id === id)!;
    job.state = "interrupted";
    job.endedAt = Date.now();
    job.etaSec = undefined;
    addLog(job, "Ứng dụng đã tắt khi việc này đang chạy.");
    delete pids[id];
    if (win && r.child.pid) killTree(r.child.pid);
    else r.child.kill("SIGTERM");
  }
  running.clear();
  save();
  // a few seconds for each script to remove its own half-written files, then the rest goes
  for (let i = 0; i < 30 && children.some((c) => c.exitCode === null && c.signalCode === null); i++) await sleep(100);
  for (const c of children) if (c.pid && !win) killTree(c.pid);
  if (win) for (const r of runs) removeTemp(r.temp);
  process.exit(EXIT_CODES[signal] ?? 1);
}
// SIGHUP: the Terminal window of the app was closed.
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.once(sig, () => void stop(sig));
// any other way out: at least no render keeps going
process.on("exit", () => {
  for (const r of running.values()) if (r.child.pid) killTree(r.child.pid, true);
});
