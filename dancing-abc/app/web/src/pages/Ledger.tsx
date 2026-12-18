// "Sổ video": the shared book (app/server/ledger.ts) as two tables: every video (which machine has it, YouTube, the
// person's own note, link, "đã đăng" and "ẩn"), and every render. The same rows as in the Google Sheet.
import { useMemo, useState } from "react";
import { Badge, buttonVariants, Checkbox, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, EmptyState, Field, Input, NativeSelect, Note, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, Textarea, TextLink } from "@/ui";
import { api, asProblem } from "../api";
import { timeText, videoHash } from "../data";
import { useLedger } from "../ledger";
import type { LedgerRender, LedgerVideo } from "../ledger";
import { say, sayProblem } from "../notify";
import { Button, Page, Problem } from "../ui";

const PAGE = 100;
const when = (v?: number | string) => (typeof v === "number" ? new Date(v).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : v || "—");
const at = (v?: number | string) => (typeof v === "number" ? v : 0);
// the Sheet is open to whoever has its link: only a web address is a link here
const isLink = (s?: string) => /^https?:\/\//.test(s ?? "");
const TH = "py-2 pr-3 font-semibold whitespace-nowrap";
const TD = "py-2 pr-3";

const STATES: { id: string; text: string; has: (v: LedgerVideo) => boolean }[] = [
  { id: "todo", text: "Chưa đăng", has: (v) => !v.posted && v.yt !== "Đã hẹn giờ" && v.yt !== "Đã công khai" },
  { id: "planned", text: "Đã hẹn giờ", has: (v) => v.yt === "Đã hẹn giờ" },
  { id: "posted", text: "Đã đăng", has: (v) => Boolean(v.posted) || v.yt === "Đã công khai" },
  { id: "here", text: "Có file trên máy này", has: (v) => v.here },
];

function State({ v }: { v: LedgerVideo }) {
  const posted = v.posted || v.yt === "Đã công khai";
  return (
    <div className="flex flex-col items-start gap-1">
      {posted ? <Badge variant="success">Đã đăng</Badge> : v.yt ? <Badge variant="accent">{v.yt}</Badge> : <Badge variant="muted">Chưa đăng</Badge>}
      {posted && v.yt && v.yt !== "Đã công khai" ? <span className="text-xs text-muted-foreground">{v.yt}</span> : null}
      {v.ytAt ? <span className="text-xs whitespace-nowrap text-muted-foreground">{when(v.ytAt)}</span> : null}
      {isLink(v.link) ? (
        <TextLink className="text-sm" href={v.link} target="_blank" rel="noreferrer">
          Xem video
        </TextLink>
      ) : null}
    </div>
  );
}

function EditRow({ video, onClose }: { video: LedgerVideo; onClose: () => void }) {
  const [posted, setPosted] = useState(Boolean(video.posted));
  const [hidden, setHidden] = useState(Boolean(video.hidden));
  const [link, setLink] = useState(video.link ?? "");
  const [note, setNote] = useState(video.note ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ what: string; next: string } | null>(null);
  const save = async () => {
    setBusy(true);
    setProblem(null);
    // only what was changed here: someone may be writing the rest in the Sheet
    const edit = {
      ...(posted !== Boolean(video.posted) ? { posted } : {}),
      ...(hidden !== Boolean(video.hidden) ? { hidden } : {}),
      ...(link.trim() !== (video.link ?? "") ? { link } : {}),
      ...(note.trim() !== (video.note ?? "") ? { note } : {}),
    };
    try {
      if (Object.keys(edit).length) await api.put(`/api/ledger/videos/${encodeURIComponent(video.key)}`, edit);
      say("Đã lưu vào sổ");
      onClose();
    } catch (e) {
      setProblem(asProblem(e));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{[video.title, video.set].filter(Boolean).join(" · ")}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label className="flex items-center gap-2.5">
            <Checkbox checked={posted} onCheckedChange={(c) => setPosted(c === true)} /> Đã đăng
          </label>
          <Field label="Link">
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtu.be/…" />
          </Field>
          <Field label="Ghi chú">
            <Textarea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2.5">
            <Checkbox checked={hidden} onCheckedChange={(c) => setHidden(c === true)} /> Ẩn khỏi sổ (trên mọi máy, hiện lại được)
          </label>
          {problem ? <Problem {...problem} /> : null}
          <DialogFooter>
            <Button disabled={busy} onClick={onClose} type="button">
              Thôi
            </Button>
            <Button kind="primary" type="submit" busy={busy}>
              Lưu
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// the values of one field, for a filter
const choices = <T,>(list: T[], of: (x: T) => string | undefined) => [...new Set(list.map(of).filter((x): x is string => Boolean(x)))].sort((a, b) => a.localeCompare(b, "vi"));

function Pick({ label, all, value, options, onChange }: { label: string; all: string; value: string; options: (string | { id: string; text: string })[]; onChange: (v: string) => void }) {
  return (
    <NativeSelect aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{all}</option>
      {options.map((o) => (typeof o === "string" ? { id: o, text: o } : o)).map((o) => (
        <option key={o.id} value={o.id}>
          {o.text}
        </option>
      ))}
    </NativeSelect>
  );
}

function Videos({ videos, connected }: { videos: LedgerVideo[]; connected: boolean }) {
  const [title, setTitle] = useState("");
  const [set, setSet] = useState("");
  const [state, setState] = useState("");
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState<LedgerVideo | null>(null);
  const picked = useMemo(
    () =>
      videos
        .filter((v) => Boolean(v.hidden) === hidden && (!title || v.title === title) && (!set || v.set === set) && (!state || STATES.find((s) => s.id === state)?.has(v)))
        .sort((a, b) => at(b.renderedAt) - at(a.renderedAt)),
    [videos, title, set, state, hidden],
  );
  const hiddenCount = videos.filter((v) => v.hidden).length;
  if (!videos.length) return <EmptyState title="Sổ chưa có video nào">Video có trong sổ khi bản đẹp đầu tiên làm xong.</EmptyState>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Pick label="Lọc theo bài" all="Mọi bài" value={title} options={choices(videos, (v) => v.title)} onChange={setTitle} />
        <Pick label="Lọc theo bộ chữ" all="Mọi bộ chữ" value={set} options={choices(videos, (v) => v.set)} onChange={setSet} />
        <Pick label="Lọc theo tình trạng" all="Mọi tình trạng" value={state} options={STATES} onChange={setState} />
        {hiddenCount || hidden ? (
          <label className="flex items-center gap-2">
            <Checkbox checked={hidden} onCheckedChange={(c) => setHidden(c === true)} /> Xem video đã ẩn ({hiddenCount})
          </label>
        ) : null}
        <span className="text-sm text-muted-foreground">{picked.length} video</span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-card px-4">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              {["Video", "Bản đẹp ở máy", "Render lần cuối", "Độ dài", "YouTube", "Ghi chú", ""].map((h) => (
                <th key={h} className={TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {picked.slice(0, shown).map((v) => (
              <tr key={v.key} className="border-b align-top last:border-b-0">
                <td className={TD}>
                  {v.page ? <TextLink href={videoHash(v.key)}>{v.title || v.key}</TextLink> : <span className="font-medium">{v.title || v.key}</span>}
                  <div className="text-xs text-muted-foreground">{[v.set, v.format].filter(Boolean).join(" · ")}</div>
                </td>
                <td className={TD}>
                  {v.machines || "—"}
                  {v.here ? <div className="text-xs text-muted-foreground">có trên máy này</div> : null}
                </td>
                <td className={`${TD} whitespace-nowrap`}>{when(v.renderedAt)}</td>
                <td className={`${TD} tabular-nums`}>{v.length || "—"}</td>
                <td className={TD}>
                  <State v={v} />
                </td>
                <td className={`${TD} max-w-60 [overflow-wrap:anywhere] whitespace-pre-line`}>{v.note}</td>
                <td className="py-2">{connected ? <Button onClick={() => setEditing(v)}>Sửa</Button> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {picked.length > shown ? (
        <div>
          <Button onClick={() => setShown((n) => n + PAGE)}>Xem thêm {Math.min(PAGE, picked.length - shown)} video</Button>
        </div>
      ) : null}
      {editing ? <EditRow key={editing.key} video={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function Renders({ renders }: { renders: LedgerRender[] }) {
  const [title, setTitle] = useState("");
  const [set, setSet] = useState("");
  const [shown, setShown] = useState(PAGE);
  const picked = useMemo(() => renders.filter((e) => (!title || e.title === title) && (!set || e.set === set)), [renders, title, set]);
  if (!renders.length) return <EmptyState title="Chưa có lần render nào">Mỗi lần render xong, bản nháp hay bản đẹp, có một dòng ở đây.</EmptyState>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Pick label="Lọc theo bài" all="Mọi bài" value={title} options={choices(renders, (e) => e.title)} onChange={setTitle} />
        <Pick label="Lọc theo bộ chữ" all="Mọi bộ chữ" value={set} options={choices(renders, (e) => e.set)} onChange={setSet} />
        <span className="text-sm text-muted-foreground">{picked.length} lần render</span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-card px-4">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              {["Lúc", "Loại", "Bài", "Máy", "Lựa chọn", "Độ dài", "File"].map((h) => (
                <th key={h} className={TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {picked.slice(0, shown).map((e) => (
              <tr key={e.id} className="border-b align-top last:border-b-0">
                <td className={`${TD} whitespace-nowrap`}>{when(e.at)}</td>
                <td className={TD}>
                  <Badge variant={e.kind === "Bản đẹp" ? "success" : e.kind === "Ghép" ? "accent" : "secondary"}>{e.kind}</Badge>
                </td>
                <td className={TD}>
                  {e.title || "—"}
                  <div className="text-xs text-muted-foreground">{e.set}</div>
                </td>
                <td className={TD}>{e.machine || "—"}</td>
                <td className={`${TD} text-xs`}>{e.options}</td>
                <td className={`${TD} tabular-nums`}>{e.length || "—"}</td>
                <td className="py-2">
                  <div className="break-all">{e.file}</div>
                  <div className="text-xs text-muted-foreground">{[e.size, e.took ? `render ${e.took}` : ""].filter(Boolean).join(" · ")}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {picked.length > shown ? (
        <div>
          <Button onClick={() => setShown((n) => n + PAGE)}>Xem thêm {Math.min(PAGE, picked.length - shown)} lần cũ hơn</Button>
        </div>
      ) : null}
    </div>
  );
}

export function LedgerPage() {
  const { data, error } = useLedger();
  const [busy, setBusy] = useState(false);
  const sync = async () => {
    setBusy(true);
    try {
      await api.post("/api/ledger/sync");
      say("Đã đồng bộ sổ video", { id: "ledger" });
    } catch (e) {
      sayProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page
      title="Sổ video"
      actions={
        data?.connected ? (
          <>
            {data.sheetUrl ? (
              <a className={buttonVariants({ variant: "outline" })} href={data.sheetUrl} target="_blank" rel="noreferrer">
                Mở Google Sheet
              </a>
            ) : null}
            <Button busy={busy} onClick={() => void sync()}>
              Đồng bộ ngay
            </Button>
          </>
        ) : null
      }
    >
      <div className="flex flex-col gap-4">
        {error && !data ? <Problem {...asProblem(error)} /> : null}
        {data?.problem ? <Problem {...data.problem} /> : null}
        {data && !data.connected ? (
          <Note>
            Máy này chưa nối với sổ chung nên chỉ thấy những gì máy này biết. <TextLink href="#/settings">Nối ở Cài đặt</TextLink>.
          </Note>
        ) : data?.syncedAt ? (
          <Note>Đồng bộ lần cuối {timeText(data.syncedAt)}. Ứng dụng tự đồng bộ mỗi phút.</Note>
        ) : null}
        {data ? (
          <Tabs defaultValue="videos">
            <TabsList>
              <TabsTrigger value="videos">Video</TabsTrigger>
              <TabsTrigger value="renders">Lịch sử render</TabsTrigger>
            </TabsList>
            <TabsContent value="videos" className="pt-3">
              <Videos videos={data.videos} connected={data.connected} />
            </TabsContent>
            <TabsContent value="renders" className="pt-3">
              <Renders renders={data.renders} />
            </TabsContent>
          </Tabs>
        ) : error ? null : (
          <Skeleton className="h-64 rounded-lg" />
        )}
      </div>
    </Page>
  );
}
