// A Claude job of the app's queue: asks Claude the questions it reads as JSON on stdin, one after
// the other, and gives each answer back as an event for the server to check and use.
//   stdin: { tools: "none" | "read" | "edit", session?: { id, resume, fresh }, items: [{ id, label, prompt, fallback? }] }
//   "edit" (a chat turn, one item): Claude's session `id` is started (resume false) or taken up again (resume true);
//   when it cannot be taken up again, a new session (`fresh`) is started with the item's `fallback` question (the one
//   with the chat so far pasted in), and a { t: "session", id } event says so.
//   events (with --json, see ../lib/events.mjs): a step per question (part/parts), Claude's text as it
//   comes ({ t: "text", text }), each tool Claude uses ({ t: "tool", name, input }), each answer
//   ({ t: "reply", id, text }), a problem per question that failed (with askClaude's `reason`); "edit" also: each tool
//   use Claude Code refused ({ t: "denied", name, input }) and a turn stopped at its limit ({ t: "stopped", why }).
// It stops at the first question Claude cannot answer for a reason the others share (not installed,
// not logged in, usage limit), and on SIGTERM stops Claude and leaves.
import { askClaude, CLAUDE_PROBLEMS } from "../lib/claude.mjs";
import { emit, say } from "../lib/events.mjs";

const PROBLEM = Object.fromEntries(Object.entries(CLAUDE_PROBLEMS).map(([reason, p]) => [reason, `${p.text} ${p.fix}`]));

const stopper = new AbortController();
for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.once(sig, () => stopper.abort());

let input = "";
for await (const chunk of process.stdin) input += chunk;
const { tools, session, items } = JSON.parse(input);

const ask = (prompt, s) =>
  askClaude({
    prompt,
    tools,
    session: s,
    signal: stopper.signal,
    onText: (text) => emit({ t: "text", text }),
    onTool: ({ name, input }) => emit({ t: "tool", name, input }),
  });

let answered = 0;
let failed = 0;
for (const [i, item] of items.entries()) {
  if (stopper.signal.aborted) break;
  emit({ t: "step", id: "ask", label: item.label, part: i + 1, parts: items.length });
  const s = tools === "edit" && session ? { id: session.id, resume: Boolean(session.resume) } : undefined;
  let r = await ask(item.prompt, s);
  if (!r.ok && r.reason === "nosession" && session?.fresh && item.fallback && !stopper.signal.aborted) {
    say(r.detail);
    emit({ t: "session", id: session.fresh });
    r = await ask(item.fallback, { id: session.fresh, resume: false });
  }
  for (const d of r.denied ?? []) emit({ t: "denied", name: d.name, input: d.input });
  if (r.ok) {
    emit({ t: "reply", id: item.id, text: r.text });
    answered++;
    continue;
  }
  if (stopper.signal.aborted) break;
  if (r.stopped) {
    // what Claude did so far stays, for the person to keep or drop
    say(r.detail);
    emit({ t: "stopped", why: r.stopped });
    continue;
  }
  failed++;
  say(r.detail);
  emit({ t: "problem", reason: r.reason, text: PROBLEM[r.reason] ?? `Claude không trả lời được (${item.label}). Bấm lại để thử lần nữa.` });
  if (r.reason !== "failed") break;
}
// a turn stopped at its limit is not a failure: what Claude did is there to keep or drop
const ok = !stopper.signal.aborted && failed === 0;
emit({ t: "done", ok, files: [], failed, skipped: items.length - answered - failed });
process.exit(stopper.signal.aborted ? 1 : 0);
