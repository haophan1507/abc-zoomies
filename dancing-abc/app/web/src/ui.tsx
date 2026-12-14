// The small pieces every page is built from.
import { useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { asProblem } from "./api";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: "primary" | "plain" | "danger";
  // Shows a spinner and blocks clicks while an action runs.
  busy?: boolean;
};

export function Button({ kind = "plain", busy = false, className, disabled, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} className={`btn btn-${kind} ${className ?? ""}`} disabled={disabled || busy} aria-busy={busy || undefined}>
      {busy ? <span className="spinner" aria-hidden /> : null}
      {children}
    </button>
  );
}

// pct is 0..1; without it the bar runs with no figure.
export function Progress({ pct, label }: { pct?: number; label?: string }) {
  const known = typeof pct === "number" && Number.isFinite(pct);
  const value = known ? Math.min(1, Math.max(0, pct)) : 0;
  return (
    <div
      className={`progress ${known ? "" : "progress-indeterminate"}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known ? Math.round(value * 100) : undefined}
    >
      <div className="progress-bar" style={known ? { width: `${value * 100}%` } : undefined} />
    </div>
  );
}

// "chi tiết": a log or error text, hidden until asked for.
export function Details({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="btn btn-link" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "ẩn chi tiết" : "chi tiết"}
      </button>
      {open ? <pre className="log">{text}</pre> : null}
    </div>
  );
}

// Every problem shown to the user: what happened, and what to do next.
export function Problem({ what, next, detail, action }: { what: string; next: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="problem" role="alert">
      <span className="problem-icon" aria-hidden>
        !
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="problem-what">{what}</div>
        <p className="problem-next">{next}</p>
        {action || detail ? (
          <div className="problem-tools">
            {action}
            {detail ? <Details text={detail} /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// rename = the title can be changed in place: label = the box's name ("Tên bài"), save = sends the new one
// (a refusal is shown under the box, in the server's words).
export type Rename = { label: string; save: (name: string) => Promise<unknown> };

export function Page({ title, actions, rename, children }: { title: string; actions?: ReactNode; rename?: Rename; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Xưởng video ABC`;
  }, [title]);
  return (
    <main className="page">
      <div className="page-head">
        {rename ? <TitleEdit title={title} rename={rename} /> : <h1>{title}</h1>}
        {actions ? <div className="actions">{actions}</div> : null}
      </div>
      {children}
    </main>
  );
}

// The title with "Đổi tên" beside it; Enter or Lưu sends the new name, Esc or Huỷ leaves it as it was.
const NAME_CHARS = 60;
function TitleEdit({ title, rename }: { title: string; rename: Rename }) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const edit = useRef<HTMLButtonElement>(null);
  // the focus goes back to "Đổi tên" once the box closes
  const editing = useRef(false);
  useEffect(() => {
    if (text === null && editing.current) edit.current?.focus();
    editing.current = text !== null;
  }, [text]);
  const close = () => {
    setText(null);
    setRefused(null);
  };
  const save = async () => {
    if (text === null) return;
    const name = text.trim();
    if (name === title) return close();
    setBusy(true);
    try {
      await rename.save(name);
      close();
    } catch (e) {
      const p = asProblem(e);
      setRefused(`${p.what} ${p.next}`);
    } finally {
      setBusy(false);
    }
  };
  if (text === null) {
    return (
      <div className="title-edit">
        <h1>{title}</h1>
        <button ref={edit} type="button" className="btn btn-link title-rename" onClick={() => setText(title)}>
          Đổi tên
        </button>
      </div>
    );
  }
  return (
    <div className="title-edit">
      <form
        className="title-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <input
          className="text title-input"
          aria-label={rename.label}
          value={text}
          maxLength={NAME_CHARS + 20}
          autoFocus
          disabled={busy}
          onChange={(e) => {
            setText(e.target.value);
            setRefused(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
        />
        <Button kind="primary" type="submit" busy={busy}>
          Lưu
        </Button>
        <Button disabled={busy} onClick={close}>
          Huỷ
        </Button>
      </form>
      {refused ? (
        <p className="title-refused" role="alert">
          {refused}
        </p>
      ) : null}
    </div>
  );
}

// Asks once more before something that cannot be undone. Shown while `open` is true.
export function Confirm({
  open,
  title,
  children,
  yes,
  no = "Thôi",
  onYes,
  onNo,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  yes: string;
  no?: string;
  onYes: () => void;
  onNo: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dialog" onCancel={onNo}>
      <h2>{title}</h2>
      {children}
      <div className="dialog-actions">
        <Button onClick={onNo} autoFocus>
          {no}
        </Button>
        <Button kind="danger" className="btn-solid" onClick={onYes}>
          {yes}
        </Button>
      </div>
    </dialog>
  );
}
