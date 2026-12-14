// What the pages read from the server: videos, jobs, formats, tracks and letter sets, the hooks
// that keep them current, and the few ways of saying them in words.
import { useEffect, useState } from "react";
import type { FormatWords } from "../../../src/formats/cliTypes";
import { api } from "./api";
import { useLiveState } from "./live";
import type { Rename } from "./ui";

export type Stage = "review" | "ready" | "draft" | "final";
export type VideoFile = { file: string; at: number };
export type VideoView = {
  id: string;
  format: string;
  script: string;
  set: string;
  flags: Record<string, string | boolean>;
  createdAt: number;
  title: string;
  // the format's name, for a project with several formats
  formatTitle: string;
  local: { draft?: VideoFile; final?: VideoFile };
  stage: Stage;
  // a format with a review step: places the machine still guessed, and how many mistakes the script has
  review?: { pending: number; problems: number };
  // a video file older than its script
  stale: { draft?: true; final?: true };
  // a video file made with other options than the video has now
  staleOptions: { draft?: true; final?: true };
  // a video file older than a picture it shows (FormatCli.assets)
  staleAssets: { draft?: true; final?: true };
  // what a render gives the video's composition as its options: the preview plays with the same
  options: Record<string, unknown>;
  problems: string[];
  warnings: string[];
  job?: string;
};

export type JobState = "waiting" | "running" | "done" | "failed" | "cancelled" | "interrupted";
export type Lane = "machine" | "net" | "claude";
export type Job = {
  id: string;
  lane: Lane;
  title: string;
  videoIds: string[];
  state: JobState;
  step?: string;
  pct?: number;
  frame?: number;
  frames?: number;
  etaSec?: number;
  problems: string[];
  files: string[];
  log: string[];
  // what a Claude job is for ("explain": why job `about` failed)
  kind?: string;
  about?: string;
  // a Claude job: Claude's answer as it is written
  text?: string;
  // Claude's explanation of why this job failed
  explain?: { text: string; at: number };
  // what came of a Claude job (an assist: the script it gives back); gone once the page took it
  result?: unknown;
  // when the page that asked took the result (POST /api/jobs/:id/taken): it is not offered again
  taken?: number;
  createdAt: number;
  startedAt?: number;
  endedAt?: number;
};
export type Queue = { jobs: Job[]; paused: Lane[] };

// valued = takes a value; otherwise a switch, on or off. A valued option is shown only with its choices.
export type FlagChoice = { value: string; label: string; hint?: string };
export type FlagDef = { name: string; valued: boolean; help: string; label?: string; choices?: FlagChoice[] };
export type { FormatWords };
// Everything a page says about a format comes from here (src/formats/cliTypes.ts): its words, the file and text its
// prepare step takes (none = only the scripts it has are offered), whether it has a review step.
export type Format = {
  id: string;
  title: string;
  words: FormatWords;
  hasReview: boolean;
  flags: FlagDef[];
  prepare: {
    source: { accept: string[]; label: string; hint?: string };
    text: { label: string; hint?: string; placeholder?: string } | null;
    steps: string;
  } | null;
  // what the review page can ask Claude to do with a script: label = its button, sends = what goes to Claude, inputLabel = the box the user fills
  assists: Assist[];
};
export type Assist = { id: string; label: string; sends: string; inputLabel: string };
// listen = a sound of the script to hear before choosing it (a format without sound has none), seconds = its length
export type ScriptChoice = { id: string; title: string; listen?: string; seconds?: number };
export type SetKind = "sprite" | "glyph" | "solid";
export type SetChoice = { id: string; title: string; kind: SetKind; suggested: boolean; mismatches: string[] };

export const isActive = (j: Job) => j.state === "waiting" || j.state === "running";
export const hasEnded = (s: JobState) => s !== "waiting" && s !== "running";

// A video id has slashes in it: always one part of a path or a hash.
export const videoHash = (id: string) => `#/video/${encodeURIComponent(id)}`;
export const videoPath = (id: string) => `/api/videos/${encodeURIComponent(id)}`;
// "Đổi tên" in the head of a video's pages: only the name the pages show changes; the script's id and its files stay
export const renameOf = (video: VideoView, words: FormatWords): Rename => ({
  label: `Tên ${words.short}`,
  save: (name) => api.put(`/api/scripts/${encodeURIComponent(video.format)}/${encodeURIComponent(video.script)}/name`, { name }),
});
export const reviewHash = (id: string) => `#/review/${encodeURIComponent(id)}`;
export const mediaUrl = (f: VideoFile) => `/media/${encodeURIComponent(f.file)}?v=${Math.round(f.at)}`;

export { capital, orList } from "../../../src/formats/cliTypes";

// "còn 3 câu cần xem": places of a script the machine still guessed, in its format's words
export const pendingText = (w: FormatWords, n: number) => `còn ${n} ${w.line ?? "chỗ"} cần xem`;

// "còn 3 câu cần xem, bài có 1 chỗ sai"; null when there is nothing left to review.
export function reviewText(w: FormatWords, r?: VideoView["review"]): string | null {
  if (!r) return null;
  const parts = [r.pending > 0 ? pendingText(w, r.pending) : null, r.problems > 0 ? `${w.short} có ${r.problems} chỗ sai` : null];
  return parts.filter(Boolean).join(", ") || null;
}

function mergeJob(q: Queue, data: unknown): Queue {
  const j = data as Job | null;
  if (!j || typeof j.id !== "string") return q;
  const i = q.jobs.findIndex((x) => x.id === j.id);
  return { ...q, jobs: i === -1 ? [...q.jobs, j] : q.jobs.map((x, k) => (k === i ? j : x)) };
}

const loadQueue = () => api.get<Queue>("/api/jobs");
const loadVideos = () => api.get<VideoView[]>("/api/videos");

// The queue: one job changes with each "job" message, the whole list is read again on "jobs".
export function useQueue() {
  return useLiveState<Queue>(loadQueue, { job: mergeJob, jobs: "reload" });
}

// The videos are read again whenever the server says they changed.
export function useVideos() {
  return useLiveState<VideoView[]>(loadVideos, { videos: "reload" });
}

// Whether Claude Code is installed and logged in on this machine (the server asks `claude`, not the
// model). Asked again after a minute, so logging in shows without reloading the page.
export type ClaudeState = { ready: boolean; reason?: "missing" | "login" };
let claude: { at: number; p: Promise<ClaudeState> } | null = null;
export function useClaude(): ClaudeState | undefined {
  const [state, setState] = useState<ClaudeState>();
  useEffect(() => {
    if (!claude || Date.now() - claude.at > 60_000) {
      const p = api.get<ClaudeState>("/api/claude");
      claude = { at: Date.now(), p };
      p.catch(() => {
        if (claude?.p === p) claude = null;
      });
    }
    let live = true;
    claude.p.then(
      (s) => live && setState(s),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}

// The formats and their sets change only with the project: asked once per page load.
let formats: Promise<Format[]> | null = null;
export function loadFormats(): Promise<Format[]> {
  formats ??= api.get<Format[]>("/api/formats");
  formats.catch(() => (formats = null));
  return formats;
}

// The formats once they are read (data undefined until then).
export function useFormats(): { data?: Format[]; error?: unknown } {
  const [state, setState] = useState<{ data?: Format[]; error?: unknown }>({});
  useEffect(() => {
    loadFormats().then(
      (data) => setState({ data }),
      (error: unknown) => setState({ error }),
    );
  }, []);
  return state;
}

// The words of a format no longer in the project (its videos stay on the board with a problem).
const GONE: FormatWords = { script: "nội dung", short: "nội dung", newScript: "chuẩn bị nội dung", content: "nội dung", machine: "máy làm" };
export const wordsOf = (formats: Format[] | undefined, id: string): FormatWords => formats?.find((f) => f.id === id)?.words ?? GONE;

const sets = new Map<string, Promise<SetChoice[]>>();
// Every set of a format; with a track, which one fits it and what does not.
export function loadSets(format: string, script?: string): Promise<SetChoice[]> {
  const q = `/api/sets?format=${encodeURIComponent(format)}${script ? `&script=${encodeURIComponent(script)}` : ""}`;
  // only the plain list is kept: a track's fit changes when the track is edited
  if (script) return api.get<SetChoice[]>(q);
  let p = sets.get(format);
  if (!p) {
    p = api.get<SetChoice[]>(q);
    sets.set(format, p);
    p.catch(() => sets.delete(format));
  }
  return p;
}

// The names of the sets of the formats in `formatIds`, by format and set id.
export function useSetTitles(formatIds: string[]): (format: string, set: string) => string {
  const [titles, setTitles] = useState<Record<string, Record<string, string>>>({});
  const key = [...new Set(formatIds)].sort().join(",");
  useEffect(() => {
    for (const f of key.split(",").filter(Boolean)) {
      loadSets(f).then(
        (list) => setTitles((t) => ({ ...t, [f]: Object.fromEntries(list.map((s) => [s.id, s.title])) })),
        () => {},
      );
    }
  }, [key]);
  return (format, set) => titles[format]?.[set] ?? set;
}

export const KIND: Record<SetKind, string> = {
  sprite: "nhân vật vẽ tay",
  glyph: "chữ cái hoạt hình",
  solid: "chữ cái khối",
};

export const STATE: Record<JobState, string> = {
  waiting: "đang chờ",
  running: "đang làm",
  done: "xong",
  failed: "lỗi",
  cancelled: "đã huỷ",
  interrupted: "bị ngắt",
};

// "còn khoảng 3 phút"
export function etaText(sec?: number): string | null {
  if (sec === undefined || !Number.isFinite(sec)) return null;
  if (sec < 60) return "còn chưa tới 1 phút";
  return `còn khoảng ${Math.round(sec / 60)} phút`;
}

export function timeText(at: number): string {
  const d = new Date(at);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  return today ? `lúc ${time}` : `lúc ${time} ngày ${d.toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" })}`;
}

export function lengthText(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return "chưa tới 1 phút";
  if (min < 60) return `${min} phút`;
  return `${Math.floor(min / 60)} giờ ${min % 60} phút`;
}

// A job's step stays without a figure while it tells none: the bar then just moves. The step
// counts as having a figure once the job's share grows after the step started.
export function useStepFigure(job?: Job): number | undefined {
  const [start, setStart] = useState<{ id?: string; step?: string; pct?: number }>({});
  const same = start.id === job?.id && start.step === job?.step;
  useEffect(() => {
    if (!same) setStart({ id: job?.id, step: job?.step, pct: job?.pct });
  }, [same, job?.id, job?.step, job?.pct]);
  if (!job || job.state !== "running" || !same || job.pct === undefined || job.pct === start.pct) return undefined;
  return job.pct;
}
