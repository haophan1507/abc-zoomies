// "Ghép video dài": finished videos joined into one long one (app/server/compilations.ts). Three places: the page that
// picks and orders the videos (#/join, and #/join/<id> to change one), the page of a joined video (#/compilation/<id>),
// and its cards at the bottom of the video board.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { ArrowDown, ArrowUp, ChevronRightIcon, Download, GripVertical, X } from "lucide-react";
import { Badge, Button, Checkbox, cn, EmptyState, Field, Input, Section, Stand, TextLink } from "@/ui";
import { api, asProblem } from "../api";
import { isActive, mediaUrl, timeText, useQueue, useSetTitles, useVideos, videoHash } from "../data";
import type { Job, Queue, VideoFile, VideoView } from "../data";
import { useLiveState } from "../live";
import { askToNotify, say, sayProblem, sayQueued } from "../notify";
import { Confirm, Page, PageLoading, Problem } from "../ui";
import { JobProgress } from "./Queue";
import { YoutubePanel } from "../YoutubePanel";
import { postedProblem, usedProblem } from "../sameName";
import { compilationKey, useYoutube, type YoutubeView } from "../youtube";

type Shown = { what: string; next: string; detail?: string };
type Quality = "draft" | "final";
type PartView = { videoId: string; title: string; setTitle: string; quality: Quality; file: string; at: number; seconds: number; state: "ok" | "changed" | "gone" | "new" };
export type CompilationView = {
  id: string;
  name: string;
  cards: boolean;
  parts: PartView[];
  file: string;
  made?: { at: number; seconds: number; how: string; cards: boolean; parts: { videoId: string; file: string; at: number }[] };
  createdAt: number;
  local?: VideoFile;
  rejoin: boolean;
};

// how long a card between two videos is (scripts/join.mjs CARD_SEC)
const CARD_SEC = 2;

export const compilationHash = (id: string) => `#/compilation/${encodeURIComponent(id)}`;
const editHash = (id: string) => `#/join/${encodeURIComponent(id)}`;
const pathOf = (id: string) => `/api/compilations/${encodeURIComponent(id)}`;

const loadCompilations = () => api.get<CompilationView[]>("/api/compilations");

// A part's state follows its video: read again when the videos change too.
export function useCompilations() {
  return useLiveState<CompilationView[]>(loadCompilations, { compilations: "reload", videos: "reload" });
}

// The join waiting or running for a compilation, and the last one that ended.
const joinsOf = (jobs: Job[] | undefined, id: string) => (jobs ?? []).filter((j) => j.kind === "join" && j.about === id);
const runningJoin = (q: Queue | undefined, id: string) => joinsOf(q?.jobs, id).find(isActive);
// a join that ended badly after the file was last made
function failedJoin(q: Queue | undefined, c: CompilationView): Job | undefined {
  const last = joinsOf(q?.jobs, c.id)
    .filter((j) => j.endedAt)
    .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0];
  return last && (last.state === "failed" || last.state === "interrupted" || last.state === "cancelled") && (last.endedAt ?? 0) > (c.made?.at ?? 0) ? last : undefined;
}

// 75 -> "1:15", 3725 -> "1:02:05"
export function clockText(sec: number): string {
  const s = Math.round(sec);
  const two = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

const QUALITY: Record<Quality, string> = { final: "bản đẹp", draft: "bản nháp" };
function QualityBadge({ quality }: { quality: Quality }) {
  return quality === "draft" ? <Badge variant="accent">bản nháp</Badge> : null;
}

// What a part says when its video changed since the join.
const PART_STATE: Record<PartView["state"], string | null> = { ok: null, changed: "đã làm lại", gone: "đã bị xoá", new: "chưa ghép" };

// --- the board ---

const JOINED_KEY = "abc.board.joined";

export function BoardCompilations({ queue }: { queue?: Queue }) {
  const { data, error } = useCompilations();
  // whether the person opened or closed the part themself, kept over a reload
  const [chosen, setChosen] = useState<boolean | null>(() => {
    try {
      const v = sessionStorage.getItem(JOINED_KEY);
      return v === null ? null : v === "1";
    } catch {
      return null;
    }
  });
  const choose = (o: boolean) => {
    setChosen(o);
    try {
      sessionStorage.setItem(JOINED_KEY, o ? "1" : "0");
    } catch {
      // kept while the page lives
    }
  };
  if (error) return <Problem {...asProblem(error)} />;
  if (!data?.length) return null;
  // one line like a track of the board; open on its own while there are few, or one is being joined or needs it again
  const busy = data.some((c) => runningJoin(queue, c.id) || (c.local && c.rejoin) || (!c.local && failedJoin(queue, c)));
  const open = chosen ?? (data.length <= 8 || busy);
  const made = data.filter((c) => c.local && !c.rejoin).length;
  const again = data.filter((c) => c.local && c.rejoin).length;
  const counts = [
    [made, "đã ghép"],
    [again, "cần ghép lại"],
    [data.length - made - again, "chưa ghép"],
  ] as const;
  return (
    <section className="rounded-lg border border-border bg-card/50">
      <h2 className="m-0">
        <button
          type="button"
          className="flex min-h-14 w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-4 py-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/35"
          aria-expanded={open}
          aria-controls="board-joined"
          onClick={() => choose(!open)}
        >
          <ChevronRightIcon className={cn("size-5 flex-none text-muted-foreground transition-transform", open && "rotate-90")} aria-hidden />
          <span className="text-lg leading-tight font-semibold">Video ghép</span>
          <span className="text-sm font-medium text-muted-foreground">{data.length} video</span>
          <span className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-normal text-muted-foreground">
            {counts.map(([n, what]) =>
              n ? (
                <span key={what}>
                  <span className="tabular-nums">{n}</span> {what}
                </span>
              ) : null,
            )}
          </span>
        </button>
      </h2>
      {open ? (
      <div id="board-joined" className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3 px-4 pt-1 pb-4">
        {[...data]
          .sort((a, b) => Math.max(b.createdAt, b.made?.at ?? 0) - Math.max(a.createdAt, a.made?.at ?? 0))
          .map((c) => {
            const job = runningJoin(queue, c.id);
            const failed = job ? undefined : failedJoin(queue, c);
            return (
              <article key={c.id} className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4">
                <a
                  className="group/title -m-1 flex flex-col gap-0.5 rounded-sm p-1 text-foreground no-underline outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
                  href={compilationHash(c.id)}
                >
                  <span className="font-semibold [overflow-wrap:anywhere] group-hover/title:text-accent-foreground group-hover/title:underline group-hover/title:underline-offset-3">{c.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {c.parts.length} phần{c.made ? ` · ${clockText(c.made.seconds)}` : ""}
                  </span>
                </a>
                {job ? null : failed && !c.local ? (
                  <p className="text-sm text-destructive">
                    Lần ghép trước {failed.state === "cancelled" ? "đã bị huỷ" : failed.state === "failed" ? "bị lỗi" : "bị ngắt"}.{" "}
                    <TextLink href="#/queue">Xem trong hàng đợi</TextLink>
                  </p>
                ) : c.local && c.rejoin ? (
                  <p className="text-sm font-semibold text-destructive">Cần ghép lại</p>
                ) : null}
                <div className="mt-auto flex flex-wrap gap-2">
                  {job ? (
                    <div className="w-full">
                      <JobProgress job={job} />
                    </div>
                  ) : (
                    <Button asChild variant={c.local ? "default" : "outline"} className="flex-auto">
                      <a href={compilationHash(c.id)}>{c.local ? "Xem video" : "Mở"}</a>
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
      </div>
      ) : null}
    </section>
  );
}

// --- picking and ordering ---

// A video that can be joined: its 1080p version when it has one, else its draft.
type Source = { id: string; title: string; setTitle: string; quality: Quality; file: VideoFile };
function sourceOf(v: VideoView, setTitle: string): Source | null {
  const q: Quality | null = v.local.final ? "final" : v.local.draft ? "draft" : null;
  return q ? { id: v.id, title: v.title, setTitle, quality: q, file: v.local[q]! } : null;
}

// The length of each file, asked of the server once per set of files.
function useLengths(files: string[]): Record<string, number | null> {
  const [lengths, setLengths] = useState<Record<string, number | null>>({});
  const key = [...files].sort().join("\n");
  useEffect(() => {
    if (!key) return;
    let live = true;
    api.post<Record<string, number | null>>("/api/compilations/lengths", { files: key.split("\n") }).then(
      (l) => live && setLengths(l),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [key]);
  return lengths;
}

// Why the name is red: another compilation has it, or a video on the channel (its own uploads apart).
const nameProblem = (others: string[], yt: YoutubeView | undefined, name: string, own?: { id: string }) =>
  usedProblem(others, name, "video ghép") ?? postedProblem(yt, name, own && compilationKey(own.id));

// "Ghép video dài": a new compilation, or (id) a new list for one.
export function JoinPage({ id }: { id?: string }) {
  const videos = useVideos();
  const comps = useCompilations();
  const title = useSetTitles((videos.data ?? []).map((v) => v.format));
  const editing = id ? comps.data?.find((c) => c.id === id) : undefined;
  if (videos.error) return <Page title="Ghép video dài">{<Problem {...asProblem(videos.error)} />}</Page>;
  if (!videos.data || (id && !comps.data)) return <PageLoading />;
  if (id && !editing) return <Missing />;
  const sources = videos.data
    .map((v) => sourceOf(v, title(v.format, v.set)))
    .filter((s): s is Source => s !== null)
    .sort((a, b) => b.file.at - a.file.at);
  return <Joiner key={id ?? "new"} sources={sources} others={(comps.data ?? []).filter((c) => c.id !== id).map((c) => c.name)} editing={editing} />;
}

function Joiner({ sources, others, editing }: { sources: Source[]; others: string[]; editing?: CompilationView }) {
  const { data: yt } = useYoutube();
  const [picked, setPicked] = useState<string[]>(() => (editing ? editing.parts.map((p) => p.videoId).filter((v) => sources.some((s) => s.id === v)) : []));
  const [name, setName] = useState(editing?.name ?? "");
  const [cards, setCards] = useState(editing?.cards ?? false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [said, setSaid] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement | null>());
  // the button to focus once the list is drawn in its new order
  const refocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (refocus.current) buttons.current.get(refocus.current)?.focus();
    refocus.current = null;
  }, [picked]);
  const lengths = useLengths(sources.map((s) => s.file.file));
  const byId = new Map(sources.map((s) => [s.id, s]));
  const chosen = picked.map((p) => byId.get(p)).filter((s): s is Source => Boolean(s));
  const known = chosen.map((s) => lengths[s.file.file]);
  const total = known.reduce<number>((t, l) => t + (l ?? 0), 0) + (cards && chosen.length > 1 ? (chosen.length - 1) * CARD_SEC : 0);
  const gone = editing ? editing.parts.filter((p) => !byId.has(p.videoId)) : [];
  const label = (s: Source) => `${s.title}, bộ ${s.setTitle}`;

  const toggle = (vid: string) => setPicked((p) => (p.includes(vid) ? p.filter((x) => x !== vid) : [...p, vid]));
  // from index `from` to index `to`; the focus stays on the button pressed (or the other one at the ends)
  const move = (from: number, to: number, focus?: "up" | "down") => {
    if (to < 0 || to >= picked.length || from === to) return;
    const vid = picked[from];
    setPicked((p) => {
      const next = [...p];
      next.splice(from, 1);
      next.splice(to, 0, vid);
      return next;
    });
    const s = byId.get(vid);
    if (s) setSaid(`${label(s)}: thứ ${to + 1} trên ${picked.length}.`);
    if (focus) {
      const other = focus === "up" ? "down" : "up";
      const edge = (focus === "up" && to === 0) || (focus === "down" && to === picked.length - 1);
      refocus.current = `${vid}:${edge ? other : focus}`;
    }
  };
  const onDrop = (e: DragEvent, to: number) => {
    e.preventDefault();
    if (dragging !== null) move(dragging, to);
    setDragging(null);
  };

  const start = async () => {
    askToNotify();
    setBusy(true);
    setProblem(null);
    try {
      const body = { name, cards, videoIds: picked };
      const c = editing ? await api.post<CompilationView>(`${pathOf(editing.id)}/join`, body) : await api.post<CompilationView>("/api/compilations", body);
      sayQueued([`Ghép video dài: ${c.name}`], Boolean(editing?.made));
      location.hash = compilationHash(c.id);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title={editing ? `Sửa danh sách: ${editing.name}` : "Ghép video dài"}>
      <div className="flex flex-col gap-5">
        <p className="-mt-2 text-muted-foreground">
          Chọn các video đã làm xong, xếp thứ tự rồi bấm "Bắt đầu ghép". Video có bản đẹp (1080p) thì dùng bản đẹp, chưa có thì dùng bản nháp. Không làm lại video nào, chỉ nối các
          file với nhau.
        </p>
        {problem ? <Problem {...problem} /> : null}
        {gone.length ? (
          <Problem
            what={`${gone.length === 1 ? "Một video" : `${gone.length} video`} của lần ghép trước không còn file trên máy: ${gone.map((p) => `${p.title}, bộ ${p.setTitle}`).join("; ")}.`}
            next={`${gone.length === 1 ? "Video đó" : "Các video đó"} đã được bỏ khỏi danh sách dưới đây.`}
          />
        ) : null}
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-6">
          <Section title="Video có sẵn">
            {sources.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {sources.map((s) => {
                  const on = picked.includes(s.id);
                  const len = lengths[s.file.file];
                  return (
                    <li key={s.id} className={cn("flex items-center gap-3 rounded-md border border-border px-3 py-2", on && "bg-muted")}>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold [overflow-wrap:anywhere]">{s.title}</div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                          <span>bộ {s.setTitle}</span>
                          {len ? <span className="tabular-nums">{clockText(len)}</span> : null}
                          <QualityBadge quality={s.quality} />
                        </div>
                      </div>
                      <Button size="sm" variant={on ? "outline" : "default"} aria-pressed={on} aria-label={`${on ? "Bỏ" : "Thêm"} ${label(s)}`} onClick={() => toggle(s.id)}>
                        {on ? "Bỏ" : "Thêm"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState title="Chưa có video nào làm xong." action={<TextLink href="#/">Về bảng video</TextLink>}>
                <p className="m-0">Làm bản nháp hay bản đẹp cho vài video trước, rồi quay lại đây để ghép chúng.</p>
              </EmptyState>
            )}
          </Section>

          <div className="flex flex-col gap-4">
            <Section title="Thứ tự ghép">
              {chosen.length ? (
                <ol className="m-0 flex list-none flex-col gap-2 p-0">
                  {chosen.map((s, i) => (
                    <li
                      key={s.id}
                      draggable
                      onDragStart={(e) => {
                        setDragging(i);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", s.id);
                      }}
                      onDragEnd={() => setDragging(null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => onDrop(e, i)}
                      className={cn("flex items-center gap-2 rounded-md border border-border bg-card px-2 py-2", dragging === i && "opacity-50")}
                    >
                      <GripVertical className="size-5 flex-none cursor-grab text-muted-foreground" aria-hidden />
                      <span className="w-6 flex-none text-center font-semibold tabular-nums">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold [overflow-wrap:anywhere]">{s.title}</div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                          <span>bộ {s.setTitle}</span>
                          {lengths[s.file.file] ? <span className="tabular-nums">{clockText(lengths[s.file.file]!)}</span> : null}
                          <QualityBadge quality={s.quality} />
                        </div>
                      </div>
                      <Button
                        ref={(el) => void buttons.current.set(`${s.id}:up`, el)}
                        size="icon-sm"
                        variant="ghost"
                        disabled={i === 0}
                        aria-label={`Đưa ${label(s)} lên`}
                        onClick={() => move(i, i - 1, "up")}
                      >
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button
                        ref={(el) => void buttons.current.set(`${s.id}:down`, el)}
                        size="icon-sm"
                        variant="ghost"
                        disabled={i === chosen.length - 1}
                        aria-label={`Đưa ${label(s)} xuống`}
                        onClick={() => move(i, i + 1, "down")}
                      >
                        <ArrowDown aria-hidden />
                      </Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Bỏ ${label(s)}`} onClick={() => toggle(s.id)}>
                        <X aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="m-0 text-muted-foreground">Bấm "Thêm" ở các video bên trái. Kéo thả, hoặc dùng nút mũi tên, để đổi thứ tự.</p>
              )}
              <p className="sr-only" aria-live="polite">
                {said}
              </p>
            </Section>

            <Section title="Ghép">
              <div className="flex items-start gap-2.5">
                <Checkbox id="join-cards" className="mt-0.5" checked={cards} onCheckedChange={(c) => setCards(c === true)} />
                <label htmlFor="join-cards" className="cursor-pointer">
                  Thẻ chuyển giữa các bài
                  <span className="block text-sm text-muted-foreground">Một thẻ màu {CARD_SEC} giây ghi tên bài tiếp theo, không có tiếng.</span>
                </label>
              </div>
              <Field label="Tên video ghép" hint="Tên trên bảng, cũng là tiêu đề điền sẵn khi đăng; đổi được sau." error={nameProblem(others, yt, name, editing)}>
                <Input value={name} maxLength={80} placeholder="Ví dụ: Tuyển tập bài hát chữ cái" onChange={(e) => setName(e.target.value)} />
              </Field>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-muted-foreground">Tổng thời lượng:</span>
                <strong className="text-lg tabular-nums">{chosen.length ? `${known.some((l) => !l) ? "khoảng " : ""}${clockText(total)}` : "—"}</strong>
                <span className="text-sm text-muted-foreground">{chosen.length ? `${chosen.length} video` : ""}</span>
              </div>
              <Button busy={busy} disabled={chosen.length < 2 || !name.trim()} onClick={() => void start()}>
                {editing ? "Ghép lại" : "Bắt đầu ghép"}
              </Button>
              {chosen.length < 2 || !name.trim() ? (
                <p className="-mt-1 text-sm text-muted-foreground">{chosen.length < 2 ? "Chọn ít nhất 2 video." : "Đặt tên cho video ghép."}</p>
              ) : null}
            </Section>
          </div>
        </div>
      </div>
    </Page>
  );
}

function Missing() {
  return (
    <Page title="Video ghép">
      <Problem
        what="Không tìm thấy video ghép này."
        next="Có thể nó vừa bị xoá. Quay về bảng video để chọn video khác."
        action={
          <Button asChild variant="outline">
            <a href="#/">Về bảng video</a>
          </Button>
        }
      />
    </Page>
  );
}

// --- one joined video ---

export function CompilationPage({ id }: { id: string }) {
  const { data, error } = useCompilations();
  const { data: queue } = useQueue();
  if (error && !data) return <Page title="Video ghép">{<Problem {...asProblem(error)} />}</Page>;
  if (!data) return <PageLoading />;
  const c = data.find((x) => x.id === id);
  if (!c) return <Missing />;
  return <Compilation c={c} queue={queue} />;
}

function Compilation({ c, queue }: { c: CompilationView; queue?: Queue }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [asking, setAsking] = useState(false);
  const job = runningJoin(queue, c.id);
  const failed = job ? undefined : failedJoin(queue, c);
  const gone = c.parts.some((p) => p.state === "gone");
  const act = async (name: string, call: () => Promise<unknown>) => {
    setBusy(name);
    setProblem(null);
    try {
      await call();
      return true;
    } catch (e) {
      setProblem(asProblem(e));
      sayProblem(asProblem(e));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const rejoin = () => {
    askToNotify();
    void act("join", async () => {
      await api.post(`${pathOf(c.id)}/join`, {});
      sayQueued([`Ghép video dài: ${c.name}`], Boolean(c.made));
    });
  };
  const remove = async () => {
    setAsking(false);
    if (await act("delete", () => api.del(pathOf(c.id)))) {
      say(`Đã xoá video ghép: ${c.name}`);
      location.hash = "#/";
    }
  };
  const download = `${c.name}.mp4`;
  const rejoinButton = gone ? (
    <Button asChild variant="default">
      <a href={editHash(c.id)}>Sửa danh sách rồi ghép lại</a>
    </Button>
  ) : (
    <Button variant={c.rejoin ? "default" : "outline"} busy={busy === "join"} disabled={Boolean(job)} onClick={rejoin}>
      Ghép lại
    </Button>
  );

  return (
    <Page
      title={c.name}
      rename={{ label: "Tên video ghép", name: c.name, same: async () => { const [all, yt] = await Promise.all([loadCompilations(), api.get<YoutubeView>("/api/youtube").catch(() => undefined)]); return (name) => nameProblem(all.filter((x) => x.id !== c.id).map((x) => x.name), yt, name, c); }, save: (name) => api.put(`${pathOf(c.id)}/name`, { name }) }}
      sub={
        <p>
          Video ghép · {c.parts.length} phần{c.made ? ` · ${clockText(c.made.seconds)}` : ""}
          {c.cards ? " · có thẻ chuyển giữa các bài" : ""}
        </p>
      }
    >
      <div className="flex flex-col gap-5">
        {problem ? <Problem {...problem} /> : null}
        <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6">
          <div className="flex min-w-0 flex-col gap-4">
            {c.local ? (
              <div>
                <Stand asChild>
                  {/* a plain page, not a Remotion composition: the browser's own player */}
                  {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
                  <video key={c.local.file + c.local.at} src={mediaUrl(c.local)} controls preload="metadata" />
                </Stand>
                <div className="mt-3 flex min-h-10 items-center gap-3">
                  <span className="font-semibold">Video ghép</span>
                  <span className="ml-auto text-sm text-muted-foreground">ghép {timeText(c.local.at)}</span>
                </div>
              </div>
            ) : (
              <Stand>
                <p>{job ? "Đang ghép…" : "Chưa có file video ghép."}</p>
                <p className="mt-1 font-normal text-media-foreground/70">{job ? "Video sẽ hiện ở đây khi ghép xong." : "Bấm \"Ghép lại\" để ghép."}</p>
              </Stand>
            )}
            {c.local && c.rejoin && !job ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-md bg-muted px-4 py-3">
                <span className="min-w-[200px] flex-1 font-semibold">
                  Cần ghép lại: {gone ? "một video trong danh sách đã bị xoá" : c.parts.some((p) => p.state === "changed") ? "một video trong danh sách đã được làm lại" : "danh sách đã đổi"} sau lần ghép này.
                </span>
                {rejoinButton}
              </div>
            ) : null}
            {failed ? (
              <Problem
                what={`Lần ghép ${timeText(failed.endedAt ?? 0)} ${failed.state === "cancelled" ? "đã bị huỷ" : failed.state === "failed" ? "bị lỗi" : "bị ngắt vì ứng dụng tắt"}.`}
                next={failed.problems[0] ?? "Bấm \"Ghép lại\" để thử lần nữa."}
                action={
                  <TextLink className="self-start" href="#/queue">
                    Xem trong hàng đợi
                  </TextLink>
                }
              />
            ) : null}
            <Section title="Các phần">
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {c.parts.map((p, i) => (
                  <li key={`${p.videoId}-${i}`} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                    <span className="w-6 flex-none text-center font-semibold tabular-nums">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      {p.state === "gone" ? (
                        <div className="font-semibold [overflow-wrap:anywhere]">{p.title}</div>
                      ) : (
                        <TextLink className="font-semibold [overflow-wrap:anywhere]" href={videoHash(p.videoId)}>
                          {p.title}
                        </TextLink>
                      )}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                        <span>bộ {p.setTitle}</span>
                        {p.seconds ? <span className="tabular-nums">{clockText(p.seconds)}</span> : null}
                        <span>{QUALITY[p.quality]}</span>
                      </div>
                    </div>
                    {PART_STATE[p.state] ? <Badge variant="destructive">{PART_STATE[p.state]}</Badge> : null}
                  </li>
                ))}
              </ol>
              {c.made ? <p className="m-0 text-sm text-muted-foreground">Cách ghép lần trước: {c.made.how}.</p> : null}
            </Section>
          </div>

          <aside className="flex flex-col gap-4">
            {job ? (
              <Section size="sm" title="Đang ghép">
                <JobProgress job={job} />
                <TextLink className="self-start text-sm" href="#/queue">
                  Xem trong hàng đợi
                </TextLink>
              </Section>
            ) : null}
            <Section size="sm" title="Làm tiếp">
              <div className="flex flex-col gap-2.5 [&>*]:w-full">
                {rejoinButton}
                {gone ? null : (
                  <Button asChild variant="outline">
                    <a href={editHash(c.id)}>Sửa danh sách</a>
                  </Button>
                )}
                {job ? <p className="-mt-1 text-sm text-muted-foreground">Đợi lần ghép đang chạy xong, hoặc huỷ nó trong hàng đợi.</p> : null}
              </div>
            </Section>
            {c.local ? (
              <Section size="sm" title="File trên máy">
                <Button asChild variant="outline" className="w-full">
                  <a href={`${mediaUrl(c.local)}&download=${encodeURIComponent(download)}`} download={download}>
                    <Download aria-hidden />
                    Tải về
                  </a>
                </Button>
              </Section>
            ) : null}
            <YoutubePanel
              ytKey={compilationKey(c.id)}
              whyNot={
                !c.local || !c.made
                  ? "Ghép xong rồi mới đăng được."
                  : c.made.parts.some((p) => p.file.endsWith("-draft.mp4"))
                    ? "Video ghép chỉ đăng được khi mọi phần đều là bản đẹp."
                    : undefined
              }
            />
            <Button variant="destructive-outline" className="w-full" busy={busy === "delete"} disabled={Boolean(job)} onClick={() => setAsking(true)}>
              Xoá video ghép
            </Button>
          </aside>
        </div>
      </div>
      <Confirm open={asking} title="Xoá video ghép này?" yes="Xoá video ghép" onYes={() => void remove()} onNo={() => setAsking(false)}>
        <p>File video ghép sẽ bị xoá khỏi máy, không lấy lại được. Dòng của nó vẫn còn trong Sổ video. Các video thành phần vẫn còn nguyên.</p>
      </Confirm>
    </Page>
  );
}
