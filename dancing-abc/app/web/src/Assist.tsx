// The review page's buttons that ask Claude to rewrite the script being edited (a format's assists, from /api/formats):
// the user pastes a text, the server asks Claude in the queue's "claude" lane, and the script Claude gives back comes
// in as unsaved changes through the page's own edit door, so saving, discarding and the preview work as for any edit.
import { useEffect, useRef, useState } from "react";
import { api, asProblem } from "./api";
import { capital, hasEnded, useClaude, useQueue } from "./data";
import type { Assist, FormatWords } from "./data";
import { Button, Confirm, Problem, Progress } from "./ui";

type Shown = { what: string; next: string; detail?: string };
// the job's result (app/server/scripts.ts): the script it was sent, the script back, the lines that changed in it
type Result = { sent: unknown; script: unknown; changed: number[] };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** the tag on what an assist changed, until it is saved or discarded */
export const MARK = "Claude đã sửa";

/** "Khớp lại lời" -> "khớp lại lời", to follow "Nhờ Claude" */
const lower = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

export function Assists({
  assists,
  path,
  about,
  script,
  words,
  dirty,
  disabled,
  onResult,
}: {
  assists: Assist[];
  /** the script's API path (/api/scripts/<format>/<id>) */
  path: string;
  /** "<format>/<id>": how the server names the script's assist jobs */
  about: string;
  /** the script as the page has it now, unsaved edits and all */
  script: unknown;
  words: FormatWords;
  /** the script has unsaved changes */
  dirty: boolean;
  disabled: boolean;
  onResult: (script: unknown, changed: number[]) => void;
}) {
  const claude = useClaude();
  const queue = useQueue();
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  // whileDirty = said of changes not saved yet: gone once they are saved or discarded
  const [note, setNote] = useState<{ text: string; whileDirty: boolean } | null>(null);
  // a result that came while the script was edited: the user chooses
  const [asking, setAsking] = useState<Result | null>(null);
  // only jobs that end while the page is open are taken; each once
  const mounted = useRef(Date.now());
  const taken = useRef(new Set<string>());
  const current = useRef(script);
  current.current = script;
  const give = useRef(onResult);
  give.current = onResult;

  const jobs = (queue.data?.jobs ?? []).filter((j) => j.kind === "assist" && j.about === about);
  const active = jobs.find((j) => !hasEnded(j.state));

  const take = (r: Result) => {
    setAsking(null);
    if (same(r.script, r.sent)) {
      setNote({ text: `Claude không thấy ${words.line ?? "chỗ"} nào cần đổi.`, whileDirty: false });
      return;
    }
    give.current(r.script, r.changed);
    const where = r.changed.length ? ` ở ${r.changed.length} ${words.line ?? "chỗ"}, đánh dấu "${MARK}"` : "";
    setNote({ text: `Claude đã sửa ${words.short}${where}. Xem lại rồi bấm Lưu, hoặc bấm Bỏ thay đổi để trả về như trước.`, whileDirty: true });
  };

  useEffect(() => {
    for (const j of queue.data?.jobs ?? []) {
      if (j.kind !== "assist" || j.about !== about || !hasEnded(j.state) || taken.current.has(j.id)) continue;
      if ((j.endedAt ?? 0) < mounted.current) continue;
      taken.current.add(j.id);
      const r = j.result as Result | undefined;
      if (j.state === "done" && r) {
        if (same(current.current, r.sent)) take(r);
        else setAsking(r);
      } else if (j.state === "failed") {
        setProblem({ what: "Claude chưa làm được việc này.", next: j.problems.join(" ") || "Bấm lại để thử lần nữa." });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a job that ends is the only thing to act on
  }, [queue.data, about]);

  const send = async (id: string) => {
    setBusy(id);
    setProblem(null);
    setNote(null);
    try {
      await api.post(`${path}/assist/${encodeURIComponent(id)}`, { input: text, script });
      setOpen(null);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };
  const cancel = async () => {
    if (!active) return;
    setBusy("cancel");
    try {
      await api.post(`/api/jobs/${encodeURIComponent(active.id)}/cancel`);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };

  if (!assists.length) return null;
  const ready = claude?.ready === true;
  const notReady =
    claude && !ready ? (
      <>
        {" "}
        {claude.reason === "login" ? "Claude Code trên máy này chưa đăng nhập" : "Máy này chưa có Claude Code"}: xem cách sửa ở <a href="#/settings">Cài đặt</a>.
      </>
    ) : null;

  return (
    <div className="card side-card assist">
      {assists.map((a) => (
        <div key={a.id} className="assist-one">
          <h2 className="side-title">{a.label}</h2>
          {open === a.id ? (
            <label className="field">
              <span className="field-label">{a.inputLabel}</span>
              <textarea className="text pasted" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
            </label>
          ) : null}
          <div className="explain-ask">
            {open === a.id ? (
              <>
                <Button kind="primary" busy={busy === a.id} disabled={!ready || disabled || !text.trim()} onClick={() => void send(a.id)}>
                  Nhờ Claude {lower(a.label)}
                </Button>
                <Button onClick={() => setOpen(null)}>Thôi</Button>
              </>
            ) : (
              <Button
                disabled={!ready || disabled || Boolean(active)}
                onClick={() => {
                  setOpen(a.id);
                  setNote(null);
                  setProblem(null);
                }}
              >
                {a.label}
              </Button>
            )}
            <span className="explain-note">
              {a.sends}
              {notReady}
            </span>
          </div>
        </div>
      ))}
      {active ? (
        <div className="assist-running">
          <Progress label="Claude đang làm" />
          <div className="explain-ask">
            <span className="explain-note">
              {active.state === "waiting" ? "Đang chờ tới lượt Claude…" : `Claude đang viết… (${active.text?.length ?? 0} ký tự)`}
            </span>
            <Button kind="danger" busy={busy === "cancel"} onClick={() => void cancel()}>
              Huỷ
            </Button>
          </div>
        </div>
      ) : null}
      {note && (dirty || !note.whileDirty) ? (
        <p className="note-ok" style={{ margin: 0 }}>
          {note.text}
        </p>
      ) : null}
      {problem ? <Problem {...problem} /> : null}
      <Confirm
        open={asking !== null}
        title={`${capital(words.content)} đã được sửa trong lúc chờ. Dùng bản của Claude hay giữ bản đang sửa?`}
        yes="Dùng bản của Claude"
        no="Giữ bản đang sửa"
        onYes={() => asking && take(asking)}
        onNo={() => setAsking(null)}
      >
        <p style={{ margin: 0 }}>Dùng bản của Claude thì những gì bạn vừa sửa trong lúc chờ sẽ mất.</p>
      </Confirm>
    </div>
  );
}
