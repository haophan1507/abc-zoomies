// Bảng video: every video of this machine in the column of its stage, the videos of one track
// on one row. Each card has one main button, the next thing to do with that video.
import { useState } from "react";
import type { ReactNode } from "react";
import { Badge, Button, Card, EmptyState, Skeleton, cn } from "@/ui";
import { api, asProblem } from "../api";
import { capital, isActive, orList, reviewHash, reviewText, useFormats, useQueue, useSetTitles, useVideos, videoHash, videoPath, wordsOf } from "../data";
import type { Format, FormatWords, Job, Queue, Stage, VideoView } from "../data";
import { askToNotify } from "../notify";
import { Page, Problem } from "../ui";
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
      (j.state === "failed" || j.state === "cancelled" || j.state === "interrupted") &&
      now - (j.endedAt ?? 0) < ENDED_COMING_MS &&
      !jobs.some((k) => k !== j && k.title === j.title && k.createdAt > j.createdAt),
  );
}

// A link in a line of text (the kit's preflight leaves links in the text's colour).
const LINK =
  "rounded-sm text-accent-foreground underline underline-offset-3 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/35";

// The stage's colour: a card's top edge, a column's dot.
const EDGE: Record<Stage, string> = {
  review: "border-t-stage-review",
  ready: "border-t-stage-ready",
  draft: "border-t-stage-draft",
  final: "border-t-stage-final",
};
const DOT: Record<Stage, string> = {
  review: "bg-stage-review",
  ready: "bg-stage-ready",
  draft: "bg-stage-draft",
  final: "bg-stage-final",
};

// A card on the board (a video, or a job standing in for one): the kit's card look, smaller, the stage's colour on top.
function BoardCard({ edge, children }: { edge: string; children: ReactNode }) {
  return <article className={cn("flex min-w-0 flex-col gap-3 rounded-md border border-t-4 border-border bg-card p-4 shadow-card", edge)}>{children}</article>;
}

// "Đang chờ tới lượt…" as the queue's own job lines say it.
function Waiting() {
  return <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-muted-foreground">Đang chờ tới lượt…</div>;
}

function VideoCard({
  video,
  setTitle,
  words,
  showFormat,
  queue,
  onProblem,
}: {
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
    <Button asChild className="flex-auto">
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
  if (video.job) main = <div className="w-full">{job && isActive(job) ? <JobProgress job={job} /> : <Waiting />}</div>;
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
      <Button className="flex-auto" busy={busy} onClick={draft}>
        Làm bản nháp
      </Button>
    );
  else if (video.stage === "draft")
    main = (
      <Button asChild className="flex-auto">
        <a href={videoHash(video.id)}>Xem bản nháp</a>
      </Button>
    );
  else if (video.stage === "final")
    main = (
      <Button asChild className="flex-auto">
        <a href={videoHash(video.id)}>Xem video</a>
      </Button>
    );

  return (
    <BoardCard edge={EDGE[video.stage]}>
      <a className="group/title -m-1 flex flex-col gap-0.5 rounded-sm p-1 text-foreground no-underline outline-none focus-visible:ring-3 focus-visible:ring-ring/35" href={videoHash(video.id)}>
        <span className="font-bold [overflow-wrap:anywhere] group-hover/title:text-accent-foreground group-hover/title:underline group-hover/title:underline-offset-3">
          {setTitle}
        </span>
        <span className="text-sm text-muted-foreground">{video.title}</span>
        {showFormat ? (
          <Badge variant="secondary" className="mt-1 text-muted-foreground">
            {video.formatTitle}
          </Badge>
        ) : null}
      </a>
      {video.stage === "review" && !video.job ? (
        <div className="text-sm">
          <ul className="mb-1.5 list-disc pl-4.5 text-destructive">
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
              <a className={LINK} href={reviewHash(video.id)}>
                {step} →
              </a>
            </>
          )}
        </p>
      ) : null}
      {failed ? (
        <p className="text-sm text-destructive">
          Lần làm trước {failed.state === "failed" ? "bị lỗi" : "bị ngắt"}.{" "}
          <a className={LINK} href="#/queue">
            Xem trong hàng đợi
          </a>
        </p>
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
          "flex min-h-13 flex-wrap items-center gap-x-5 gap-y-1.5 rounded-md border px-4.5 py-2",
          held ? "border-[#f7cfb4] bg-accent" : "border-border bg-card",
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
          <a className={cn(LINK, "inline-flex min-h-9 items-center px-1 font-semibold no-underline hover:underline")} href="#/queue">
            Mở hàng đợi →
          </a>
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
        <div className="grid grid-cols-2 gap-3.5">
          {jobs.map((j) => (
            <BoardCard key={j.id} edge={EDGE.draft}>
              <span className="font-bold [overflow-wrap:anywhere]">{j.title}</span>
              <span className="text-sm text-muted-foreground">Video sẽ hiện trên bảng {when} và chọn được bộ chữ.</span>
              <div className="mt-auto">
                <JobProgress job={j} />
              </div>
            </BoardCard>
          ))}
        </div>
      ) : null}
      {ended.length ? (
        <ul className="flex flex-col gap-3.5">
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

  const add = (
    <Button asChild>
      <a href="#/new">Làm video mới</a>
    </Button>
  );
  // the cards wait for the formats: their words come from them
  const all = formats.data ? videos.data : undefined;
  const list = all?.filter((v) => !several || !only || v.format === only);
  const coming = queue?.jobs.filter((j) => isActive(j) && !j.videoIds.length) ?? [];
  const endedHere = queue ? endedComing(queue.jobs) : [];
  return (
    <Page title="Video" actions={all?.length ? add : undefined}>
      <div data-ui className="flex flex-col gap-5">
        {videos.error ? <Problem {...asProblem(videos.error)} /> : null}
        {formats.error ? <Problem {...asProblem(formats.error)} /> : null}
        {problem ? <Problem {...problem} /> : null}
        <QueueLine queue={queue} />
        {formats.data ? <Coming jobs={coming} ended={endedHere} all={queue?.jobs ?? []} formats={formats.data} /> : null}
        {several && all?.length ? (
          <div className="inline-flex w-fit gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Dạng video">
            {[{ id: "", title: "Tất cả" }, ...(formats.data ?? [])].map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={only === f.id}
                onClick={() => setOnly(f.id)}
                className="min-h-10 cursor-pointer rounded-md px-4.5 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/35 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-[0_1px_3px_rgba(42,40,51,0.12)]"
              >
                {f.title}
              </button>
            ))}
          </div>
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
          <div>
            {/* the columns' names stay in view under the top bar */}
            <div className="sticky top-[59px] z-5 grid grid-cols-4 gap-3.5 border-b border-border bg-background py-2.5">
              {COLUMNS.map((c) => (
                <div key={c.stage} className="flex items-center gap-2 text-[15px] font-bold text-muted-foreground">
                  <span className={cn("size-2.5 flex-none rounded-full", DOT[c.stage])} aria-hidden />
                  {c.title}
                  <Badge variant="secondary" className="min-w-6 px-1.75 text-muted-foreground tabular-nums">
                    {list.filter((v) => v.stage === c.stage).length}
                  </Badge>
                </div>
              ))}
            </div>
            {rows(list).map((r) => (
              <section key={r.key} className="border-b border-border pt-4.5 pb-5.5">
                <h2 className="mb-3 flex items-baseline gap-2.5 text-xl font-bold">
                  {r.title}
                  <span className="text-[15px] font-medium text-muted-foreground">{r.videos.length} video</span>
                </h2>
                <div className="grid grid-cols-4 gap-3.5">
                  {COLUMNS.map((c) => (
                    <div key={c.stage} className="flex min-h-6 min-w-0 flex-col gap-3 rounded-md empty:border empty:border-dashed empty:border-border">
                      {r.videos
                        .filter((v) => v.stage === c.stage)
                        .map((v) => (
                          <VideoCard
                            key={v.id}
                            video={v}
                            setTitle={title(v.format, v.set)}
                            words={wordsOf(formats.data, v.format)}
                            showFormat={several}
                            queue={queue}
                            onProblem={setProblem}
                          />
                        ))}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : null}
      </div>
    </Page>
  );
}
