// A Claude job of the app's queue: asks Claude the questions it reads as JSON on stdin, one after
// the other, and gives each answer back as an event for the server to check and use.
//   stdin: { tools: "none" | "read", items: [{ id, label, prompt }] }
//   events (with --json, see ../lib/events.mjs): a step per question (part/parts), Claude's text as it
//   comes ({ t: "text", text }), each answer ({ t: "reply", id, text }), a problem per question that failed.
// It stops at the first question Claude cannot answer for a reason the others share (not installed,
// not logged in, usage limit), and on SIGTERM stops Claude and leaves.
import { askClaude } from "../lib/claude.mjs";
import { emit, say } from "../lib/events.mjs";

const PROBLEM = {
  missing: "Máy này chưa cài Claude Code. Xem dòng Claude Code trong Cài đặt.",
  login: "Claude Code trên máy này chưa đăng nhập. Xem dòng Claude Code trong Cài đặt.",
  limit: "Claude đã hết lượt dùng, tài khoản hết tiền, hoặc mô hình đang chọn trong Claude Code không dùng được. Đợi lượt dùng được làm mới rồi bấm lại; nếu vẫn lỗi, nhờ người cài máy xem mô hình đang chọn.",
};

const stopper = new AbortController();
for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.once(sig, () => stopper.abort());

let input = "";
for await (const chunk of process.stdin) input += chunk;
const { tools, items } = JSON.parse(input);

let answered = 0;
let failed = 0;
for (const [i, item] of items.entries()) {
  if (stopper.signal.aborted) break;
  emit({ t: "step", id: "ask", label: item.label, part: i + 1, parts: items.length });
  const r = await askClaude({ prompt: item.prompt, tools, signal: stopper.signal, onText: (text) => emit({ t: "text", text }) });
  if (r.ok) {
    emit({ t: "reply", id: item.id, text: r.text });
    answered++;
    continue;
  }
  if (stopper.signal.aborted) break;
  failed++;
  say(r.detail);
  emit({ t: "problem", text: PROBLEM[r.reason] ?? `Claude không trả lời được (${item.label}). Bấm lại để thử lần nữa.` });
  if (r.reason !== "failed") break;
}
const ok = !stopper.signal.aborted && answered === items.length;
emit({ t: "done", ok, files: [], failed, skipped: items.length - answered - failed });
process.exit(stopper.signal.aborted ? 1 : 0);
