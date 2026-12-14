// The review page's buttons that ask Claude to rewrite the script being edited (a format's assists, from /api/formats):
// the user pastes a text, the server asks Claude in the queue's "claude" lane, and the script Claude gives back comes
// in as unsaved changes through the page's own edit door, so saving, discarding and the preview work as for any edit.
// A result is offered once, also when it came while the user was on another page: the newest one of the script not
// taken yet, as soon as the page can be edited; the server keeps that it was taken (POST /api/jobs/:id/taken).
import { useEffect, useRef, useState } from "react";
import { api, asProblem } from "./api";
import { capital, hasEnded, useClaude, useQueue } from "./data";
import type { Assist, FormatWords } from "./data";
import { Button, Confirm, Problem, Progress } from "./ui";
import { Card, Textarea } from "@/ui";

type Shown = { what: string; next: string; detail?: string };
// the job's result (app/server/scripts.ts): the script it was sent, the script back, the lines that changed in it
type Result = { sent: unknown; script: unknown; changed: number[] };

/** the link to Cài đặt in a line of grey text */
export const SETTINGS_LINK = "font-semibold text-primary-strong underline underline-offset-3 hover:no-underline";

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
  const [asking, setAsking] = useState<{ id: string; r: Result } | null>(null);
  // failed jobs are told of only when they end while the page is open; each job is looked at once
  const mounted = useRef(Date.now());
  const seen = useRef(new Set<string>());
  const current = useRef(script);
  current.current = script;
  const give = useRef(onResult);
  give.current = onResult;

  const jobs = (queue.data?.jobs ?? []).filter((j) => j.kind === "assist" && j.about === about);
  const active = jobs.find((j) => !hasEnded(j.state));

  // the server forgets the result once it is taken (or the user kept their own edits)
  const markTaken = (id: string) => void api.post(`/api/jobs/${encodeURIComponent(id)}/taken`).catch(() => {});

  const take = (id: string, r: Result, late: boolean) => {
    setAsking(null);
    markTaken(id);
    const away = late ? "Claude đã làm xong lúc bạn ở trang khác. " : "";
    if (same(r.script, r.sent)) {
      setNote({ text: `${away}Claude không thấy ${words.line ?? "chỗ"} nào cần đổi.`, whileDirty: false });
      return;
    }
    give.current(r.script, r.changed);
    const where = r.changed.length ? ` ở ${r.changed.length} ${words.line ?? "chỗ"}, đánh dấu "${MARK}"` : "";
    setNote({ text: `${away}Claude đã sửa ${words.short}${where}. Xem lại rồi bấm Lưu, hoặc bấm Bỏ thay đổi để trả về như trước.`, whileDirty: true });
  };

  useEffect(() => {
    // a job that failed while the page was open
    for (const j of jobs) {
      if (j.state !== "failed" || seen.current.has(j.id) || (j.endedAt ?? 0) < mounted.current) continue;
      seen.current.add(j.id);
      setProblem({ what: "Claude chưa làm được việc này.", next: j.problems.join(" ") || "Bấm lại để thử lần nữa." });
    }
    // the newest result of the script, unless it was taken; it waits while the page cannot be edited (a save, a new import)
    if (disabled || asking) return;
    const last = jobs.filter((j) => j.state === "done").sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0];
    const r = last?.result as Result | undefined;
    if (!last || last.taken !== undefined || !r || seen.current.has(last.id)) return;
    seen.current.add(last.id);
    const late = (last.endedAt ?? 0) < mounted.current;
    if (same(current.current, r.sent)) take(last.id, r, late);
    else setAsking({ id: last.id, r });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a job that ends, or the page becoming editable, is what to act on
  }, [queue.data, about, disabled]);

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
        {claude.reason === "login" ? "Claude Code trên máy này chưa đăng nhập" : "Máy này chưa có Claude Code"}: xem cách sửa ở{" "}
        <a className={SETTINGS_LINK} href="#/settings">
          Cài đặt
        </a>
        .
      </>
    ) : null;

  return (
    <Card data-ui className="gap-3.5 px-5 py-4.5">
      {assists.map((a) => (
        <div key={a.id} className="flex flex-col gap-2.5">
          <h2 className="m-0 text-[17px] font-bold">{a.label}</h2>
          {open === a.id ? (
            <label className="flex flex-col gap-1.5">
              <span className="font-bold">{a.inputLabel}</span>
              <Textarea className="resize-y leading-[1.45] field-sizing-fixed" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
            </label>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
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
            <span className="min-w-[200px] flex-1 text-sm text-muted-foreground">
              {a.sends}
              {notReady}
            </span>
          </div>
        </div>
      ))}
      {active ? (
        <div className="flex flex-col gap-2.5">
          <Progress label="Claude đang làm" />
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
            <span className="min-w-[200px] flex-1 text-sm text-muted-foreground" role="status">
              {active.state === "waiting" ? "Đang chờ tới lượt Claude…" : `Claude đang viết… (${active.text?.length ?? 0} ký tự)`}
            </span>
            <Button kind="danger" busy={busy === "cancel"} onClick={() => void cancel()}>
              Huỷ
            </Button>
          </div>
        </div>
      ) : null}
      {note && (dirty || !note.whileDirty) ? <p className="m-0 font-semibold text-success">{note.text}</p> : null}
      {problem ? <Problem {...problem} /> : null}
      <Confirm
        open={asking !== null && !disabled}
        title={`${capital(words.content)} đã được sửa trong lúc chờ. Dùng bản của Claude hay giữ bản đang sửa?`}
        yes="Dùng bản của Claude"
        no="Giữ bản đang sửa"
        onYes={() => asking && take(asking.id, asking.r, false)}
        onNo={() => {
          if (asking) markTaken(asking.id);
          setAsking(null);
        }}
      >
        <p className="m-0">Dùng bản của Claude thì những gì bạn vừa sửa trong lúc chờ sẽ mất.</p>
      </Confirm>
    </Card>
  );
}
