// Bài hát & bộ đố: the scripts the project has, one card each (a script is a song for the song format, a set of
// questions for the quiz format). From here a script is added, renamed, reviewed, made again from its file, or
// deleted with its videos, and a new video starts from it. Every word about a format comes from the format (data.ts Format).
import { useCallback, useEffect, useRef, useState } from "react";
import { MoreHorizontalIcon } from "lucide-react";
import { Badge, Button, Card, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, EmptyState, Input, Segment, Segmented, Skeleton, TextLink } from "@/ui";
import { AddScript } from "../AddScript";
import { api, asProblem } from "../api";
import { capital, clock, isActive, reviewScriptHash, scriptsTitle, useFormats, useQueue } from "../data";
import type { Format, FormatWords, Job, ScriptInfo } from "../data";
import { ListenButton, useListen } from "../Listen";
import { useTopic } from "../live";
import { say, sayProblem } from "../notify";
import { usedProblem } from "../sameName";
import { Confirm, Page, Problem } from "../ui";
import { JobCard, JobProgress } from "./Queue";

type Shown = { what: string; next: string; detail?: string };

const scriptPath = (format: string, id: string) => `/api/scripts/${encodeURIComponent(format)}/${encodeURIComponent(id)}`;

// "máy nghe" -> "Máy đang nghe…": who is busy making the script, from the format's words
function busyText(w: FormatWords): string {
  const [who, ...doing] = w.machine.split(" ");
  return doing.length ? `${capital(who)} đang ${doing.join(" ")}…` : "Đang nhập…";
}

const newVideoHash = (format: string, id: string) => `#/new/${encodeURIComponent(format)}/${encodeURIComponent(id)}`;

// How long a script that could not be made stays on this page (it stays in the queue).
const ENDED_MS = 24 * 60 * 60 * 1000;

// The newest job that makes each script (a later one takes the place of those before), by "format/id".
function makingJobs(jobs: Job[]): Map<string, Job> {
  const by = new Map<string, Job>();
  for (const j of jobs) {
    if (j.kind !== "prepare" || !j.about) continue;
    const had = by.get(j.about);
    if (!had || j.createdAt > had.createdAt) by.set(j.about, j);
  }
  return by;
}

// Above the lists: the new scripts being made (they have no card of their own yet), those that could not be made, and
// those that got ready while this page was open, with what to do next.
function Making({ making, all, formats, rows }: { making: Job[]; all: Job[]; formats: Format[]; rows: Record<string, ScriptInfo[]> }) {
  const [opened] = useState(() => Date.now());
  const items = making.flatMap((job) => {
    const format = formats.find((f) => job.about?.startsWith(`${f.id}/`));
    return format ? [{ job, format, row: rows[format.id]?.find((r) => `${format.id}/${r.id}` === job.about) }] : [];
  });
  const active = items.filter((x) => isActive(x.job) && !x.row);
  const bad = items.filter((x) => (x.job.state === "failed" || x.job.state === "interrupted") && opened - (x.job.endedAt ?? 0) < ENDED_MS);
  const ready = items.filter((x) => x.job.state === "done" && (x.job.endedAt ?? 0) > opened);
  if (!active.length && !bad.length && !ready.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {ready.map(({ job, format, row }) =>
        row ? (
          <div key={job.id} role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-success/30 bg-success-soft px-5 py-4">
            <div className="min-w-60 flex-1">
              <strong>
                {capital(format.words.short)} "{row.title}" đã sẵn sàng.
              </strong>{" "}
              {row.pending > 0 ? `Còn ${row.pending} ${format.words.line ?? "chỗ"} máy đoán, nên soát trước khi làm video.` : "Giờ bạn làm video được rồi."}
            </div>
            {format.hasReview ? (
              <Button asChild variant={row.pending > 0 ? "default" : "outline"}>
                <a href={reviewScriptHash(format.id, row.id)}>{capital(format.words.review ?? "soát")}</a>
              </Button>
            ) : null}
            <Button asChild variant={row.pending > 0 && format.hasReview ? "outline" : "default"}>
              <a href={newVideoHash(format.id, row.id)}>Làm video</a>
            </Button>
          </div>
        ) : null,
      )}
      {active.map(({ job, format }) => (
        <Card key={job.id} className="gap-3 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="m-0 min-w-0 flex-1 text-lg leading-tight font-semibold [overflow-wrap:anywhere]">{job.title}</h3>
            {job.state === "running" ? <Badge variant="accent">{busyText(format.words)}</Badge> : null}
          </div>
          <JobProgress job={job} />
          <TextLink className="self-start text-sm" href="#/queue">
            Xem hoặc huỷ trong hàng đợi
          </TextLink>
        </Card>
      ))}
      {bad.length ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {bad.map(({ job }) => (
            <JobCard key={job.id} job={job} explaining={all.find((a) => a.kind === "explain" && a.about === job.id && isActive(a))} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// The name box that replaces the name while it is changed: Enter or Lưu sends it, Esc or Huỷ leaves it.
function RenameBox({ format, row, others, onClose }: { format: Format; row: ScriptInfo; others: string[]; onClose: () => void }) {
  const [text, setText] = useState(row.title);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const used = usedProblem(others, text, format.words.short);
  const save = async () => {
    setBusy(true);
    setRefused(null);
    try {
      await api.put(`${scriptPath(format.id, row.id)}/name`, { name: text });
      say(`Đã đổi tên thành “${text.trim()}”`);
      onClose();
    } catch (e) {
      const p = asProblem(e);
      setRefused(`${p.what} ${p.next}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="max-w-80"
          autoFocus
          value={text}
          aria-label={`Tên ${format.words.short}`}
          aria-invalid={used ? true : undefined}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void save();
            if (e.key === "Escape") onClose();
          }}
        />
        <Button size="sm" busy={busy} onClick={() => void save()}>
          Lưu
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={onClose}>
          Huỷ
        </Button>
      </div>
      {(refused ?? used) ? <p className="m-0 text-sm text-destructive" role="alert">{refused ?? used}</p> : null}
    </div>
  );
}

function ScriptCard({
  format,
  row,
  job,
  others,
  onRename,
  onRemake,
  onDelete,
  renaming,
  closeRename,
}: {
  format: Format;
  row: ScriptInfo;
  // the newest job that made it or is making it again
  job?: Job;
  // the names of the others of its format
  others: string[];
  onRename: () => void;
  onRemake: () => void;
  onDelete: () => void;
  renaming: boolean;
  closeRename: () => void;
}) {
  const { words } = format;
  const listen = useListen();
  // what was picked in the "…" menu: done once the menu has closed, as it holds the focus until then
  const picked = useRef<(() => void) | null>(null);
  const todo = row.pending > 0 ? `Còn ${row.pending} ${words.line ?? "chỗ"} cần soát` : null;
  return (
    <Card className="gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          {renaming ? <RenameBox format={format} row={row} others={others} onClose={closeRename} /> : <h3 className="m-0 text-lg leading-tight font-semibold [overflow-wrap:anywhere]">{row.title}</h3>}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            {row.seconds ? <span>{clock(row.seconds)}</span> : null}
            <span>{row.videos} video</span>
            {todo ? <span className="font-semibold text-destructive">{todo}</span> : null}
            {row.problems > 0 ? <span className="text-destructive">{row.problems} chỗ sai</span> : null}
            {row.busy ? <Badge variant="accent">{busyText(words)}</Badge> : null}
          </div>
        </div>
        {row.listen ? <ListenButton on={listen.playing === row.id} name={row.title} onClick={() => row.listen && listen.toggle(row.id, row.listen)} /> : null}
      </div>
      {row.busy && job ? <JobProgress job={job} /> : null}
      {row.unreadable ? <p className="m-0 text-destructive">File của {words.short} này bị sửa hỏng. Mở {words.review ?? "trang soát"} để xem cách sửa.</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {row.busy || row.unreadable ? (
          <Button variant="outline" disabled>
            Làm video với {words.short} này
          </Button>
        ) : (
          <Button asChild variant="outline">
            <a href={newVideoHash(format.id, row.id)}>Làm video với {words.short} này</a>
          </Button>
        )}
        {format.hasReview ? (
          <Button asChild variant="outline">
            <a href={reviewScriptHash(format.id, row.id)}>{capital(words.review ?? "soát")}</a>
          </Button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost" className="ml-auto" disabled={row.busy} aria-label={`Việc khác với ${words.short} ${row.title}`} title="Đổi tên, nhập lại, xoá">
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-52"
            onCloseAutoFocus={(e) => {
              const run = picked.current;
              picked.current = null;
              // the name box takes the focus, not the menu's button again
              if (run === onRename) e.preventDefault();
              run?.();
            }}
          >
            <DropdownMenuItem disabled={renaming} onSelect={() => (picked.current = onRename)}>
              Đổi tên
            </DropdownMenuItem>
            {format.prepare ? <DropdownMenuItem onSelect={() => (picked.current = onRemake)}>Nhập lại từ đầu</DropdownMenuItem> : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => (picked.current = onDelete)}>
              Xoá {words.short}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {listen.player}
    </Card>
  );
}

export function Scripts() {
  const formats = useFormats();
  const { data: queue } = useQueue();
  const [only, setOnly] = useState("");
  const [rows, setRows] = useState<Record<string, ScriptInfo[]>>({});
  const [problem, setProblem] = useState<Shown | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  // the form: a new script of the format, or (fixed) one made again from its file
  const [adding, setAdding] = useState<{ format: Format; fixed?: { id: string; title: string } } | null>(null);
  const [remaking, setRemaking] = useState<{ format: Format; row: ScriptInfo } | null>(null);
  const [deleting, setDeleting] = useState<{ format: Format; row: ScriptInfo } | null>(null);
  const [removing, setRemoving] = useState(false);

  const list = formats.data;
  const load = useCallback(() => {
    for (const f of list ?? []) {
      api.get<ScriptInfo[]>(`/api/scripts?format=${encodeURIComponent(f.id)}`).then(
        (r) => setRows((all) => ({ ...all, [f.id]: r })),
        (e: unknown) => setProblem(asProblem(e)),
      );
    }
  }, [list]);
  useEffect(load, [load]);
  // a script added, renamed or deleted, a job that ended: the lists as they are now
  useTopic("videos", load);

  const several = (list?.length ?? 0) > 1;
  const shown = (list ?? []).filter((f) => !several || !only || f.id === only);
  const canAdd = shown.filter((f) => f.prepare);

  const remove = async () => {
    const target = deleting;
    if (!target) return;
    setDeleting(null);
    setRemoving(true);
    setProblem(null);
    try {
      await api.del(scriptPath(target.format.id, target.row.id));
      say(`Đã xoá ${target.format.words.short}: ${target.row.title}`);
      load();
    } catch (e) {
      setProblem(asProblem(e));
      sayProblem(asProblem(e));
    } finally {
      setRemoving(false);
    }
  };

  const making = makingJobs(queue?.jobs ?? []);
  const coming = [...making.values()].some(isActive);
  const loading = !formats.data && !formats.error;
  const withRows = shown.map((f) => ({ format: f, rows: rows[f.id] }));
  const none = withRows.length > 0 && !coming && withRows.every((x) => x.rows?.length === 0);
  return (
    <Page
      title={list ? scriptsTitle(list) : "…"}
      actions={
        canAdd.length ? (
          <>
            {canAdd.map((f, i) => (
              <Button key={f.id} variant={i ? "outline" : "default"} disabled={removing} onClick={() => setAdding({ format: f })}>
                Thêm {f.words.script} mới
              </Button>
            ))}
          </>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-5">
        {formats.error ? <Problem {...asProblem(formats.error)} /> : null}
        {problem ? <Problem {...problem} /> : null}
        {several ? (
          <Segmented label="Dạng video">
            {[{ id: "", title: "Tất cả" }, ...(list ?? [])].map((f) => (
              <Segment key={f.id} pressed={only === f.id} onClick={() => setOnly(f.id)}>
                {f.title}
              </Segment>
            ))}
          </Segmented>
        ) : null}
        {adding ? (
          <Card className="gap-4 px-6 py-5">
            <h2 className="m-0 text-lg font-semibold">
              {adding.fixed ? `Nhập lại ${adding.format.words.short} "${adding.fixed.title}" từ đầu` : `Thêm ${adding.format.words.script} mới`}
            </h2>
            <AddScript format={adding.format} fixed={adding.fixed} onDone={() => setAdding(null)} onCancel={() => setAdding(null)} />
          </Card>
        ) : null}
        {list ? <Making making={[...making.values()]} all={queue?.jobs ?? []} formats={list} rows={rows} /> : null}
        {loading ? <Skeleton className="h-40 w-full" aria-hidden /> : null}
        {withRows.map(({ format, rows: its }) => (
          <section key={format.id} className="flex flex-col gap-3">
            {several ? <h2 className="m-0 text-lg font-semibold">{capital(format.words.script)}</h2> : null}
            {!its ? <Skeleton className="h-28 w-full" aria-hidden /> : null}
            {its?.length === 0 && !none && !coming ? (
              <Card className="py-0">
                <EmptyState
                  mark="♪"
                  title={`Dự án chưa có ${format.words.short} nào.`}
                  action={format.prepare ? <Button onClick={() => setAdding({ format })}>Thêm {format.words.script} mới</Button> : undefined}
                />
              </Card>
            ) : null}
            {its?.map((row) => (
              <ScriptCard
                key={row.id}
                format={format}
                row={row}
                job={making.get(`${format.id}/${row.id}`)}
                others={its.filter((r) => r.id !== row.id).map((r) => r.title)}
                renaming={renaming === `${format.id}/${row.id}`}
                closeRename={() => setRenaming(null)}
                onRename={() => setRenaming(`${format.id}/${row.id}`)}
                onRemake={() => setRemaking({ format, row })}
                onDelete={() => setDeleting({ format, row })}
              />
            ))}
          </section>
        ))}
        {none ? (
          <Card className="py-0">
            <EmptyState
              big
              mark="♪"
              title="Dự án chưa có gì ở đây."
              action={canAdd[0] ? <Button onClick={() => setAdding({ format: canAdd[0] })}>Thêm {canAdd[0].words.script} mới</Button> : undefined}
            >
              <p>Thêm {shown.map((f) => f.words.script).join(" hoặc ")} đầu tiên, rồi làm video với nó.</p>
            </EmptyState>
          </Card>
        ) : null}
      </div>

      <Confirm
        open={Boolean(remaking)}
        title={`Nhập lại ${remaking?.format.words.short ?? ""} "${remaking?.row.title ?? ""}" từ đầu?`}
        yes="Nhập lại từ đầu"
        onYes={() => {
          if (remaking) setAdding({ format: remaking.format, fixed: { id: remaking.row.id, title: remaking.row.title } });
          setRemaking(null);
        }}
        onNo={() => setRemaking(null)}
      >
        <p className="m-0">Nhập lại từ đầu sẽ mất những gì bạn đã sửa tay trong {remaking?.format.words.short} này.</p>
      </Confirm>
      <Confirm
        open={Boolean(deleting)}
        title={`Xoá ${deleting?.format.words.short ?? ""} "${deleting?.row.title ?? ""}"?`}
        yes={`Xoá ${deleting?.format.words.short ?? ""}`}
        onYes={() => void remove()}
        onNo={() => setDeleting(null)}
      >
        <p className="m-0">
          File của {deleting?.format.words.short} này sẽ bị xoá khỏi máy, không lấy lại được.
          {deleting && deleting.row.videos > 0
            ? ` ${deleting.row.videos} video của ${deleting.format.words.short} này cũng bị xoá, cùng bản nháp, bản đẹp và ảnh bìa của chúng.`
            : ""}{" "}
          Dòng của các video đã làm vẫn còn trong Sổ video.
        </p>
      </Confirm>
    </Page>
  );
}
