// Bảng video: every video of this machine in the column of its stage, the videos of one track
// on one row. Each card has one main button, the next thing to do with that video.
import { useState } from "react";
import { api, asProblem } from "../api";
import { capital, isActive, orList, reviewHash, reviewText, useFormats, useQueue, useSetTitles, useVideos, videoHash, videoPath, wordsOf } from "../data";
import type { Format, FormatWords, Job, Queue, Stage, VideoView } from "../data";
import { askToNotify } from "../notify";
import { Button, Page, Problem } from "../ui";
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

function Card({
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
    <a className="btn btn-primary" href={reviewHash(video.id)}>
      {step}
    </a>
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
  if (video.job) main = job && isActive(job) ? <JobProgress job={job} /> : <div className="job-step">Đang chờ tới lượt…</div>;
  else if (video.stage === "review") main = video.review ? reviewButton : null;
  else if (done)
    main = (
      <div className="vcard-pair">
        <a className="btn btn-plain" href={videoHash(video.id)}>
          Xem bản nháp
        </a>
        {reviewButton}
      </div>
    );
  else if (video.stage === "ready")
    main = (
      <Button kind="primary" busy={busy} onClick={draft}>
        Làm bản nháp
      </Button>
    );
  else if (video.stage === "draft")
    main = (
      <a className="btn btn-primary" href={videoHash(video.id)}>
        Xem bản nháp
      </a>
    );
  else if (video.stage === "final")
    main = (
      <a className="btn btn-primary" href={videoHash(video.id)}>
        Xem video
      </a>
    );

  return (
    <article className={`vcard vcard-${video.stage}`}>
      <a className="vcard-link" href={videoHash(video.id)}>
        <span className="vcard-set">{setTitle}</span>
        <span className="vcard-sub">{video.title}</span>
        {showFormat ? <span className="tag vcard-format">{video.formatTitle}</span> : null}
      </a>
      {video.stage === "review" && !video.job ? (
        <div className="vcard-problems">
          <ul>
            {video.problems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {video.review ? null : <p>Nhờ chủ dự án sửa {words.short} này.</p>}
        </div>
      ) : null}
      {toReview ? (
        <p className="vcard-todo">
          {done ? `Bản nháp xong; ${toReview}.` : `${toReview[0].toUpperCase()}${toReview.slice(1)}.`}
          {/* in the review column the main button already leads there */}
          {done || video.stage === "review" ? null : (
            <>
              {" "}
              <a href={reviewHash(video.id)}>{step} →</a>
            </>
          )}
        </p>
      ) : null}
      {failed ? (
        <p className="vcard-failed">
          Lần làm trước {failed.state === "failed" ? "bị lỗi" : "bị ngắt"}. <a href="#/queue">Xem trong hàng đợi</a>
        </p>
      ) : null}
      {main ? <div className="vcard-main">{main}</div> : null}
    </article>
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
      <div className={`queue-line ${held ? "queue-line-held" : ""}`}>
        {running ? (
          <span>
            Đang làm: <strong>{running.title}</strong>
          </span>
        ) : null}
        {held ? (
          <span>
            <strong>{waiting.length} việc đang chờ.</strong> Hàng đợi đang dừng từ lúc ứng dụng mở lại.
          </span>
        ) : waiting.length ? (
          <span>{waiting.length} việc đang chờ</span>
        ) : null}
        <span className="queue-line-go">
          {held ? (
            <Button kind="primary" busy={busy} onClick={resume}>
              Chạy tiếp
            </Button>
          ) : null}
          <a href="#/queue">Mở hàng đợi →</a>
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
        <div className="coming">
          {jobs.map((j) => (
            <article key={j.id} className="vcard coming-card">
              <span className="vcard-set">{j.title}</span>
              <span className="vcard-sub">Video sẽ hiện trên bảng {when} và chọn được bộ chữ.</span>
              <div className="vcard-main">
                <JobProgress job={j} />
              </div>
            </article>
          ))}
        </div>
      ) : null}
      {ended.length ? (
        <ul className="jobs coming-ended">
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
    <a className="btn btn-primary" href="#/new">
      Làm video mới
    </a>
  );
  // the cards wait for the formats: their words come from them
  const all = formats.data ? videos.data : undefined;
  const list = all?.filter((v) => !several || !only || v.format === only);
  const coming = queue?.jobs.filter((j) => isActive(j) && !j.videoIds.length) ?? [];
  const endedHere = queue ? endedComing(queue.jobs) : [];
  return (
    <Page title="Video" actions={all?.length ? add : undefined}>
      {videos.error ? <Problem {...asProblem(videos.error)} /> : null}
      {formats.error ? <Problem {...asProblem(formats.error)} /> : null}
      {problem ? <Problem {...problem} /> : null}
      <QueueLine queue={queue} />
      {formats.data ? <Coming jobs={coming} ended={endedHere} all={queue?.jobs ?? []} formats={formats.data} /> : null}
      {several && all?.length ? (
        <div className="segmented format-pick" role="group" aria-label="Dạng video">
          {[{ id: "", title: "Tất cả" }, ...(formats.data ?? [])].map((f) => (
            <button key={f.id} type="button" aria-pressed={only === f.id} onClick={() => setOnly(f.id)}>
              {f.title}
            </button>
          ))}
        </div>
      ) : null}
      {all && !all.length && !coming.length && !endedHere.length ? (
        <div className="card empty empty-big">
          <div className="empty-mark" aria-hidden>
            ♪
          </div>
          <p className="empty-title">Chưa có video nào trên máy này.</p>
          <p className="hint">Chọn một {orList((formats.data ?? []).map((f) => f.words.script))} và một vài bộ chữ, ứng dụng sẽ làm bản nháp để bạn xem trước.</p>
          {add}
        </div>
      ) : null}
      {list?.length ? (
        <div className="board">
          <div className="board-head">
            {COLUMNS.map((c) => (
              <div key={c.stage} className={`board-col-title stage-${c.stage}`}>
                {c.title}
                <span className="board-count">{list.filter((v) => v.stage === c.stage).length}</span>
              </div>
            ))}
          </div>
          {rows(list).map((r) => (
            <section key={r.key} className="board-row">
              <h2 className="board-row-title">
                {r.title}
                <span className="board-row-sub">
                  {r.videos.length} video
                </span>
              </h2>
              <div className="board-cells">
                {COLUMNS.map((c) => (
                  <div key={c.stage} className="board-cell">
                    {r.videos
                      .filter((v) => v.stage === c.stage)
                      .map((v) => (
                        <Card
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
    </Page>
  );
}
