// Cài đặt: what this machine has installed, the render thread count, disk used by videos, the
// app's version and update, and Remotion Studio. Written for the project owner.
import { useEffect, useState } from "react";
import { api, asProblem } from "../api";
import { Button, Confirm, Page, Problem } from "../ui";

type CheckId = "node" | "ffmpeg" | "git" | "claude" | "youtube";
type Check = { id: CheckId; ok: boolean; found?: string; fix: { mac: string; windows: string } };
type Machine = { concurrency: number; default: number; cores: number };
type Size = { count: number; bytes: number };
export type System = {
  checks: Check[];
  machine: Machine;
  disk: { drafts: Size; finals: Size };
  // code = files of code changed on this machine; merging = a merge left unfinished (app/server/changes.ts)
  version: { commit: string; date: string; code: number; merging: boolean };
};
type Shown = { what: string; next: string; detail?: string };

// The checks take a few seconds (they start programs). The app asks once as it opens; the
// Settings page reuses that answer if it is fresh instead of asking again.
let last: { at: number; p: Promise<System> } | null = null;
export function loadSystem(fresh = false): Promise<System> {
  if (fresh || !last || Date.now() - last.at > 10_000) {
    const p = api.get<System>("/api/system");
    last = { at: Date.now(), p };
    p.catch(() => {
      if (last?.p === p) last = null;
    });
  }
  return last.p;
}

const CHECKS: Record<CheckId, { name: string; role: string }> = {
  node: { name: "Node.js", role: "chạy ứng dụng" },
  ffmpeg: { name: "ffmpeg", role: "ghép hình và tiếng thành video" },
  git: { name: "git", role: "cập nhật ứng dụng" },
  claude: { name: "Claude Code", role: "đã cài và đã đăng nhập, để nhờ Claude trong trang" },
  youtube: { name: "YouTube", role: "đăng video lên kênh (bước sau)" },
};

const windows = navigator.userAgent.includes("Windows");

const LEVELS = [
  { n: 2, name: "Máy yếu" },
  { n: 4, name: "Vừa" },
  { n: 6, name: "Mạnh" },
];

function bytes(n: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString("vi-VN", { maximumFractionDigits: i >= 3 ? 1 : 0 })} ${units[i]}`;
}

function Checks({ sys, checking, onRecheck }: { sys?: System; checking: boolean; onRecheck: () => void }) {
  const ids: CheckId[] = ["node", "ffmpeg", "git", "claude", "youtube"];
  return (
    <section className="card">
      <div className="card-head">
        <h2>Máy này đã có đủ chưa</h2>
        <div className="actions">
          <Button onClick={onRecheck} busy={checking}>
            Kiểm tra lại
          </Button>
        </div>
      </div>
      <p className="hint">Dấu xanh là đã có. Dòng đỏ ghi cách sửa trên {windows ? "Windows" : "macOS"}.</p>
      <ul className="checks">
        {ids.map((id) => {
          const c = sys?.checks.find((x) => x.id === id);
          const state = !c || checking ? "wait" : c.ok ? "ok" : "bad";
          return (
            <li key={id} className="check">
              <span className={`mark mark-${state}`} aria-label={state === "ok" ? "đã có" : state === "bad" ? "chưa có" : "đang kiểm"}>
                {state === "ok" ? "✓" : state === "bad" ? "✕" : "…"}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div>
                  <span className="check-name">{CHECKS[id].name}</span> <span className="check-found">· {CHECKS[id].role}</span>
                </div>
                {c?.found ? <div className="check-found">{c.found}</div> : null}
                {c && !c.ok && !checking ? (
                  <div className="check-fix">{windows ? c.fix.windows : c.fix.mac}</div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Threads({ machine }: { machine: Machine }) {
  const [saved, setSaved] = useState(machine.concurrency);
  const [typed, setTyped] = useState(String(machine.concurrency));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);

  const save = async (n: number) => {
    setBusy(true);
    setProblem(null);
    setNote(null);
    try {
      const m = await api.put<Machine>("/api/system/machine", { concurrency: n });
      setSaved(m.concurrency);
      setTyped(String(m.concurrency));
      setNote("Đã lưu. Lần render sau sẽ dùng số này.");
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };

  const n = Number(typed);
  const valid = Number.isInteger(n) && n >= 1 && n <= 16;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Số luồng render</h2>
      </div>
      <p className="hint">
        Nhiều luồng thì render nhanh hơn nhưng máy nóng và chậm hơn trong lúc chờ. Máy này có {machine.cores} nhân; nên dùng {machine.default}.
      </p>
      <div className="choices">
        {LEVELS.map((l) => (
          <button key={l.n} type="button" className="choice" aria-pressed={saved === l.n} disabled={busy} onClick={() => save(l.n)}>
            <span className="choice-name">{l.name}</span>
            <span className="choice-sub">{l.n} luồng</span>
          </button>
        ))}
      </div>
      <div className="row">
        <label htmlFor="threads">Hoặc gõ số luồng (1–16):</label>
        <input
          id="threads"
          className="number"
          type="number"
          min={1}
          max={16}
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setNote(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && valid && n !== saved) void save(n);
          }}
        />
        {n !== saved ? (
          <Button kind="primary" busy={busy} disabled={!valid} onClick={() => save(n)}>
            Lưu
          </Button>
        ) : null}
        {note ? <span className="saved">{note}</span> : null}
      </div>
      {problem ? (
        <div style={{ marginTop: 16 }}>
          <Problem {...problem} />
        </div>
      ) : null}
    </section>
  );
}

function Disk({ disk, onChanged }: { disk: System["disk"]; onChanged: () => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);

  const remove = async () => {
    setAsking(false);
    setBusy(true);
    setProblem(null);
    try {
      const r = await api.post<Size>("/api/system/delete-drafts");
      setNote(r.count ? `Đã xoá ${r.count} bản nháp, máy có thêm ${bytes(r.bytes)} trống.` : "Không xoá được bản nháp nào: có thể chúng đang được mở để xem.");
      onChanged();
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <div className="card-head">
        <h2>Dung lượng video</h2>
      </div>
      <div className="figures">
        <div>
          <div className="figure-value">{bytes(disk.drafts.bytes)}</div>
          <div className="figure-label">{disk.drafts.count} bản nháp</div>
        </div>
        <div>
          <div className="figure-value">{bytes(disk.finals.bytes)}</div>
          <div className="figure-label">{disk.finals.count} bản đẹp (1080p)</div>
        </div>
      </div>
      <Button kind="danger" busy={busy} disabled={disk.drafts.count === 0} onClick={() => setAsking(true)}>
        Xoá bản nháp
      </Button>
      {note ? <div className="note note-ok">{note}</div> : null}
      {problem ? (
        <div style={{ marginTop: 16 }}>
          <Problem {...problem} />
        </div>
      ) : null}
      <Confirm open={asking} title={`Xoá ${disk.drafts.count} bản nháp?`} yes="Xoá bản nháp" onYes={remove} onNo={() => setAsking(false)}>
        <p style={{ margin: 0 }}>
          Máy sẽ có thêm {bytes(disk.drafts.bytes)} trống. Bản đẹp không bị đụng tới. Bản nháp đã xoá không lấy lại được, muốn xem lại thì phải render lại.
        </p>
      </Confirm>
    </section>
  );
}

type Ask = { count: number; names: string[]; merging: boolean };

// "a.ts, b.tsx và 3 file khác"
const fileList = (a: Ask) => `${a.names.join(", ")}${a.count > a.names.length ? ` và ${a.count - a.names.length} file khác` : ""}`;

function Version({ version }: { version: System["version"] }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);

  // discard = the user agreed to drop the code changed on this machine (the server keeps a patch of it first)
  const update = async (discard: boolean) => {
    setAsk(null);
    setBusy(true);
    setNote(null);
    setNotes([]);
    setProblem(null);
    try {
      const r = await api.post<{ changed?: boolean; notes?: string[]; ask?: Ask }>("/api/system/update", { discard });
      if (r.ask) {
        setAsk(r.ask);
        return;
      }
      setNote(
        r.changed ? "Đã tải bản mới. Tắt ứng dụng rồi bấm đúp lại file mở ứng dụng để dùng bản mới." : "Ứng dụng đang là bản mới nhất.",
      );
      setNotes(r.notes ?? []);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };

  const date = version.date ? new Date(version.date).toLocaleDateString("vi-VN", { day: "numeric", month: "long", year: "numeric" }) : "";
  return (
    <section className="card">
      <div className="card-head">
        <h2>Phiên bản</h2>
      </div>
      <p className="hint">
        Bản <code>{version.commit || "?"}</code>
        {date ? `, ngày ${date}` : ""}.
        {version.merging
          ? " Mã trên máy này đang dở một lần gộp bản chưa xong."
          : version.code
            ? ` Có ${version.code} file mã đã bị sửa trên máy này.`
            : ""}
      </p>
      <Button kind="primary" busy={busy} onClick={() => update(false)}>
        {busy ? "Đang cập nhật…" : "Cập nhật ứng dụng"}
      </Button>
      {note ? <div className="note note-ok">{note}</div> : null}
      {notes.map((n) => (
        <div key={n} className="note">
          {n}
        </div>
      ))}
      {problem ? (
        <div style={{ marginTop: 16 }}>
          <Problem {...problem} />
        </div>
      ) : null}
      <Confirm
        open={ask !== null}
        title={ask?.merging ? "Bỏ lần gộp dở đó và cập nhật?" : "Bỏ các sửa đổi đó và cập nhật?"}
        yes="Bỏ sửa đổi và cập nhật"
        onYes={() => void update(true)}
        onNo={() => setAsk(null)}
      >
        {ask ? (
          <p style={{ margin: 0 }}>
            {ask.merging
              ? `Mã trên máy này đang dở một lần gộp bản chưa xong${ask.count ? ` (${ask.count} file: ${fileList(ask)})` : ""}. `
              : `Có ${ask.count} file mã đã bị sửa trên máy này: ${fileList(ask)}. `}
            Các sửa đổi đó sẽ được cất lại trên máy trước khi bỏ, nên vẫn lấy lại được.
          </p>
        ) : null}
      </Confirm>
    </section>
  );
}

function Studio() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);

  const start = async () => {
    setBusy(true);
    setNote(null);
    setProblem(null);
    try {
      const r = await api.post<{ started: boolean }>("/api/system/studio");
      setNote(r.started ? "Studio đang mở, nó sẽ hiện trong một thẻ mới của trình duyệt." : "Studio đã đang chạy rồi.");
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <div className="card-head">
        <h2>Remotion Studio</h2>
      </div>
      <p className="hint">Dành cho người biết code: xem và chỉnh các cảnh ngay trong mã nguồn.</p>
      <Button busy={busy} onClick={start}>
        Mở Remotion Studio
      </Button>
      {note ? <div className="note">{note}</div> : null}
      {problem ? (
        <div style={{ marginTop: 16 }}>
          <Problem {...problem} />
        </div>
      ) : null}
    </section>
  );
}

export function Settings() {
  const [sys, setSys] = useState<System>();
  const [checking, setChecking] = useState(true);
  const [problem, setProblem] = useState<Shown | null>(null);

  const load = (fresh: boolean) => {
    setChecking(true);
    setProblem(null);
    loadSystem(fresh).then(
      (s) => {
        setSys(s);
        setChecking(false);
      },
      (e: unknown) => {
        setProblem(asProblem(e));
        setChecking(false);
      },
    );
  };

  useEffect(() => load(false), []);

  return (
    <Page title="Cài đặt">
      {problem ? <Problem {...problem} action={<Button onClick={() => load(true)}>Thử lại</Button>} /> : null}
      <Checks sys={sys} checking={checking} onRecheck={() => load(true)} />
      {sys ? (
        <>
          <Threads key={sys.machine.concurrency} machine={sys.machine} />
          <div className="grid-2">
            <Disk disk={sys.disk} onChanged={() => load(true)} />
            <Version version={sys.version} />
          </div>
          <Studio />
        </>
      ) : null}
    </Page>
  );
}
