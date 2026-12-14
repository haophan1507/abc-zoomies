// Hàng đợi: every job of this machine, by lane, newest work first; cancel, run again, remove, ask
// Claude why a job failed. After the app was closed with jobs waiting, a band asks before they run on.
import { useState } from "react";
import { api, asProblem } from "../api";
import { etaText, hasEnded, isActive, lengthText, STATE, timeText, useClaude, useFormats, useQueue, useStepFigure, videoHash } from "../data";
import type { Job, Lane } from "../data";
import { Button, Confirm, Details, Page, Problem, Progress } from "../ui";

type Shown = { what: string; next: string; detail?: string };

// The bar, the step and the time left of a waiting or running job.
export function JobProgress({ job }: { job: Job }) {
  const figure = useStepFigure(job);
  if (job.state === "waiting") return <div className="job-step">Đang chờ tới lượt…</div>;
  const eta = etaText(job.etaSec);
  return (
    <div className="job-progress">
      <Progress pct={figure} label={job.title} />
      <div className="job-step">
        <span>{job.step ? `Đang ${job.step[0].toLowerCase()}${job.step.slice(1)}` : "Đang bắt đầu"}</span>
        {figure !== undefined ? <span className="job-pct">{Math.floor(figure * 100)}%</span> : null}
        {eta ? <span className="job-eta">{eta}</span> : null}
      </div>
    </div>
  );
}

const LANES: { lane: Lane; title: string; always: boolean }[] = [
  { lane: "machine", title: "Đang làm trên máy", always: true },
  { lane: "net", title: "Đang tải lên", always: false },
  { lane: "claude", title: "Claude", always: false },
];

// running, then waiting in the order they run, then the ended ones newest first
function order(jobs: Job[]): Job[] {
  const rank = (j: Job) => (j.state === "running" ? 0 : j.state === "waiting" ? 1 : 2);
  return [...jobs].sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? (b.endedAt ?? 0) - (a.endedAt ?? 0) : a.createdAt - b.createdAt));
}

function ended(job: Job): string {
  if (!job.endedAt) return "";
  const took = job.startedAt ? `, mất ${lengthText(job.endedAt - job.startedAt)}` : "";
  return `${STATE[job.state][0].toUpperCase()}${STATE[job.state].slice(1)} ${timeText(job.endedAt)}${took}.`;
}

// Under a failed job: Claude's explanation, if asked for, and the button that asks (again).
// `asking`: the Claude job working on it now.
function Explain({ job, asking }: { job: Job; asking?: Job }) {
  const claude = useClaude();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  const ask = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await api.post(`/api/jobs/${encodeURIComponent(job.id)}/explain`);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  const ready = claude?.ready === true;
  return (
    <div className="explain">
      {asking ? (
        <div className="claude-said">
          <div className="claude-said-head">
            <span className="claude-label">Claude</span>
            <span>{asking.state === "waiting" ? "đang chờ tới lượt…" : "đang xem việc này… (chữ Claude đang viết hiện ở mục Claude bên dưới)"}</span>
          </div>
        </div>
      ) : job.explain ? (
        <div className="claude-said">
          <div className="claude-said-head">
            <span className="claude-label">Claude</span>
            <span>{timeText(job.explain.at)}</span>
          </div>
          <p className="claude-text">{job.explain.text}</p>
        </div>
      ) : null}
      <div className="explain-ask">
        <Button disabled={!ready || !!asking} busy={busy} onClick={ask}>
          {job.explain ? "Nhờ Claude xem lại" : "Nhờ Claude xem lỗi này"}
        </Button>
        <span className="explain-note">
          Gửi cho Claude: tên việc, bước đang làm và phần cuối nhật ký của việc này.
          {claude && !ready ? (
            <>
              {" "}
              {claude.reason === "login" ? "Claude Code trên máy này chưa đăng nhập" : "Máy này chưa có Claude Code"}: xem cách sửa ở{" "}
              <a href="#/settings">Cài đặt</a>.
            </>
          ) : null}
        </span>
      </div>
      {problem ? <Problem {...problem} /> : null}
    </div>
  );
}

export function JobCard({ job, explaining }: { job: Job; explaining?: Job }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [asking, setAsking] = useState(false);

  const act = async (name: string, call: () => Promise<unknown>) => {
    setBusy(name);
    setProblem(null);
    try {
      await call();
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };
  const path = `/api/jobs/${encodeURIComponent(job.id)}`;
  const done = hasEnded(job.state);
  const video = job.state === "done" && job.videoIds.length === 1 ? job.videoIds[0] : null;

  return (
    <li className={`card job job-${job.state}`}>
      <div className="job-head">
        <div className="job-title">{job.title}</div>
        <span className={`badge badge-${job.state}`}>{STATE[job.state]}</span>
      </div>

      {done ? null : <JobProgress job={job} />}
      {done ? <div className="job-when">{ended(job)}</div> : null}

      {job.state === "failed" ? (
        <div className="job-problems">
          {job.problems.length ? (
            job.problems.map((p, i) => <Problem key={i} what={p} next="Sửa chỗ trên rồi bấm 'Chạy lại'." />)
          ) : (
            <Problem what="Việc này dừng giữa chừng vì lỗi." next="Bấm 'Chạy lại' để thử lần nữa. Nếu vẫn lỗi, gửi phần 'chi tiết' cho chủ dự án." />
          )}
        </div>
      ) : null}
      {job.state === "failed" ? <Explain job={job} asking={explaining} /> : null}
      {/* what Claude is writing for this job */}
      {job.lane === "claude" && job.state === "running" && job.text ? <p className="claude-text claude-live">{job.text}</p> : null}
      {/* a job that ended well may still have something to say (where its file went) */}
      {job.state === "done" ? job.problems.map((p, i) => <p key={i} className="job-note">{p}</p>) : null}
      {job.state === "interrupted" ? (
        <p className="job-note">Ứng dụng đã tắt khi việc này đang chạy, nên việc dừng lại. Bấm "Chạy lại" để làm lại từ đầu.</p>
      ) : null}

      <div className="job-tools">
        {video ? (
          <a className="btn btn-primary" href={videoHash(video)}>
            Xem video
          </a>
        ) : null}
        {done ? null : (
          <Button
            kind="danger"
            busy={busy === "cancel"}
            onClick={() => (job.state === "running" ? setAsking(true) : act("cancel", () => api.post(`${path}/cancel`)))}
          >
            Huỷ
          </Button>
        )}
        {job.state === "failed" || job.state === "cancelled" || job.state === "interrupted" ? (
          <Button kind="primary" busy={busy === "retry"} onClick={() => act("retry", () => api.post(`${path}/retry`))}>
            Chạy lại
          </Button>
        ) : null}
        {done ? (
          <Button busy={busy === "remove"} onClick={() => act("remove", () => api.del(path))}>
            Xoá khỏi danh sách
          </Button>
        ) : null}
        <div className="job-details">{job.log.length ? <Details text={job.log.join("\n")} /> : null}</div>
      </div>
      {problem ? <Problem {...problem} /> : null}
      <Confirm
        open={asking}
        title="Huỷ việc đang làm?"
        yes="Huỷ việc này"
        no="Để chạy tiếp"
        onYes={() => {
          setAsking(false);
          void act("cancel", () => api.post(`${path}/cancel`));
        }}
        onNo={() => setAsking(false)}
      >
        <p style={{ margin: 0 }}>{job.title}. Phần đã làm sẽ bị bỏ; muốn có lại thì bấm "Chạy lại", việc sẽ làm từ đầu.</p>
      </Confirm>
    </li>
  );
}

function Paused({ count }: { count: number }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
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
    <div className="band" role="status">
      <div className="band-text">
        <strong>Có {count} việc đang chờ từ lần trước.</strong> Ứng dụng chưa chạy chúng vì vừa được mở lại.
      </div>
      <Button kind="primary" busy={busy} onClick={resume}>
        Chạy tiếp
      </Button>
      {problem ? <Problem {...problem} /> : null}
    </div>
  );
}

export function Queue() {
  const { data, error } = useQueue();
  const formats = useFormats();
  // the kinds of job there are: drafts, final versions, and the prepare step of each format that has one
  const kinds = ["làm bản nháp", "bản đẹp", ...new Set((formats.data ?? []).filter((f) => f.prepare).map((f) => `thêm ${f.words.short}`))];
  return (
    <Page title="Hàng đợi">
      {error ? <Problem {...asProblem(error)} /> : null}
      {data
        ? LANES.map(({ lane, title, always }) => {
            const jobs = order(data.jobs.filter((j) => j.lane === lane));
            if (!jobs.length && !always) return null;
            const waiting = jobs.filter((j) => j.state === "waiting").length;
            return (
              <section key={lane} className="lane">
                <h2 className="lane-title">{title}</h2>
                {data.paused.includes(lane) && waiting ? <Paused count={waiting} /> : null}
                {jobs.length ? (
                  <ul className="jobs">
                    {jobs.map((j) => (
                      <JobCard key={j.id} job={j} explaining={data.jobs.find((a) => a.kind === "explain" && a.about === j.id && isActive(a))} />
                    ))}
                  </ul>
                ) : (
                  <div className="card empty">
                    <p className="empty-title">Máy đang rảnh.</p>
                    <p className="hint">Việc {kinds.slice(0, -1).join(", ")} hay {kinds[kinds.length - 1]} sẽ hiện ở đây kèm tiến độ.</p>
                    <a className="btn btn-primary" href="#/new">
                      Làm video mới
                    </a>
                  </div>
                )}
              </section>
            );
          })
        : null}
    </Page>
  );
}
