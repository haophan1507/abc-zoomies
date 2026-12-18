// Cài đặt: what this machine has installed, the YouTube channel (YoutubeSettings.tsx), the render thread count, disk used by videos, the
// app's version and update, the changes Claude made to the app (each can be undone), and Remotion Studio.
// Written for the project owner.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ChoiceTile, ChoiceTileHint, ChoiceTileTitle, cn, Input, Label, Note, Section, Skeleton } from "@/ui";
import { api, asProblem } from "../api";
import { StateBadge } from "../ChangeCard";
import { changePath, chatHash, timeText, useChanges } from "../data";
import type { Change } from "../data";
import { say } from "../notify";
import { Button, Confirm, Page, Problem } from "../ui";
import { LedgerSettings } from "../LedgerSettings";
import { YoutubeSettings } from "../YoutubeSettings";

type CheckId = "node" | "ffmpeg" | "git" | "claude";
type Check = { id: CheckId; ok: boolean; found?: string; fix: { mac: string; windows: string } };
type Machine = { concurrency: number; default: number; cores: number };
type Size = { count: number; bytes: number };
export type System = {
  checks: Check[];
  machine: Machine;
  disk: { drafts: Size; finals: Size };
  // code = files of code changed on this machine; merging = a merge left unfinished (app/server/changes.ts);
  // notes = what the last updates had to say, kept until read (app/server/update.ts)
  version: { commit: string; date: string; code: number; merging: boolean; notes: string[] };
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

// the grey text under a part's title
function Hint({ children }: { children: ReactNode }) {
  return <p className="m-0 max-w-prose text-muted-foreground">{children}</p>;
}

const MARK = {
  ok: "bg-success-soft text-success",
  bad: "bg-destructive-soft text-destructive",
  wait: "bg-muted text-muted-foreground",
};

function Checks({ sys, checking, onRecheck }: { sys?: System; checking: boolean; onRecheck: () => void }) {
  const ids: CheckId[] = ["node", "ffmpeg", "git", "claude"];
  return (
    <Section
      title="Máy này đã có đủ chưa"
      action={
        <Button onClick={onRecheck} busy={checking}>
          Kiểm tra lại
        </Button>
      }
    >
      <Hint>Dấu xanh là đã có. Dòng đỏ ghi cách sửa trên {windows ? "Windows" : "macOS"}.</Hint>
      <ul className="m-0 list-none divide-y divide-border p-0">
        {ids.map((id) => {
          const c = sys?.checks.find((x) => x.id === id);
          const state = !c || checking ? "wait" : c.ok ? "ok" : "bad";
          return (
            <li key={id} className="flex gap-4 py-4 first:pt-1 last:pb-0">
              <span
                className={cn("grid size-8 flex-none place-items-center rounded-md text-base font-semibold", MARK[state])}
                aria-label={state === "ok" ? "đã có" : state === "bad" ? "chưa có" : "đang kiểm"}
              >
                {state === "ok" ? "✓" : state === "bad" ? "✕" : "…"}
              </span>
              <div className="min-w-0 flex-1">
                <div>
                  <span className="font-semibold">{CHECKS[id].name}</span> <span className="text-sm text-muted-foreground">· {CHECKS[id].role}</span>
                </div>
                {c?.found ? <div className="text-sm break-words text-muted-foreground">{c.found}</div> : null}
                {c && !c.ok && !checking ? (
                  <div className="mt-1.5 max-w-[78ch] rounded-md bg-muted px-3 py-2.5">{windows ? c.fix.windows : c.fix.mac}</div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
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
    <Section title="Số luồng render">
      <Hint>
        Nhiều luồng thì render nhanh hơn nhưng máy nóng và chậm hơn trong lúc chờ. Máy này có {machine.cores} nhân; nên dùng {machine.default}.
      </Hint>
      <div className="grid grid-cols-3 gap-3">
        {LEVELS.map((l) => (
          <ChoiceTile key={l.n} className="min-h-18" pressed={saved === l.n} busy={busy} onClick={() => save(l.n)}>
            <ChoiceTileTitle>{l.name}</ChoiceTileTitle>
            <ChoiceTileHint>{l.n} luồng</ChoiceTileHint>
          </ChoiceTile>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor="threads" className="font-normal">
          Hoặc gõ số luồng (1–16):
        </Label>
        <Input
          id="threads"
          className="w-24 text-center font-semibold"
          type="number"
          min={1}
          max={16}
          value={typed}
          aria-invalid={!valid || undefined}
          onChange={(e) => {
            setTyped(e.target.value);
            setNote(null);
          }}
          onKeyDown={(e) => {
            // a save under way is not sent twice
            if (e.key === "Enter" && !busy && valid && n !== saved) void save(n);
          }}
        />
        {n !== saved ? (
          <Button kind="primary" busy={busy} disabled={!valid} onClick={() => save(n)}>
            Lưu
          </Button>
        ) : null}
        {note ? <Note ok>{note}</Note> : null}
      </div>
      {problem ? <Problem {...problem} /> : null}
    </Section>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="text-2xl leading-tight font-semibold tabular-nums">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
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
    <Section title="Dung lượng video">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Figure value={bytes(disk.drafts.bytes)} label={`${disk.drafts.count} bản nháp`} />
        <Figure value={bytes(disk.finals.bytes)} label={`${disk.finals.count} bản đẹp (1080p)`} />
      </div>
      <div>
        <Button kind="danger" busy={busy} disabled={disk.drafts.count === 0} onClick={() => setAsking(true)}>
          Xoá bản nháp
        </Button>
      </div>
      {note ? <Note ok>{note}</Note> : null}
      {problem ? <Problem {...problem} /> : null}
      <Confirm open={asking} title={`Xoá ${disk.drafts.count} bản nháp?`} yes="Xoá bản nháp" onYes={remove} onNo={() => setAsking(false)}>
        <p className="m-0">
          Máy sẽ có thêm {bytes(disk.drafts.bytes)} trống. Bản đẹp không bị đụng tới. Bản nháp đã xoá không lấy lại được, muốn xem lại thì phải render lại.
        </p>
      </Confirm>
    </Section>
  );
}

// list = the fingerprint of the files shown: the "yes" is sent with it, and a list changed since is asked about again
type Ask = { count: number; names: string[]; merging: boolean; list: string };

// "a.ts, b.tsx và 3 file khác"
const fileList = (a: Ask) => `${a.names.join(", ")}${a.count > a.names.length ? ` và ${a.count - a.names.length} file khác` : ""}`;

function Version({ version }: { version: System["version"] }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // what the updates had to say stays (on the server) until the user has read it, also after a failed update
  const [notes, setNotes] = useState<string[]>(version.notes);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);

  const reloadNotes = () =>
    api.get<{ notes: string[] }>("/api/system/notes").then(
      (r) => setNotes(r.notes),
      () => {},
    );

  // seen = the list the user agreed to drop (the server keeps a patch of it first); none = only ask
  const update = async (seen: string | null) => {
    setAsk(null);
    setBusy(true);
    setNote(null);
    setProblem(null);
    try {
      const r = await api.post<{ changed?: boolean; notes?: string[]; ask?: Ask }>("/api/system/update", seen ? { discard: true, seen } : {});
      if (r.ask) {
        setAsk(r.ask);
        return;
      }
      setNote(
        r.changed ? "Đã tải bản mới. Tắt ứng dụng rồi bấm đúp lại file mở ứng dụng để dùng bản mới." : "Ứng dụng đang là bản mới nhất.",
      );
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
      void reloadNotes();
    }
  };

  const read = () =>
    api.post<{ notes: string[] }>("/api/system/notes/clear").then(
      (r) => setNotes(r.notes),
      (e: unknown) => setProblem(asProblem(e)),
    );

  const date = version.date ? new Date(version.date).toLocaleDateString("vi-VN", { day: "numeric", month: "long", year: "numeric" }) : "";
  return (
    <Section title="Phiên bản">
      <Hint>
        Bản <code className="font-mono text-sm text-foreground">{version.commit || "?"}</code>
        {date ? `, ngày ${date}` : ""}.
        {version.merging
          ? " Mã trên máy này đang dở một lần gộp bản chưa xong."
          : version.code
            ? ` Có ${version.code} file mã đã bị sửa trên máy này.`
            : ""}
      </Hint>
      <div>
        <Button busy={busy} onClick={() => update(null)}>
          {busy ? "Đang cập nhật…" : "Cập nhật ứng dụng"}
        </Button>
      </div>
      {note ? <Note ok>{note}</Note> : null}
      {notes.map((n) => (
        <Note key={n}>{n}</Note>
      ))}
      {notes.length ? (
        <div>
          <Button onClick={() => void read()}>Đã đọc</Button>
        </div>
      ) : null}
      {problem ? <Problem {...problem} /> : null}
      <Confirm
        open={ask !== null}
        title={ask?.merging ? "Bỏ lần gộp dở đó và cập nhật?" : "Bỏ các sửa đổi đó và cập nhật?"}
        yes="Bỏ sửa đổi và cập nhật"
        onYes={() => void update(ask?.list ?? null)}
        onNo={() => setAsk(null)}
      >
        {ask ? (
          <p className="m-0">
            {ask.merging
              ? `Mã trên máy này đang dở một lần gộp bản chưa xong${ask.count ? ` (${ask.count} file: ${fileList(ask)})` : ""}. `
              : `Có ${ask.count} file mã đã bị sửa trên máy này: ${fileList(ask)}. `}
            Các sửa đổi đó sẽ được cất lại trên máy trước khi bỏ, nên vẫn lấy lại được.
          </p>
        ) : null}
      </Confirm>
    </Section>
  );
}

// What Claude changed in the app, newest first: the one waiting for a decision (it can be dropped here too, in case
// its chat cannot be opened), those sent to everyone or kept on this machine (undone: one sent gets a change that
// takes it back, sent too; one never sent is taken out of this machine), and those undone.
function ClaudeChanges() {
  const { data, error } = useChanges();
  return (
    <Section title="Thay đổi của Claude">
      <Hint>
        Những gì Claude đã sửa trong ứng dụng khi được nhờ. “Hoàn tác” bỏ một thay đổi khỏi ứng dụng; thay đổi đã gửi lên GitHub của dự
        án thì việc bỏ đó cũng được gửi lên cho mọi người.
      </Hint>
      {error && !data ? <Problem {...asProblem(error)} /> : null}
      {data ? (
        data.length ? (
          <ul className="m-0 list-none divide-y divide-border p-0">
            {data.map((c) => (
              <ChangeRow key={c.id} change={c} />
            ))}
          </ul>
        ) : (
          <p className="m-0 text-muted-foreground">Claude chưa sửa gì trong ứng dụng.</p>
        )
      ) : error ? null : (
        <Skeleton className="h-16 rounded-md" aria-hidden />
      )}
    </Section>
  );
}

function ChangeRow({ change }: { change: Change }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  const waits = change.state === "pending";
  const undo = async () => {
    setAsking(false);
    setBusy(true);
    setProblem(null);
    try {
      await api.post(`${changePath(change.id)}/${waits ? "discard" : "undo"}`);
      say(waits ? "Đã bỏ thay đổi của Claude" : "Đã hoàn tác thay đổi của Claude");
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-col gap-2.5 py-3 first:pt-1 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{change.summary || "Claude đã sửa ứng dụng."}</div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>{timeText(change.at)}</span>
            <span>{change.files.length} file</span>
            <a className="font-semibold text-primary-strong" href={chatHash(change.chatId)}>
              Mở cuộc trò chuyện
            </a>
          </div>
        </div>
        <StateBadge change={change} />
        {change.state === "pushed" || change.state === "local" || waits ? (
          <Button busy={busy} onClick={() => setAsking(true)}>
            {waits ? "Bỏ hết" : "Hoàn tác"}
          </Button>
        ) : null}
      </div>
      {change.problem && change.state !== "pending" ? <Problem what={change.problem.text} next={change.problem.fix ?? ""} detail={change.problem.detail} /> : null}
      {problem ? <Problem {...problem} /> : null}
      <Confirm
        open={asking}
        title={waits ? "Bỏ hết thay đổi này?" : "Hoàn tác thay đổi này?"}
        yes={waits ? "Bỏ hết" : "Hoàn tác"}
        onYes={() => void undo()}
        onNo={() => setAsking(false)}
      >
        <p className="m-0">
          {waits
            ? `Các file Claude đã sửa cho “${change.summary}” sẽ trở về như trước khi nhờ; file Claude mới thêm sẽ bị xoá. Không lấy lại được.`
            : change.state === "local"
              ? `“${change.summary}” chưa được gửi lên, nên chỉ bị bỏ khỏi ứng dụng trên máy này. Những gì sửa sau nó vẫn giữ nguyên.`
              : `“${change.summary}” sẽ bị bỏ khỏi ứng dụng, và việc bỏ đó được gửi lên GitHub của dự án cho mọi người. Những gì sửa sau nó vẫn giữ nguyên.`}
        </p>
      </Confirm>
    </li>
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
    <Section title="Remotion Studio">
      <Hint>Dành cho người biết code: xem và chỉnh các cảnh ngay trong mã nguồn.</Hint>
      <div>
        <Button busy={busy} onClick={start}>
          Mở Remotion Studio
        </Button>
      </div>
      {note ? <Note>{note}</Note> : null}
      {problem ? <Problem {...problem} /> : null}
    </Section>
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
      <div className="flex flex-col gap-5">
        {problem ? <Problem {...problem} action={<Button onClick={() => load(true)}>Thử lại</Button>} /> : null}
        <Checks sys={sys} checking={checking} onRecheck={() => load(true)} />
        <YoutubeSettings />
        <LedgerSettings />
        {sys ? (
          <>
            <Threads key={sys.machine.concurrency} machine={sys.machine} />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Disk disk={sys.disk} onChanged={() => load(true)} />
              <Version version={sys.version} />
            </div>
            <ClaudeChanges />
            <Studio />
          </>
        ) : checking ? (
          // while the machine is checked the first time: the other parts' places, so nothing jumps when they come
          <div aria-hidden className="flex flex-col gap-5">
            <Skeleton className="h-52 rounded-lg" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Skeleton className="h-48 rounded-lg" />
              <Skeleton className="h-48 rounded-lg" />
            </div>
          </div>
        ) : null}
      </div>
    </Page>
  );
}
