// The card under Claude's last message of a change: what Claude changed in the app, and what to do with it. While it
// waits, "Giữ và gửi lên" sends it to everyone (the server checks it, commits and pushes it) and "Bỏ hết" puts every
// file back; then where it got to: being checked, sent, kept on this machine (and why), dropped or undone.
import { useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, Loader2Icon } from "lucide-react";
import { Badge, Button as KitButton, cn } from "@/ui";
import { api, asProblem } from "./api";
import { changePath } from "./data";
import type { Change, ChangeFile } from "./data";
import { Button, Confirm, Problem } from "./ui";

type Shown = { what: string; next: string; detail?: string };

const KIND: Record<ChangeFile["kind"], string> = {
  added: "thêm",
  changed: "sửa",
  removed: "xoá",
};

// "a1b2c3d"
const shortCommit = (c?: string) => (c ? c.slice(0, 7) : "");

export function ChangeCard({
  change,
  ready,
  ask,
}: {
  change: Change;
  ready: boolean;
  ask: (text: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<"keep" | "discard" | "push" | "fix" | null>(
    null,
  );
  const [problem, setProblem] = useState<Shown | null>(null);
  const { state } = change;
  const p = change.problem;
  const n = change.files.length;

  const run = async (what: "keep" | "discard" | "push") => {
    setAsking(false);
    setBusy(what);
    setProblem(null);
    try {
      await api.post(`${changePath(change.id)}/${what}`);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };
  const fix = async () => {
    if (!p) return;
    setBusy("fix");
    await ask(
      `Phần kiểm tra trước khi gửi lên báo lỗi. Sửa giúp cho qua kiểm tra:\n\n${p.text}`,
    );
    setBusy(null);
  };

  // still to be decided: it can be kept (again) or dropped
  const waiting = state === "pending";
  const discard = (
    <Button
      disabled={busy !== null}
      busy={busy === "discard"}
      onClick={() => setAsking(true)}
    >
      Bỏ hết
    </Button>
  );

  return (
    <section
      aria-label="Thay đổi của Claude"
      className={cn(
        "flex max-w-[760px] flex-col gap-3 rounded-lg border px-4.5 py-4",
        waiting || state === "checking"
          ? "border-[#f7cfb4] bg-accent"
          : "border-border bg-card",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="min-w-0 flex-1 font-semibold">
          {change.summary || "Claude đã sửa ứng dụng."}
        </span>
        <StateBadge change={change} />
      </div>
      {n ? (
        <div>
          <KitButton
            variant="link"
            size="inline"
            className="h-7 gap-1 text-[14px]"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? (
              <ChevronDownIcon aria-hidden />
            ) : (
              <ChevronRightIcon aria-hidden />
            )}
            Claude đã sửa {n} file
          </KitButton>
          {open ? (
            <ul className="m-0 mt-1 flex list-none flex-col gap-0.5 p-0 text-[14px]">
              {change.files.map((f) => (
                <li key={f.path} className="flex gap-2" title={f.path}>
                  <span className="w-9 flex-none text-muted-foreground">
                    {KIND[f.kind]}
                  </span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {f.label}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {change.notes?.length ? (
        <ul className="m-0 list-none p-0 text-[14px] text-muted-foreground">
          {change.notes.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      ) : null}

      {state === "pending" && p?.kind === "lint" ? (
        <Problem
          what={p.text}
          next={
            p.fix ??
            "Nhờ Claude sửa cho qua kiểm tra, hoặc bỏ hết thay đổi này."
          }
          action={
            <div className="flex flex-wrap gap-2.5">
              <Button
                kind="primary"
                disabled={!ready || busy !== null}
                busy={busy === "fix"}
                onClick={() => void fix()}
              >
                Nhờ Claude sửa cho qua kiểm tra
              </Button>
              {discard}
            </div>
          }
        />
      ) : state === "pending" && p ? (
        // a secret, or another reason it could not be sent: it stays on the machine, to be fixed or dropped
        <Problem
          what={p.text}
          next={
            p.fix ??
            (p.kind === "secret"
              ? "Nhờ Claude bỏ phần đó, hoặc bỏ hết thay đổi này."
              : "Thử lại, hoặc bỏ hết thay đổi này.")
          }
          action={
            <div className="flex flex-wrap gap-2.5">
              {p.kind === "secret" ? null : (
                <Button
                  kind="primary"
                  disabled={busy !== null}
                  busy={busy === "keep"}
                  onClick={() => void run("keep")}
                >
                  Giữ và gửi lên
                </Button>
              )}
              {discard}
            </div>
          }
        />
      ) : state === "pending" ? (
        <>
          <p className="m-0 text-[14px] text-muted-foreground">
            Xem thử trong trang trước. “Giữ và gửi lên” gửi thay đổi lên GitHub
            của dự án cho mọi người; “Bỏ hết” đưa mọi file về như trước khi nhờ.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button
              kind="primary"
              disabled={busy !== null}
              busy={busy === "keep"}
              onClick={() => void run("keep")}
            >
              Giữ và gửi lên
            </Button>
            {discard}
          </div>
        </>
      ) : state === "checking" ? (
        <div
          className="flex min-h-9 items-center gap-2.5 text-[15px] text-muted-foreground"
          role="status"
        >
          <Loader2Icon
            className="size-4 flex-none motion-safe:animate-spin"
            aria-hidden
          />
          Đang kiểm tra và gửi lên…
        </div>
      ) : state === "local" ? (
        <Problem
          what={p?.text ?? "Chưa gửi lên được."}
          next={
            p?.fix ??
            "Thay đổi đã được giữ trên máy này. Thử gửi lại khi có mạng."
          }
          action={
            <Button
              kind="primary"
              disabled={busy !== null}
              busy={busy === "push"}
              onClick={() => void run("push")}
            >
              Thử gửi lại
            </Button>
          }
        />
      ) : state === "pushed" ? (
        <p className="m-0 text-[14px] text-muted-foreground">
          Đã gửi lên cho mọi người. Muốn bỏ thì bấm “Hoàn tác” ở{" "}
          <a className="font-semibold text-primary-strong" href="#/settings">
            Cài đặt
          </a>
          .
        </p>
      ) : state === "discarded" ? (
        <p className="m-0 text-[14px] text-muted-foreground">
          Đã bỏ hết: các file đã trở về như trước khi nhờ.
        </p>
      ) : state === "undone" ? (
        <p className="m-0 text-[14px] text-muted-foreground">
          Đã hoàn tác: thay đổi này không còn trong ứng dụng.
        </p>
      ) : null}
      {problem ? <Problem {...problem} /> : null}

      <Confirm
        open={asking}
        title="Bỏ hết thay đổi này?"
        yes="Bỏ hết"
        onYes={() => void run("discard")}
        onNo={() => setAsking(false)}
      >
        <p className="m-0">
          {n ? `${n} file Claude đã sửa` : "Các file Claude đã sửa"} sẽ trở về
          như trước khi nhờ; file Claude mới thêm sẽ bị xoá. Không lấy lại được.
        </p>
      </Confirm>
    </section>
  );
}

// The change's state in two words (and its commit once it is sent).
export function StateBadge({ change }: { change: Change }) {
  switch (change.state) {
    case "pending":
      return change.problem ? (
        <Badge variant="destructive">chưa gửi được</Badge>
      ) : (
        <Badge variant="accent">chờ bạn quyết</Badge>
      );
    case "checking":
      return <Badge variant="accent">đang gửi lên</Badge>;
    case "pushed":
      return (
        <Badge variant="success">
          Đã gửi lên
          {change.commit ? (
            <span className="font-mono font-normal">
              {" "}
              · {shortCommit(change.commit)}
            </span>
          ) : null}
        </Badge>
      );
    case "local":
      return <Badge variant="destructive">chưa gửi lên được</Badge>;
    case "discarded":
      return <Badge variant="muted">đã bỏ</Badge>;
    case "undone":
      return <Badge variant="muted">đã hoàn tác</Badge>;
  }
}
