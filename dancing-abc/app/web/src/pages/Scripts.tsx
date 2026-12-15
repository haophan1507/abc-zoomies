// Bài hát & bộ đố: the scripts the project has, one card each (a script is a song for the song format, a set of
// questions for the quiz format). From here a script is added, renamed, reviewed, made again from its file, or
// deleted with its videos, and a new video starts from it. Every word about a format comes from the format (data.ts Format).
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, Input, Segment, Segmented, Skeleton } from "@/ui";
import { AddScript } from "../AddScript";
import { api, asProblem } from "../api";
import { capital, clock, reviewScriptHash, useFormats } from "../data";
import type { Format, FormatWords, ScriptInfo } from "../data";
import { ListenButton, useListen } from "../Listen";
import { useTopic } from "../live";
import { Confirm, Page, Problem } from "../ui";

type Shown = { what: string; next: string; detail?: string };

const scriptPath = (format: string, id: string) => `/api/scripts/${encodeURIComponent(format)}/${encodeURIComponent(id)}`;

// "máy nghe" -> "Máy đang nghe…": who is busy making the script, from the format's words
function busyText(w: FormatWords): string {
  const [who, ...doing] = w.machine.split(" ");
  return doing.length ? `${capital(who)} đang ${doing.join(" ")}…` : "Đang nhập…";
}

// The name box that replaces the name while it is changed: Enter or Lưu sends it, Esc or Huỷ leaves it.
function RenameBox({ format, row, onClose }: { format: Format; row: ScriptInfo; onClose: () => void }) {
  const [text, setText] = useState(row.title);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setRefused(null);
    try {
      await api.put(`${scriptPath(format.id, row.id)}/name`, { name: text });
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
      {refused ? <p className="m-0 text-sm text-destructive">{refused}</p> : null}
    </div>
  );
}

function ScriptCard({
  format,
  row,
  onRename,
  onRemake,
  onDelete,
  renaming,
  closeRename,
}: {
  format: Format;
  row: ScriptInfo;
  onRename: () => void;
  onRemake: () => void;
  onDelete: () => void;
  renaming: boolean;
  closeRename: () => void;
}) {
  const { words } = format;
  const listen = useListen();
  const todo = row.pending > 0 ? `Còn ${row.pending} ${words.line ?? "chỗ"} cần soát` : null;
  return (
    <Card className="gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          {renaming ? <RenameBox format={format} row={row} onClose={closeRename} /> : <h3 className="m-0 text-lg leading-tight font-semibold [overflow-wrap:anywhere]">{row.title}</h3>}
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
      {row.unreadable ? <p className="m-0 text-destructive">File của {words.short} này bị sửa hỏng. Mở {words.review ?? "trang soát"} để xem cách sửa.</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {row.busy || row.unreadable ? (
          <Button disabled>Làm video với {words.short} này</Button>
        ) : (
          <Button asChild>
            <a href={`#/new/${encodeURIComponent(format.id)}/${encodeURIComponent(row.id)}`}>Làm video với {words.short} này</a>
          </Button>
        )}
        <Button variant="outline" disabled={row.busy || renaming} onClick={onRename}>
          Đổi tên
        </Button>
        {format.hasReview ? (
          <Button asChild variant="outline">
            <a href={reviewScriptHash(format.id, row.id)}>{capital(words.review ?? "soát")}</a>
          </Button>
        ) : null}
        {format.prepare ? (
          <Button variant="outline" disabled={row.busy} onClick={onRemake}>
            Nhập lại từ đầu
          </Button>
        ) : null}
        <Button variant="destructive-outline" className="ml-auto" disabled={row.busy} onClick={onDelete}>
          Xoá {words.short}
        </Button>
      </div>
      {listen.player}
    </Card>
  );
}

export function Scripts() {
  const formats = useFormats();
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
      load();
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setRemoving(false);
    }
  };

  const loading = !formats.data && !formats.error;
  const withRows = shown.map((f) => ({ format: f, rows: rows[f.id] }));
  const none = withRows.length > 0 && withRows.every((x) => x.rows?.length === 0);
  return (
    <Page
      title="Bài hát & bộ đố"
      actions={
        canAdd.length ? (
          <>
            {canAdd.map((f) => (
              <Button key={f.id} disabled={removing} onClick={() => setAdding({ format: f })}>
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
        {loading ? <Skeleton className="h-40 w-full" aria-hidden /> : null}
        {withRows.map(({ format, rows: its }) => (
          <section key={format.id} className="flex flex-col gap-3">
            {several ? <h2 className="m-0 text-lg font-semibold">{capital(format.words.script)}</h2> : null}
            {!its ? <Skeleton className="h-28 w-full" aria-hidden /> : null}
            {its?.length === 0 && !none ? (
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
            ? ` ${deleting.row.videos} video của ${deleting.format.words.short} này cũng bị xoá, cùng bản nháp và bản đẹp của chúng.`
            : ""}
        </p>
      </Confirm>
    </Page>
  );
}
