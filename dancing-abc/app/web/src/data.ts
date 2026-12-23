// What the pages read from the server: videos, jobs, formats, tracks and letter sets, the hooks
// that keep them current, and the few ways of saying them in words.
import { useCallback, useEffect, useRef, useState } from "react";
import type { FlagChoice, FlagDef, FlagPart, FormatWords } from "../../../src/formats/cliTypes";
import { capital, orList } from "../../../src/formats/cliTypes";
import { api } from "./api";
import { useLiveState, useReconnect, useTopic } from "./live";
import { usedProblem } from "./sameName";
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
  // its YouTube thumbnail; null = not made yet, absent = its format draws none
  thumbnail?: VideoFile | null;
  stage: Stage;
  // a format with a review step: places the machine still guessed, and how many mistakes the script has
  review?: { pending: number; problems: number };
  // a video file older than its script
  stale: { draft?: true; final?: true };
  // a video file made with other options than the video has now: the names of those options
  staleOptions: { draft?: string[]; final?: string[] };
  // a video file older than a picture it shows (FormatCli.assets)
  staleAssets: { draft?: true; final?: true };
  // what a render gives the video's composition as its options: the preview plays with the same
  options: Record<string, unknown>;
  // how long the video lasts with its options (a song sung faster or twice lasts otherwise)
  seconds?: number;
  problems: string[];
  warnings: string[];
  job?: string;
};

export type JobState = "waiting" | "running" | "done" | "failed" | "cancelled" | "interrupted";
export type Lane = "machine" | "picture" | "net" | "claude";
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
  // what a Claude job is for ("explain": why job `about` failed); "prepare" = it makes the script `about` (format/id)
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
// stopped = the paused lanes the user stopped ("Dừng tất cả"); the others wait since the app started
export type Queue = { jobs: Job[]; paused: Lane[]; stopped: Lane[] };

// valued = takes a value; otherwise a switch, on or off. A valued option is shown only with its choices or parts.
export type { FlagChoice, FlagDef, FlagPart, FormatWords };
// Everything a page says about a format comes from here (src/formats/cliTypes.ts): its words, the file and text its
// prepare step takes (none = only the scripts it has are offered), whether it has a review step.
export type Format = {
  id: string;
  title: string;
  words: FormatWords;
  hasReview: boolean;
  // Shorts can be cut from its videos
  hasShorts: boolean;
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
// A script as the page of scripts lists it: videos = how many videos of this machine use it, pending / problems = places the
// machine still guessed and mistakes (a format with a review), busy = an import is making it, unreadable = its file is broken
export type ScriptInfo = ScriptChoice & { videos: number; pending: number; problems: number; busy: boolean; unreadable?: true };
export const reviewScriptHash = (format: string, script: string) => `#/review-script/${encodeURIComponent(format)}/${encodeURIComponent(script)}`;
export type SetKind = "sprite" | "glyph" | "solid" | "mixed";
// applied = what applies to each option of the format left at its default, for a video of the script with this set
// missing = letters the set has no picture of (it cannot be mixed); the mixed set itself comes last, kind "mixed"
export type SetChoice = { id: string; title: string; kind: SetKind; /** small picture of the set, a file under public/ (absent when it has none) */ image?: string; suggested: boolean; mismatches: string[]; missing: string[]; applied: Record<string, string> };

export const isActive = (j: Job) => j.state === "waiting" || j.state === "running";
export const hasEnded = (s: JobState) => s !== "waiting" && s !== "running";

// A video id has slashes in it: always one part of a path or a hash.
export const videoHash = (id: string) => `#/video/${encodeURIComponent(id)}`;
export const videoPath = (id: string) => `/api/videos/${encodeURIComponent(id)}`;
// the names of a format's scripts, `except` apart
export const otherScripts = async (format: string, except?: string) =>
  (await api.get<ScriptInfo[]>(`/api/scripts?format=${encodeURIComponent(format)}`)).filter((s) => s.id !== except).map((s) => s.title);
// "Đổi tên" in the head of a video's pages: only the name the pages show changes; the script's id and its files stay
export const renameOf = (video: VideoView, words: FormatWords): Rename => ({
  label: `Tên ${words.short}`,
  name: video.title,
  same: async () => {
    const names = await otherScripts(video.format, video.script);
    return (name) => usedProblem(names, name, words.short);
  },
  save: (name) => api.put(`/api/scripts/${encodeURIComponent(video.format)}/${encodeURIComponent(video.script)}/name`, { name }),
});
export const reviewHash = (id: string) => `#/review/${encodeURIComponent(id)}`;
export const mediaUrl = (f: VideoFile) => `/media/${encodeURIComponent(f.file)}?v=${Math.round(f.at)}`;

export { capital, orList };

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

// The small pictures of the sets of the formats in `formatIds` (none for a set without one).
export function useSetImages(formatIds: string[]): (format: string, set: string) => string | undefined {
  const [images, setImages] = useState<Record<string, Record<string, string | undefined>>>({});
  const key = [...new Set(formatIds)].sort().join(",");
  useEffect(() => {
    for (const f of key.split(",").filter(Boolean)) {
      loadSets(f).then(
        (list) => setImages((t) => ({ ...t, [f]: Object.fromEntries(list.map((s) => [s.id, s.image])) })),
        () => {},
      );
    }
  }, [key]);
  return (format, set) => images[format]?.[set];
}

// The page of scripts, in its title and in the bar on top: "Bài hát & bộ đố" (the first format's script in full, the
// others short).
export const scriptsTitle = (formats: Format[]) => capital(formats.map((f, i) => (i ? f.words.short : f.words.script)).join(" & "));

export const KIND: Record<SetKind, string> = {
  sprite: "nhân vật vẽ tay",
  glyph: "chữ cái hoạt hình",
  solid: "chữ cái khối",
  mixed: "mỗi chữ lấy từ một bộ khác nhau",
};

export const STATE: Record<JobState, string> = {
  waiting: "đang chờ",
  running: "đang làm",
  done: "xong",
  failed: "lỗi",
  cancelled: "đã huỷ",
  interrupted: "bị ngắt",
};

// 95.4 -> "1:35"
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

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

// Chats with Claude (app/server/chats.ts): read only, each question a job of the "claude" lane.
// about = what a question is about: a video's id, a script's "<format>/<script>", a job's id.
export type ChatAbout = { kind: "video" | "script" | "job"; id: string };
export type ChatTurnState = "waiting" | "writing" | "done" | "stopped" | "failed";
export type ChatProblem = { text: string; fix?: string };
export type ChatMessage =
  // sent = what went along with the question, in plain words
  | { role: "user"; text: string; at: number; about?: ChatAbout; sent?: string[] }
  // change = what Claude changed in the app, on the last turn of that change (app/server/edits.ts); note = a quiet line
  // over the answer (Claude may only answer this time, as a job of the queue runs)
  | { role: "claude"; text: string; at: number; state: ChatTurnState; steps: string[]; problem?: ChatProblem; jobId?: string; change?: Change; note?: string };
export type ChatInfo = { id: string; title: string; updatedAt: number; turns: number; busy: boolean };
// full = the chat has had as many questions as one may (a new one is needed)
export type Chat = ChatInfo & { messages: ChatMessage[]; full: boolean };
// what the server says of the last Claude turn of chat `id` as it goes
// (from = the length of the text before delta, index = the place of step: what the page already has is dropped;
// change = the turn's message now carries that change's card, taken off the earlier one)
type ChatEvent = {
  id: string;
  at: number;
  delta?: string;
  from?: number;
  step?: string;
  index?: number;
  state?: ChatTurnState;
  problem?: ChatProblem;
  change?: Change;
};

export const chatPath = (id: string) => `/api/chats/${encodeURIComponent(id)}`;
export const chatHash = (id: string) => `#/claude/${encodeURIComponent(id)}`;
// "Hỏi Claude về video này": a new chat with what it is about set
export const askAboutHash = (a: ChatAbout) => `#/claude?about=${encodeURIComponent(`${a.kind}:${a.id}`)}`;
export const isTurnActive = (s: ChatTurnState) => s === "waiting" || s === "writing";

// The chats, newest first: read again whenever the server says the list changed.
export function useChats() {
  return useLiveState<ChatInfo[]>(() => api.get<ChatInfo[]>("/api/chats"), { chats: "reload" });
}

// What an event does to the open chat; null = the page does not have the turn it is about (a question sent from another
// tab, a turn that started again): the chat is read again.
function applyChatEvent(chat: Chat, e: ChatEvent): Chat | null {
  const i = chat.messages.length - 1;
  const last = chat.messages[i];
  if (!last || last.role !== "claude") return null;
  // a new turn starting while the page still shows the previous one as ended
  if (!isTurnActive(last.state) && (e.delta !== undefined || e.step !== undefined || (e.state && isTurnActive(e.state)))) return null;
  const next = { ...last };
  if (e.delta) {
    // a delta the chat as read already holds (read while the event was on its way) adds only what it lacks; one
    // after a gap reads the chat again
    const from = e.from ?? next.text.length;
    if (from > next.text.length) return null;
    next.text += e.delta.slice(next.text.length - from);
  }
  if (e.step) {
    const index = e.index ?? next.steps.length;
    if (index > next.steps.length) return null;
    if (index === next.steps.length) next.steps = [...next.steps, e.step];
  }
  if (e.state) next.state = e.state;
  if (e.problem) next.problem = e.problem;
  const messages = chat.messages.map((m) => (e.change && m.role === "claude" && m.change?.id === e.change.id ? { ...m, change: undefined } : m));
  if (e.change) next.change = e.change;
  messages[i] = next;
  return { ...chat, messages, busy: isTurnActive(next.state) };
}

// The messages read again, keeping the page's own copy of each one that did not change, so it is not drawn again.
function keepSame(prev: Chat | undefined, next: Chat): Chat {
  if (!prev) return next;
  const same = (a: ChatMessage, b: ChatMessage) =>
    a.role === b.role &&
    a.at === b.at &&
    a.text === b.text &&
    (a.role === "user" ||
      (b.role === "claude" &&
        a.state === b.state &&
        a.steps.length === b.steps.length &&
        a.problem?.text === b.problem?.text &&
        JSON.stringify(a.change) === JSON.stringify(b.change)));
  const messages = next.messages.map((m, i) => (prev.messages[i] && same(prev.messages[i], m) ? prev.messages[i] : m));
  return { ...next, messages };
}

// One chat, kept current by the "chat" events of its last turn. Read again on a turn the page does not have, once a turn
// ends (the server's copy is the one kept), after a lost connection and when the tab comes back to the front.
export function useChat(id: string): { data?: Chat; error?: unknown; reload: () => void } {
  const [state, setState] = useState<{ data?: Chat; error?: unknown }>({});
  // the chat as last set: several events may come before the page draws again
  const data = useRef<Chat | undefined>(undefined);
  const run = useRef({ loading: false, again: false, pending: [] as ChatEvent[], alive: true });
  const set = useCallback((c: Chat) => {
    data.current = c;
    setState({ data: c });
  }, []);

  const reload = useCallback(() => {
    const r = run.current;
    if (r.loading) {
      r.again = true;
      return;
    }
    r.loading = true;
    r.again = false;
    r.pending = [];
    api.get<Chat>(chatPath(id)).then(
      (chat) => {
        r.loading = false;
        if (!r.alive) return;
        if (r.again) return reload();
        // events that came while it was read; one about a turn it does not have yet asks again
        let c: Chat | null = chat;
        for (const e of r.pending) c = c && applyChatEvent(c, e);
        r.pending = [];
        set(keepSame(data.current, c ?? chat));
        if (!c) reload();
      },
      (error: unknown) => {
        r.loading = false;
        if (!r.alive) return;
        if (r.again) return reload();
        setState({ data: data.current, error });
      },
    );
  }, [id, set]);

  useEffect(() => {
    const r = run.current;
    r.alive = true;
    reload();
    const back = () => {
      if (document.visibilityState === "visible") reload();
    };
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      r.alive = false;
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", back);
    };
  }, [reload]);

  useReconnect(reload);
  useTopic("chat", (msg) => {
    const e = msg as ChatEvent | null;
    if (!e || e.id !== id) return;
    const r = run.current;
    if (r.loading) {
      r.pending.push(e);
      return;
    }
    if (!data.current) return;
    const next = applyChatEvent(data.current, e);
    if (!next) return reload();
    set(next);
    if (e.state && !isTurnActive(e.state)) reload();
  });
  // a change kept, sent, dropped or undone: its card is on a message of a chat
  useTopic("change", () => reload());

  return { ...state, reload };
}

// What Claude changed in the app from a chat (app/server/edits.ts). pending = shown, waiting for "Giữ và gửi lên" or
// "Bỏ hết"; checking = being checked and sent; local = kept on this machine, not sent (problem says why).
// earlier = the file also held edits made on this machine before, not sent yet (they go up with it)
export type ChangeFile = { path: string; label: string; kind: "added" | "changed" | "removed"; earlier?: boolean };
export type ChangeState = "pending" | "checking" | "pushed" | "local" | "discarded" | "undone";
// detail = what the check or git printed, for "chi tiết"
export type ChangeProblem = { text: string; fix?: string; kind: "lint" | "secret" | "push" | "other"; detail?: string };
export type Change = {
  id: string;
  chatId: string;
  summary: string;
  files: ChangeFile[];
  state: ChangeState;
  at: number;
  commit?: string;
  problem?: ChangeProblem;
  notes?: string[];
  // while checking: the step it is at, in plain words
  step?: string;
  // the other commits of this machine not sent yet: "Giữ và gửi lên" sends them too
  others?: number;
};
export const changePath = (id: string) => `/api/changes/${encodeURIComponent(id)}`;

// The change still waiting for a decision, if there is one: while it waits, no other chat can ask Claude.
export function usePendingChange() {
  return useLiveState<Change | null>(() => api.get<Change | null>("/api/changes/pending"), { change: "reload", chats: "reload" });
}

// The changes: the one waiting for a decision, those sent or kept on this machine, and those undone; newest first.
export function useChanges() {
  return useLiveState<Change[]>(() => api.get<Change[]>("/api/changes"), { change: "reload" });
}

// The hints of the empty chat for the page the question is asked from (where = its #/… with what the page adds).
export type Hints = { hints: string[]; label: string };
export function useHints(where: string | undefined): Hints | undefined {
  const [hints, setHints] = useState<{ where: string; hints: Hints }>();
  useEffect(() => {
    if (where === undefined) return;
    let live = true;
    api.get<Hints>(`/api/chats/hints?where=${encodeURIComponent(where)}`).then(
      (h) => live && setHints({ where, hints: h }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [where]);
  // the last ones until the new ones come: the box does not jump while they load
  return where === undefined ? undefined : hints?.hints;
}
