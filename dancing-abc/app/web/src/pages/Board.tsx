// Bảng video: every video of this machine, grouped by track. A track is one line saying how many of its videos are at
// each stage; opened, its cards sit in a grid, each naming its stage (a track with a job running or a video to look
// at again starts open). A filter above shows one stage only. Each card has one main button, the next thing to do.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { Badge, Button, Card, Checkbox, cn, EmptyState, Segment, Segmented, Skeleton, TextLink } from "@/ui";
import { api, asProblem } from "../api";
import { capital, isActive, orList, reviewHash, reviewText, useFormats, useQueue, useSetTitles, useVideos, videoHash, videoPath, wordsOf } from "../data";
import type { Format, FormatWords, Job, Queue, Stage, VideoView } from "../data";
import { askToNotify } from "../notify";
import { Confirm, Page, Problem } from "../ui";
import { BoardCompilations } from "./Compilations";
import { JobCard, JobProgress } from "./Queue";

type Shown = { what: string; next: string; detail?: string };

const COLUMNS: { stage: Stage; title: string }[] = [
  { stage: "review", title: "Cần xem lại" },
  { stage: "ready", title: "Sẵn sàng làm nháp" },
  { stage: "draft", title: "Có bản nháp" },
  { stage: "final", title: "Có bản đẹp" },
];

// The videos of one track (each format's tracks are rows of their own).
type Row = { key: string; title: string; videos: VideoView[] };

function rows(videos: VideoView[]): Row[] {
  const by = new Map<string, Row>();
  for (const v of videos) {
    const key = `${v.format}/${v.script}`;
    let r = by.get(key);
    if (!r) {
      r = { key, title: v.title, videos: [] };
      by.set(key, r);
    }
    r.videos.push(v);
  }
  // the track worked on last first
  const last = (r: Row) => Math.max(...r.videos.map((v) => Math.max(v.createdAt, v.local.draft?.at ?? 0, v.local.final?.at ?? 0)));
  return [...by.values()].sort((a, b) => last(b) - last(a));
}

// Which tracks the person opened or closed, kept over a reload of the page.
const OPENED_KEY = "abc.board.opened";
function loadOpened(): Record<string, boolean> {
  try {
    const o = JSON.parse(sessionStorage.getItem(OPENED_KEY) ?? "{}") as unknown;
    return o && typeof o === "object" ? (o as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}
// A board this small shows every track open.
const FEW_VIDEOS = 8;
const STAGE_ORDER: Record<Stage, number> = { review: 0, ready: 1, draft: 2, final: 3 };

// The last job of a video that ended badly, unless a file came after it or the job made this
// video's file before something else in it failed.
function lastFailure(v: VideoView, jobs: Job[]): Job | undefined {
  const mine = jobs.filter((j) => j.videoIds.includes(v.id) && j.endedAt).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0));
  const j = mine[0];
  const newest = Math.max(v.local.draft?.at ?? 0, v.local.final?.at ?? 0);
  const mineMade = [v.local.draft?.file, v.local.final?.file].some((f) => f && j?.files.some((p) => p.split("/").pop() === f));
  return j && (j.state === "failed" || j.state === "interrupted") && (j.endedAt ?? 0) > newest && !mineMade ? j : undefined;
}

// The job that just made this video's draft, while it is the video's last job and the script
// still has places to review: its "done" note offers the review step beside the draft.
function doneWithReview(v: VideoView, jobs: Job[]): Job | undefined {
  if (!v.review?.pending || !v.local.draft || v.stale.draft) return undefined;
  const j = jobs.filter((x) => x.videoIds.includes(v.id) && x.endedAt).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0];
  const draft = v.local.draft.file;
  return j?.state === "done" && j.files.some((p) => p.split(/[\\/]/).pop() === draft) ? j : undefined;
}

// How long a prepare job that ended badly with no video stays on the board (it stays in the queue).
const ENDED_COMING_MS = 24 * 60 * 60 * 1000;

// A prepare job for no video yet that failed, was cancelled or interrupted: shown until it is run
// again (a newer job of the same title) or removed.
function endedComing(jobs: Job[]): Job[] {
  const now = Date.now();
  return jobs.filter(
    (j) =>
      !j.videoIds.length &&
      j.kind !== "join" &&
      (j.state === "failed" || j.state === "cancelled" || j.state === "interrupted") &&
      now - (j.endedAt ?? 0) < ENDED_COMING_MS &&
      !jobs.some((k) => k !== j && k.title === j.title && k.createdAt > j.createdAt),
  );
}

// The stage's colour: the dot before its name (the filter, a track's line, a card).
const DOT: Record<Stage, string> = {
  review: "bg-stage-review",
  ready: "bg-stage-ready",
  draft: "bg-stage-draft",
  final: "bg-stage-final",
};

// A card on the board (a video, or a job standing in for one): the kit's card look, smaller.
function BoardCard({ children }: { children: ReactNode }) {
  return <article className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4">{children}</article>;
}

function VideoCard({
  video,
  setTitle,
  words,
  showFormat,
  queue,
  onProblem,
  pick,
}: {
  // a video whose final can be made now: the tick that puts it among those the group's button makes
  pick?: { checked: boolean; onChange: (checked: boolean) => void };
  video: VideoView;
  setTitle: string;
  words: FormatWords;
  // the project has several formats: the card names its own
  showFormat: boolean;
  queue?: Queue;
  onProblem: (p: Shown | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const job = video.job ? queue?.jobs.find((j) => j.id === video.job) : undefined;
  const failed = !video.job && queue ? lastFailure(video, queue.jobs) : undefined;
  const toReview = reviewText(words, video.review);
  const done = !video.job && queue ? doneWithReview(video, queue.jobs) : undefined;
  const step = capital(words.review ?? "");
  const reviewButton = (
    <Button asChild variant="outline" className="flex-auto">
      <a href={reviewHash(video.id)}>{step}</a>
    </Button>
  );

  const draft = async () => {
    askToNotify();
    setBusy(true);
    onProblem(null);
    try {
      await api.post(`${videoPath(video.id)}/render`, { quality: "draft" });
    } catch (e) {
      const p = asProblem(e);
      onProblem({ ...p, what: `${video.title}, bộ ${setTitle}: ${p.what}` });
    } finally {
      setBusy(false);
    }
  };

  let main = null;
  if (video.job)
    main = (
      <div className="w-full">
        <JobProgress job={job && isActive(job) ? job : undefined} />
      </div>
    );
  else if (video.stage === "review") main = video.review ? reviewButton : null;
  else if (done)
    main = (
      <>
        <Button asChild variant="outline" className="flex-auto">
          <a href={videoHash(video.id)}>Xem bản nháp</a>
        </Button>
        {reviewButton}
      </>
    );
  else if (video.stage === "ready")
    main = (
      <Button variant="outline" className="flex-auto" busy={busy} onClick={draft}>
        Làm bản nháp
      </Button>
    );
  else if (video.stage === "draft")
    main = (
      <Button asChild variant="outline" className="flex-auto">
        <a href={videoHash(video.id)}>Xem bản nháp</a>
      </Button>
    );
  else if (video.stage === "final")
    main = (
      <Button asChild variant="outline" className="flex-auto">
        <a href={videoHash(video.id)}>Xem video</a>
      </Button>
    );

  return (
    <BoardCard>
      <a className="group/title -m-1 flex flex-col gap-0.5 rounded-sm p-1 text-foreground no-underline outline-none focus-visible:ring-3 focus-visible:ring-ring/35" href={videoHash(video.id)}>
        <span className="font-semibold [overflow-wrap:anywhere] group-hover/title:text-accent-foreground group-hover/title:underline group-hover/title:underline-offset-3">
          {setTitle}
        </span>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span className={cn("size-2 flex-none rounded-full", DOT[video.stage])} aria-hidden />
          {COLUMNS.find((c) => c.stage === video.stage)?.title}
        </span>
        {showFormat ? (
          <Badge variant="secondary" className="mt-1 text-muted-foreground">
            {video.formatTitle}
          </Badge>
        ) : null}
      </a>
      {video.stage === "review" && !video.job ? (
        <div className="text-sm">
          <ul className="mb-1.5 list-disc pl-4 text-destructive">
            {video.problems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {video.review ? null : <p className="text-muted-foreground">Nhờ chủ dự án sửa {words.short} này.</p>}
        </div>
      ) : null}
      {toReview ? (
        <p className="text-sm text-destructive">
          {done ? `Bản nháp xong; ${toReview}.` : `${toReview[0].toUpperCase()}${toReview.slice(1)}.`}
          {/* in the review column the main button already leads there */}
          {done || video.stage === "review" ? null : (
            <>
              {" "}
              <TextLink href={reviewHash(video.id)}>{step} →</TextLink>
            </>
          )}
        </p>
      ) : null}
      {failed ? (
        <p className="text-sm text-destructive">
          Lần làm trước {failed.state === "failed" ? "bị lỗi" : "bị ngắt"}.{" "}
          <TextLink href="#/queue">Xem trong hàng đợi</TextLink>
        </p>
      ) : null}
      {pick ? (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={pick.checked} onCheckedChange={(c) => pick.onChange(c === true)} />
          Chọn làm bản đẹp
        </label>
      ) : null}
      {main ? <div className="mt-auto flex flex-wrap gap-2">{main}</div> : null}
    </BoardCard>
  );
}

function QueueLine({ queue }: { queue?: Queue }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  const running = queue?.jobs.find((j) => j.state === "running");
  const waiting = queue?.jobs.filter((j) => j.state === "waiting") ?? [];
  // waiting jobs of a lane paused at start-up do not run until asked
  const held = waiting.some((j) => queue?.paused.includes(j.lane));
  if (!running && !waiting.length) return null;
  const resume = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await api.post("/api/jobs/resume");
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div
        className={cn(
          "flex min-h-13 flex-wrap items-center gap-x-5 gap-y-1.5 rounded-md border px-4 py-2",
          held ? "border-warning/30 bg-warning-soft" : "border-border bg-card",
        )}
      >
        {running ? (
          <span className="min-w-0">
            Đang làm: <strong>{running.title}</strong>
          </span>
        ) : null}
        {held ? (
          <span>
            <strong>{waiting.length} việc đang chờ.</strong> Hàng đợi đang dừng từ lúc ứng dụng mở lại.
          </span>
        ) : waiting.length ? (
          <span className="text-muted-foreground">{waiting.length} việc đang chờ</span>
        ) : null}
        <span className="ml-auto flex items-center gap-4">
          {held ? (
            <Button busy={busy} onClick={resume}>
              Chạy tiếp
            </Button>
          ) : null}
          <TextLink className="inline-flex min-h-9 items-center px-1 no-underline hover:underline" href="#/queue">
            Mở hàng đợi →
          </TextLink>
        </span>
      </div>
      {problem ? <Problem {...problem} /> : null}
    </>
  );
}

// A new track being made with "let the app choose" has no video yet: its job stands in for it,
// and one that ended badly stays with its problem, "Chạy lại" and "Xoá khỏi danh sách".
function Coming({ jobs, ended, all, formats }: { jobs: Job[]; ended: Job[]; all: Job[]; formats: Format[] }) {
  if (!jobs.length && !ended.length) return null;
  // a job does not say its format: the words of the one format that makes scripts, if there is just one
  const makers = formats.filter((f) => f.prepare);
  const w = makers.length === 1 ? makers[0].words : null;
  const when = w ? `khi ${w.machine} xong ${w.short}` : "khi việc này xong";
  return (
    <>
      {jobs.length ? (
        <div className="grid grid-cols-2 gap-3">
          {jobs.map((j) => (
            <BoardCard key={j.id}>
              <span className="font-semibold [overflow-wrap:anywhere]">{j.title}</span>
              <span className="text-sm text-muted-foreground">Video sẽ hiện trên bảng {when} và chọn được bộ chữ.</span>
              <div className="mt-auto">
                <JobProgress job={j} />
              </div>
            </BoardCard>
          ))}
        </div>
      ) : null}
      {ended.length ? (
        <ul className="flex flex-col gap-3">
          {ended.map((j) => (
            <JobCard key={j.id} job={j} explaining={all.find((a) => a.kind === "explain" && a.about === j.id && isActive(a))} />
          ))}
        </ul>
      ) : null}
    </>
  );
}

export function Board() {
  const videos = useVideos();
  const formats = useFormats();
  const { data: queue } = useQueue();
  const title = useSetTitles((videos.data ?? []).map((v) => v.format));
  const [problem, setProblem] = useState<Shown | null>(null);
  // "" = every format; the choice is offered only when the project has several
  const [only, setOnly] = useState("");
  const several = (formats.data?.length ?? 0) > 1;
  // "" = every stage
  const [stage, setStage] = useState<Stage | "">("");
  // the tracks the person opened or closed themself (the others open on their own: see `opens`)
  const [opened, setOpened] = useState<Record<string, boolean>>(loadOpened);
  useEffect(() => {
    try {
      sessionStorage.setItem(OPENED_KEY, JSON.stringify(opened));
    } catch {
      // kept while the page lives
    }
  }, [opened]);

  // "Xoá cả N video": the track whose videos the person asked to delete, until they answer
  const [asking, setAsking] = useState<Row | null>(null);
  const [removing, setRemoving] = useState(false);
  const removeAll = async () => {
    const row = asking;
    if (!row) return;
    setAsking(null);
    setRemoving(true);
    setProblem(null);
    const failed: Shown[] = [];
    for (const v of row.videos) {
      try {
        await api.del(`${videoPath(v.id)}?files=1`);
      } catch (e) {
        const p = asProblem(e);
        failed.push({ ...p, what: `${title(v.format, v.set)}: ${p.what}` });
      }
    }
    setRemoving(false);
    if (failed.length) setProblem({ what: `Còn ${failed.length} video chưa xoá được. ${failed.map((f) => f.what).join(" ")}`, next: failed[0].next });
  };

  // a video that has a draft and no final yet, and nothing running or waiting, can be ticked; the group's button makes
  // the finals of the ticked ones, one job each
  const waitsForFinal = (r: Row) => r.videos.filter((v) => v.stage === "draft" && !queue?.jobs.some((j) => isActive(j) && j.videoIds.includes(v.id)));
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const tick = (ids: string[], on: boolean) =>
    setPicked((old) => {
      const next = new Set(old);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const pickedOf = (r: Row) => waitsForFinal(r).filter((v) => picked.has(v.id));
  const [finishing, setFinishing] = useState<string | null>(null);
  const finishAll = async (r: Row) => {
    setFinishing(r.key);
    setProblem(null);
    askToNotify();
    const failed: Shown[] = [];
    for (const v of pickedOf(r)) {
      try {
        await api.post(`${videoPath(v.id)}/render`, { quality: "final" });
        tick([v.id], false);
      } catch (e) {
        const p = asProblem(e);
        failed.push({ ...p, what: `${title(v.format, v.set)}: ${p.what}` });
      }
    }
    setFinishing(null);
    if (failed.length) setProblem({ what: `Còn ${failed.length} video chưa xếp được vào hàng đợi. ${failed.map((f) => f.what).join(" ")}`, next: failed[0].next });
  };

  const add = (
    <Button asChild>
      <a href="#/new">Làm video mới</a>
    </Button>
  );
  const join = (
    <Button asChild variant="outline">
      <a href="#/join">Ghép video dài</a>
    </Button>
  );
  // the cards wait for the formats: their words come from them
  const all = formats.data ? videos.data : undefined;
  const list = all?.filter((v) => !several || !only || v.format === only);
  // a join ("Ghép video dài") is for no video either: its card is with the joined videos
  const coming = queue?.jobs.filter((j) => isActive(j) && !j.videoIds.length && j.kind !== "join") ?? [];
  const endedHere = queue ? endedComing(queue.jobs) : [];
  return (
    <Page
      title="Video"
      actions={
        all?.length ? (
          <>
            {join}
            {add}
          </>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-5">
        {videos.error ? <Problem {...asProblem(videos.error)} /> : null}
        {formats.error ? <Problem {...asProblem(formats.error)} /> : null}
        {problem ? <Problem {...problem} /> : null}
        <QueueLine queue={queue} />
        {formats.data ? <Coming jobs={coming} ended={endedHere} all={queue?.jobs ?? []} formats={formats.data} /> : null}
        {several && all?.length ? (
          <Segmented label="Dạng video">
            {[{ id: "", title: "Tất cả" }, ...(formats.data ?? [])].map((f) => (
              <Segment key={f.id} pressed={only === f.id} onClick={() => setOnly(f.id)}>
                {f.title}
              </Segment>
            ))}
          </Segmented>
        ) : null}
        {/* while the videos and their formats load: where the board will be */}
        {!all && !videos.error && !formats.error ? <Skeleton className="h-60 w-full" aria-hidden /> : null}
        {all && !all.length && !coming.length && !endedHere.length ? (
          <Card className="py-0">
            <EmptyState big mark="♪" title="Chưa có video nào trên máy này." action={add}>
              <p>Chọn một {orList((formats.data ?? []).map((f) => f.words.script))} và một vài bộ chữ, ứng dụng sẽ làm bản nháp để bạn xem trước.</p>
            </EmptyState>
          </Card>
        ) : null}
        {list?.length ? (
          <div className="flex flex-col gap-3">
            <Segmented label="Lọc theo giai đoạn">
              {[{ stage: "" as const, title: "Tất cả" }, ...COLUMNS].map((c) => (
                <Segment key={c.stage} pressed={stage === c.stage} onClick={() => setStage(c.stage)}>
                  {c.stage ? <span className={cn("mr-1.5 inline-block size-2.5 rounded-full", DOT[c.stage])} aria-hidden /> : null}
                  {c.title}{" "}
                  <span className="text-muted-foreground tabular-nums">{c.stage ? list.filter((v) => v.stage === c.stage).length : list.length}</span>
                </Segment>
              ))}
            </Segmented>
            {stage && !list.some((v) => v.stage === stage) ? (
              <Card className="py-0">
                <EmptyState
                  title="Không có video nào ở giai đoạn này."
                  action={
                    <Button variant="outline" onClick={() => setStage("")}>
                      Bỏ lọc
                    </Button>
                  }
                />
              </Card>
            ) : null}
            {rows(list).map((r, _i, every) => {
              const shown = r.videos.filter((v) => !stage || v.stage === stage).sort((a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage]);
              if (!shown.length) return null;
              // open on its own: a filter is on, the board is small, or something here is running or waits to be looked at
              const opens = !!stage || every.length === 1 || list.length <= FEW_VIDEOS || r.videos.some((v) => v.job || v.stage === "review");
              const open = opened[r.key] ?? opens;
              const body = `track-${r.key}`;
              const can = waitsForFinal(r);
              const chosen = can.filter((v) => picked.has(v.id));
              return (
                <section key={r.key} className="rounded-lg border border-border bg-card/50">
                  <h2 className="m-0">
                    <button
                      type="button"
                      className="flex min-h-14 w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-4 py-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/35"
                      aria-expanded={open}
                      aria-controls={body}
                      onClick={() => setOpened((o) => ({ ...o, [r.key]: !open }))}
                    >
                      <ChevronRightIcon className={cn("size-5 flex-none text-muted-foreground transition-transform", open && "rotate-90")} aria-hidden />
                      <span className="text-lg leading-tight font-semibold">{r.title}</span>
                      <span className="text-sm font-medium text-muted-foreground">{r.videos.length} video</span>
                      <span className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-normal text-muted-foreground">
                        {COLUMNS.map((c) => {
                          const n = r.videos.filter((v) => v.stage === c.stage).length;
                          return n ? (
                            <span key={c.stage} className="flex items-center gap-1.5">
                              <span className={cn("size-2.5 flex-none rounded-full", DOT[c.stage])} aria-hidden />
                              <span className="tabular-nums">{n}</span> {c.title.toLowerCase()}
                            </span>
                          ) : null;
                        })}
                      </span>
                    </button>
                  </h2>
                  {open ? (
                    <div id={body} className="flex flex-col gap-3 px-4 pt-1 pb-4">
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
                        {shown.map((v) => (
                          <VideoCard
                            key={v.id}
                            video={v}
                            setTitle={title(v.format, v.set)}
                            words={wordsOf(formats.data, v.format)}
                            showFormat={several}
                            queue={queue}
                            onProblem={setProblem}
                            pick={can.includes(v) ? { checked: picked.has(v.id), onChange: (on) => tick([v.id], on) } : undefined}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {can.length ? (
                          <label className="mr-auto flex cursor-pointer items-center gap-2 text-sm">
                            <Checkbox checked={chosen.length === can.length} onCheckedChange={(c) => tick(can.map((v) => v.id), c === true)} />
                            Chọn tất cả bản nháp ({can.length})
                          </label>
                        ) : null}
                        {can.length ? (
                          <Button variant="outline" size="sm" disabled={!chosen.length} busy={finishing === r.key} onClick={() => void finishAll(r)}>
                            {chosen.length ? `Làm bản đẹp cho ${chosen.length} video đã chọn` : "Làm bản đẹp cho video đã chọn"}
                          </Button>
                        ) : null}
                        <Button variant="destructive-outline" size="sm" busy={removing} onClick={() => setAsking(r)}>
                          Xoá cả {r.videos.length} video này
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : null}
        {all ? <BoardCompilations queue={queue} /> : null}
      </div>
      <Confirm open={Boolean(asking)} title={`Xoá cả ${asking?.videos.length ?? 0} video của "${asking?.title ?? ""}" trên máy?`} yes="Xoá hết" onYes={() => void removeAll()} onNo={() => setAsking(null)}>
        <p>
          {asking?.videos.some((v) => v.local.draft || v.local.final)
            ? "Bản nháp và bản đẹp của các video này sẽ bị xoá khỏi máy, không lấy lại được. Muốn xem lại thì phải làm lại. "
            : "Các video này sẽ bị bỏ khỏi bảng. "}
          {capital(wordsOf(formats.data, asking?.videos[0]?.format ?? "").script)} vẫn còn.
        </p>
      </Confirm>
    </Page>
  );
}
