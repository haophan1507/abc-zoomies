// The small pieces every page is built from.
import { useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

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

export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Xưởng video ABC`;
  }, [title]);
  return (
    <main className="page">
      <div className="page-head">
        <h1>{title}</h1>
        {actions ? <div className="actions">{actions}</div> : null}
      </div>
      {children}
    </main>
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
