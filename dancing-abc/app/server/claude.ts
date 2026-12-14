// Claude in the app: whether the `claude` of this machine is installed and logged in, jobs in the
// queue's "claude" lane (scripts/claude/ask.mjs asks, this module receives the answers), and the
// first use of it: Claude explains in plain words why a job failed. Claude only answers with text
// (scripts/lib/claude.mjs): whatever is written from an answer, the server writes after checking it.
import { askClaude, claudeStatus } from "../../scripts/lib/claude.mjs";
import type { ClaudeTools } from "../../scripts/lib/claude.mjs";
import { route, UserError } from "./http.ts";
import { addJob, findJob, listJobs, onJobReply, setExplain } from "./jobs.ts";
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
export type ClaudeItem = { id: string; label: string; prompt: string };
type ReplyHandler = (job: Job, id: string, text: string) => string | void;
const handlers = new Map<string, ReplyHandler>();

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
    run: { script: "scripts/claude/ask.mjs", args: [], input: JSON.stringify({ tools: o.tools, items: o.items, ...(o.context !== undefined && { context: o.context }) }) },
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
export function onClaudeReply(kind: string, fn: ReplyHandler): void {
  handlers.set(kind, fn);
}

onJobReply((job, id, text) => {
  if (job.lane !== "claude" || !job.kind) return;
  const fn = handlers.get(job.kind);
  return fn ? fn(job, id, text) : "Ứng dụng không biết dùng câu trả lời này.";
});

route("GET", "/api/claude", async () => {
  const s = await claudeReady();
  return { json: { ready: s.ready, ...(s.reason ? { reason: s.reason } : {}) } };
});

// --- explaining a failed job ---

const EXPLAIN_LINES = 60;
const EXPLAIN_CHARS = 4000;

function explainPrompt(job: Job): string {
  const told = job.problems.length ? job.problems.map((p) => `- ${p}`).join("\n") : "(nothing)";
  return [
    "A person who cannot code makes short alphabet videos for small children with a local app: the project in the current folder (a Node server in app/server, the scripts its jobs run in scripts/, the video code in src/). A job in the app's queue failed. Explain it to them.",
    "",
    `Job: ${job.title}`,
    `Step it was at: ${job.step ?? "(not known)"}`,
    "What the app already told them:",
    told,
    `The last lines of the job's log:`,
    "```",
    job.log.slice(-EXPLAIN_LINES).join("\n"),
    "```",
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
