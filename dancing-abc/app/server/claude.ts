// Claude in the app: whether the `claude` of this machine is installed and logged in, jobs in the
// queue's "claude" lane (scripts/claude/ask.mjs asks, this module receives the answers), and the
// first use of it: Claude explains in plain words why a job failed. Claude only answers with text
// (scripts/lib/claude.mjs): whatever is written from an answer, the server writes after checking it.
// The one exception is the chat (chats.ts, "edit"), whose changes edits.ts follows.
import { askClaude, claudeStatus } from "../../scripts/lib/claude.mjs";
import type { ClaudeTools } from "../../scripts/lib/claude.mjs";
import { route, UserError } from "./http.ts";
import { addJob, editJob, findJob, listJobs, onJobEnd, onJobReply, onJobRetry, setExplain } from "./jobs.ts";
import type { Job } from "./jobs.ts";

export { askClaude };

type Status = { ready: boolean; reason?: "missing" | "login"; version?: string };

// `claude --version` and `claude auth status` take a moment and ask the model nothing: kept a minute.
const STATUS_MS = 60_000;
let status: { at: number; p: Promise<Status> } | null = null;

export function claudeReady(fresh = false): Promise<Status> {
  if (fresh || !status || Date.now() - status.at > STATUS_MS) status = { at: Date.now(), p: claudeStatus() };
  return status.p;
}

// Before a job that needs Claude: a machine without it gets told where to look.
async function needClaude(): Promise<void> {
  const s = await claudeReady();
  if (s.ready) return;
  // the user may have just installed or logged in: asked again before saying no
  const again = await claudeReady(true);
  if (again.ready) return;
  if (again.reason === "login") {
    throw new UserError("Claude Code trên máy này chưa đăng nhập.", "Mở Cài đặt, xem dòng Claude Code để biết cách đăng nhập, rồi bấm lại.");
  }
  throw new UserError("Máy này chưa cài Claude Code.", "Mở Cài đặt, xem dòng Claude Code để biết cách cài, rồi bấm lại.");
}

// One question of a Claude job: `id` comes back with its answer, `label` is the step the queue shows.
// fallback ("edit"): the question to ask in a new session when the chat's session cannot be taken up again.
export type ClaudeItem = { id: string; label: string; prompt: string; fallback?: string };
// "edit": the chat's Claude Code session, started or taken up again; fresh = the id of a new one if it cannot be.
export type ClaudeJobSession = { id: string; resume: boolean; fresh?: string };
type ReplyHandler = (job: Job, id: string, text: string) => string | void;
type Kind = {
  reply: ReplyHandler;
  /**
   * the question of the job's item `id`, made again from its context (null = it cannot be any more): a job of a kind
   * that has this drops its questions once it ended, so the queue keeps only what a run again needs
   */
  prompt?: (job: Job, id: string) => string | null;
  /** the result a job of this kind starts with when it runs again, from the ids of its items */
  first?: (ids: string[]) => unknown;
};
const kinds = new Map<string, Kind>();

// What a Claude job is given on its stdin (scripts/claude/ask.mjs).
type Input = { tools: ClaudeTools; session?: ClaudeJobSession; items: (Omit<ClaudeItem, "prompt"> & { prompt?: string })[]; context?: unknown };
function inputOf(job: Job): Input | null {
  try {
    const v = JSON.parse(job.run.input ?? "") as Input;
    return Array.isArray(v.items) ? v : null;
  } catch {
    return null;
  }
}

/**
 * A job in the "claude" lane: Claude is asked each item's prompt in turn, one step of the bar each,
 * its text shown live on the queue page. Each answer goes to the handler registered for `kind`
 * (onClaudeReply) as soon as it comes; a handler that returns a text refuses the answer with it.
 * context = what the handler needs besides the answer (contextOf).
 */
export async function addClaudeJob(o: {
  kind: string;
  title: string;
  tools: ClaudeTools;
  session?: ClaudeJobSession;
  items: ClaudeItem[];
  videoIds?: string[];
  about?: string;
  context?: unknown;
}): Promise<Job> {
  await needClaude();
  return addJob({
    lane: "claude",
    title: o.title,
    videoIds: o.videoIds ?? [],
    kind: o.kind,
    about: o.about,
    // context goes along with the questions (ask.mjs ignores it), so a retried job or one waiting across a restart still has it
    run: {
      script: "scripts/claude/ask.mjs",
      args: [],
      input: JSON.stringify({ tools: o.tools, ...(o.session && { session: o.session }), items: o.items, ...(o.context !== undefined && { context: o.context }) }),
    },
  });
}

// What the job was given to go with its questions (addClaudeJob's context).
export function contextOf(job: Job): unknown {
  try {
    return (JSON.parse(job.run.input ?? "{}") as { context?: unknown }).context;
  } catch {
    return undefined;
  }
}

// Registered when the server starts, so a job waiting from before a restart still finds its handler.
export function onClaudeReply(kind: string, reply: ReplyHandler, more: Omit<Kind, "reply"> = {}): void {
  kinds.set(kind, { reply, ...more });
}

onJobReply((job, id, text) => {
  if (job.lane !== "claude" || !job.kind) return;
  const k = kinds.get(job.kind);
  return k ? k.reply(job, id, text) : "Ứng dụng không biết dùng câu trả lời này.";
});

// An ended job whose questions can be made again keeps only their ids and context.
onJobEnd((job) => {
  const input = job.lane === "claude" && job.kind && kinds.get(job.kind)?.prompt ? inputOf(job) : null;
  if (!input?.items.some((i) => i.prompt !== undefined)) return;
  const items = input.items.map(({ id, label }) => ({ id, label }));
  editJob(job.id, (j) => {
    j.run = { ...j.run, input: JSON.stringify({ ...input, items }) };
  });
});

// Run again: the questions made again where they were dropped, and the result the kind starts with.
onJobRetry((old) => {
  const k = old.lane === "claude" && old.kind ? kinds.get(old.kind) : undefined;
  const input = k ? inputOf(old) : null;
  if (!k || !input) return;
  const items = input.items.map((i) => {
    const prompt = i.prompt ?? k.prompt?.(old, i.id) ?? null;
    if (prompt === null) throw new UserError("Việc này không chạy lại được nữa.", "Làm lại từ đầu ở trang đã nhờ Claude.");
    return { ...i, prompt };
  });
  return { run: { ...old.run, input: JSON.stringify({ ...input, items }) }, result: k.first?.(items.map((i) => i.id)) };
});

route("GET", "/api/claude", async () => {
  const s = await claudeReady();
  return { json: { ready: s.ready, ...(s.reason ? { reason: s.reason } : {}) } };
});

// --- explaining a failed job ---

const EXPLAIN_LINES = 60;
const EXPLAIN_CHARS = 4000;

/** what Claude is told about a job (why it failed, and a chat about it): its title, its step, what the app said, the end of its log */
export function jobFacts(job: Job): string[] {
  const told = job.problems.length ? job.problems.map((p) => `- ${p}`).join("\n") : "(nothing)";
  return [
    `Job: ${job.title}`,
    `Step it was at: ${job.step ?? "(not known)"}`,
    "What the app already told them:",
    told,
    `The last lines of the job's log:`,
    "```",
    job.log.slice(-EXPLAIN_LINES).join("\n"),
    "```",
  ];
}

/** jobFacts as the person is told it goes to Claude */
export const JOB_SENT = "Tên việc, bước đang làm, những gì ứng dụng đã báo và phần cuối nhật ký của việc này";

function explainPrompt(job: Job): string {
  return [
    "A person who cannot code makes short alphabet videos for small children with a local app: the project in the current folder (a Node server in app/server, the scripts its jobs run in scripts/, the video code in src/). A job in the app's queue failed. Explain it to them.",
    "",
    ...jobFacts(job),
    "",
    "You may read and search the project's files to understand the error; you cannot change anything.",
    "Answer in Vietnamese, in plain words for this person: what happened, then what they can do next (in the app, e.g. press \"Chạy lại\" or choose another file, or ask the project's owner). At most 6 sentences. No code and no commands to type. Do not name a file unless they must fix that file themselves. Reply with the explanation only.",
  ].join("\n");
}

const ended = (j: Job) => j.state !== "waiting" && j.state !== "running";

route("POST", "/api/jobs/:id/explain", async (req) => {
  const job = findJob(req.params.id);
  if (!job) throw new UserError("Không tìm thấy việc này.", "Tải lại trang rồi thử lại.");
  if (job.state !== "failed") throw new UserError("Chỉ việc bị lỗi mới nhờ Claude xem được.", "Tải lại trang rồi thử lại.");
  if (listJobs().some((j) => j.kind === "explain" && j.about === job.id && !ended(j))) {
    throw new UserError("Claude đang xem việc này rồi.", "Đợi câu trả lời hiện ra dưới việc đó.");
  }
  const asked = await addClaudeJob({
    kind: "explain",
    about: job.id,
    title: `Claude xem lỗi: ${job.title}`,
    tools: "read",
    items: [{ id: job.id, label: "Hỏi Claude", prompt: explainPrompt(job) }],
  });
  return { json: asked };
});

onClaudeReply("explain", (_job, id, text) => {
  if (!setExplain(id, { text: text.slice(0, EXPLAIN_CHARS), at: Date.now() })) return "Việc cần giải thích đã bị xoá khỏi danh sách.";
});
