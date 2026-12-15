// The way out when the page breaks: around the whole page (main.tsx), and in its place when the page's code cannot
// even be loaded. While a change of Claude waits for a decision it is the likely cause: "Bỏ thay đổi của Claude" puts
// every file back (the server's discard route), then the page is opened again. Claude may not change this file nor
// main.tsx (scripts/lib/claude.mjs FORBIDDEN), and nothing here comes from the rest of the page's code (not its kit,
// not api.ts, not its styles): only React and the server.
import { Component, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

type Pending = { id: string; summary: string; state: string } | null;

export class RescueBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  render() {
    return this.state.error ? <Rescue error={this.state.error} /> : this.props.children;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The server answers again (it may restart after a change of its own code was dropped), then the page opens again.
async function reopen(): Promise<void> {
  for (let i = 0; i < 120; i++) {
    await sleep(1000);
    try {
      const r = await fetch("/api/changes/pending", { cache: "no-store" });
      if (r.ok && (await r.json()) === null) break;
    } catch {
      // restarting
    }
  }
  location.reload();
}

const box: CSSProperties = {
  maxWidth: 560,
  margin: "12vh auto",
  padding: "28px 32px",
  border: "1px solid #ebe0d2",
  borderRadius: 12,
  background: "#ffffff",
  font: "17px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif",
  color: "#1f2937",
};
const button: CSSProperties = {
  font: "inherit",
  fontWeight: 600,
  padding: "10px 18px",
  borderRadius: 10,
  border: "none",
  background: "#c2410c",
  color: "white",
  cursor: "pointer",
};

export function Rescue({ error }: { error: unknown }) {
  const [pending, setPending] = useState<Pending | undefined>(undefined);
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");
  // asked again for a while: the page may break while Claude is still at work, before its change is noted
  useEffect(() => {
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const look = () =>
      fetch("/api/changes/pending", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<Pending>) : null))
        .catch(() => null)
        .then((p) => {
          setPending(p);
          if (p?.state !== "pending" && ++tries < 60) timer = setTimeout(look, 3000);
        });
    void look();
    return () => clearTimeout(timer);
  }, []);

  const discard = async () => {
    if (!pending) return;
    setState("working");
    try {
      const s = await fetch("/api/session", { cache: "no-store" });
      const { token } = (await s.json()) as { token: string };
      const r = await fetch(`/api/changes/${encodeURIComponent(pending.id)}/discard`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-app-token": token },
        body: "{}",
      });
      if (!r.ok) throw new Error(String(r.status));
      await reopen();
    } catch {
      setState("failed");
    }
  };

  const claude = pending?.state === "pending";
  return (
    <div style={box} role="alert">
      <h1 style={{ fontSize: 22, margin: "0 0 10px" }}>{claude ? "Trang bị lỗi sau thay đổi của Claude" : "Trang bị lỗi"}</h1>
      {claude ? (
        <>
          <p style={{ margin: "0 0 8px" }}>
            Thay đổi Claude vừa làm (“{pending.summary}”) còn chờ bạn quyết và có lẽ đã làm trang hỏng. Bỏ nó đi thì mọi file trở về như
            trước khi nhờ, rồi trang mở lại.
          </p>
          <p style={{ margin: "0 0 18px" }}>
            <button type="button" style={button} disabled={state === "working"} onClick={() => void discard()}>
              {state === "working" ? "Đang bỏ…" : "Bỏ thay đổi của Claude"}
            </button>
          </p>
          {state === "failed" ? <p style={{ margin: "0 0 8px" }}>Chưa bỏ được. Đóng cửa sổ ứng dụng rồi mở lại; nếu vẫn lỗi, nhờ người phụ trách dự án.</p> : null}
        </>
      ) : pending === undefined ? null : (
        <p style={{ margin: "0 0 18px" }}>
          <button type="button" style={button} onClick={() => location.reload()}>
            Tải lại trang
          </button>
        </p>
      )}
      <details style={{ fontSize: 14, color: "#566070" }}>
        <summary>chi tiết</summary>
        <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error)}</pre>
      </details>
    </div>
  );
}
