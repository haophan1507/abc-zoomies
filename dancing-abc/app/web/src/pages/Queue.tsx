// Hàng đợi: every job of this machine, by lane, newest work first; cancel, run again, remove, ask
// Claude why a job failed. After the app was closed with jobs waiting, a band asks before they run on.
import { useState } from "react";
import { Badge, Button as KitButton, Card, cn, EmptyState, Skeleton, TextLink } from "@/ui";
import { compilationHash } from "./Compilations";
import { api, asProblem } from "../api";
import { askAboutHash, etaText, hasEnded, isActive, lengthText, STATE, timeText, useClaude, useFormats, useQueue, useStepFigure, videoHash } from "../data";
import type { Job, JobState, Lane } from "../data";
import { Button, Confirm, Details, Page, Problem, Progress } from "../ui";

type Shown = { what: string; next: string; detail?: string };

// The bar, the step and the time left of a running job; "Đang chờ tới lượt…" for one that waits, or that the queue
// has not shown yet (job undefined), and what it waits for when the server says (its step: "Đợi Claude sửa xong").
// The same size on the board, the queue and the video page.
export function JobProgress({ job }: { job?: Job }) {
  if (!job || job.state === "waiting") {
    return <div className="text-sm text-muted-foreground">{job?.step ? `${job.step}…` : "Đang chờ tới lượt…"}</div>;
  }
  return <Running job={job} />;
}

function Running({ job }: { job: Job }) {
  const figure = useStepFigure(job);
  const eta = etaText(job.etaSec);
  return (
    <div className="flex flex-col gap-2">
      <Progress pct={figure} label={job.title} />
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span>{job.step ? `Đang ${job.step[0].toLowerCase()}${job.step.slice(1)}` : "Đang bắt đầu"}</span>
        {figure !== undefined ? <span className="font-semibold text-foreground tabular-nums">{Math.floor(figure * 100)}%</span> : null}
        {eta ? <span className="ml-auto">{eta}</span> : null}
      </div>
    </div>
  );
}

// A job's state as a small label, in the colour of the state (the kit's Badge variants).
const BADGE = {
  waiting: "muted",
  running: "accent",
  done: "success",
  failed: "destructive",
  cancelled: "muted",
  interrupted: "destructive",
} as const satisfies Record<JobState, string>;

// A note in a grey box under a job (where its file went, why it stopped).
const NOTE = "m-0 rounded-md bg-muted px-3 py-2.5";
// Claude's words, kept as written (line breaks included).
const CLAUDE_TEXT = "whitespace-pre-wrap [overflow-wrap:anywhere]";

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

function ClaudeLabel() {
  return (
    <Badge variant="accent" className="px-2 text-xs">
      Claude
    </Badge>
  );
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
  const said = (head: string, text?: string) => (
    <div className="rounded-md border border-border bg-muted px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
        <ClaudeLabel />
        <span>{head}</span>
      </div>
      {text !== undefined ? <p className={cn("mt-2 mb-0", CLAUDE_TEXT)}>{text}</p> : null}
    </div>
  );
  return (
    <div className="flex flex-col gap-2.5">
      {asking
        ? said(asking.state === "waiting" ? "đang chờ tới lượt…" : "đang xem việc này… (chữ Claude đang viết hiện ở mục Claude bên dưới)")
        : job.explain
          ? said(timeText(job.explain.at), job.explain.text)
          : null}
      {job.explain && !asking ? (
        <KitButton variant="ghost" className="self-start" disabled={!ready} onClick={() => (location.hash = askAboutHash({ kind: "job", id: job.id }))}>
          Hỏi tiếp về lỗi này
        </KitButton>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button disabled={!ready || !!asking} busy={busy} onClick={ask}>
          {job.explain ? "Nhờ Claude xem lại" : "Nhờ Claude xem lỗi này"}
        </Button>
        <span className="min-w-60 flex-1 text-sm text-muted-foreground">
          Gửi cho Claude: tên việc, bước đang làm và phần cuối nhật ký của việc này.
          {claude && !ready ? (
            <>
              {" "}
              {claude.reason === "login" ? "Claude Code trên máy này chưa đăng nhập" : "Máy này chưa có Claude Code"}: xem cách sửa ở{" "}
              <TextLink href="#/settings">Cài đặt</TextLink>
              .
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
  // a join ("Ghép video dài") made a video of its own
  const joined = job.state === "done" && job.kind === "join" && job.about ? job.about : null;
  // a job that ended well or was cancelled steps back: no shadow, a paler box
  const quiet = job.state === "done" || job.state === "cancelled";

  return (
    <li className="list-none">
      <Card className={cn("gap-3 px-6 py-5", quiet && "bg-card/60 shadow-none")}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 text-lg font-semibold">{job.title}</div>
          <Badge variant={BADGE[job.state]} className="text-sm">{STATE[job.state]}</Badge>
        </div>

        {done ? null : <JobProgress job={job} />}
        {done ? <div className="text-sm text-muted-foreground">{ended(job)}</div> : null}

        {job.state === "failed" ? (
          <div className="flex flex-col gap-2">
            {job.problems.length ? (
              job.problems.map((p, i) => <Problem key={i} what={p} next="Sửa chỗ trên rồi bấm 'Chạy lại'." />)
            ) : (
              <Problem what="Việc này dừng giữa chừng vì lỗi." next="Bấm 'Chạy lại' để thử lần nữa. Nếu vẫn lỗi, gửi phần 'chi tiết' cho chủ dự án." />
            )}
          </div>
        ) : null}
        {job.state === "failed" ? <Explain job={job} asking={explaining} /> : null}
        {/* what Claude is writing for this job */}
        {job.lane === "claude" && job.state === "running" && job.text ? (
          <p className={cn("m-0 max-h-65 overflow-y-auto rounded-md bg-muted px-4 py-3", CLAUDE_TEXT)}>{job.text}</p>
        ) : null}
        {/* a job that ended well may still have something to say (where its file went) */}
        {job.state === "done"
          ? job.problems.map((p, i) => (
              <p key={i} className={NOTE}>
                {p}
              </p>
            ))
          : null}
        {job.state === "interrupted" ? (
          <p className={NOTE}>Ứng dụng đã tắt khi việc này đang chạy, nên việc dừng lại. Bấm "Chạy lại" để làm lại từ đầu.</p>
        ) : null}

        <div className="flex flex-wrap items-start gap-2.5">
          {video ? (
            <KitButton asChild variant="outline">
              <a href={videoHash(video)}>Xem video</a>
            </KitButton>
          ) : null}
          {joined ? (
            <KitButton asChild variant="outline">
              <a href={compilationHash(joined)}>Xem video</a>
            </KitButton>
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
            <Button kind={job.state === "failed" ? "primary" : "plain"} busy={busy === "retry"} onClick={() => act("retry", () => api.post(`${path}/retry`))}>
              Chạy lại
            </Button>
          ) : null}
          {done ? (
            <Button busy={busy === "remove"} onClick={() => act("remove", () => api.del(path))}>
              Xoá khỏi danh sách
            </Button>
          ) : null}
          {/* "chi tiết" on the right; once open, the log takes the whole width under the buttons */}
          <div className="ml-auto self-center text-right has-data-[slot=details-text]:ml-0 has-data-[slot=details-text]:basis-full has-data-[slot=details-text]:text-left">
            {job.log.length ? <Details text={job.log.join("\n")} /> : null}
          </div>
        </div>
        {problem ? <Problem {...problem} /> : null}
      </Card>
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
        <p className="m-0">{job.title}. Phần đã làm sẽ bị bỏ; muốn có lại thì bấm "Chạy lại", việc sẽ làm từ đầu.</p>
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
    <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-md border border-warning/30 bg-warning-soft px-5 py-4" role="status">
      <div className="min-w-65 flex-1">
        <strong>Có {count} việc đang chờ từ lần trước.</strong> Ứng dụng chưa chạy chúng vì vừa được mở lại.
      </div>
      <Button kind="primary" busy={busy} onClick={resume}>
        Chạy tiếp
      </Button>
      {problem ? <Problem className="basis-full" {...problem} /> : null}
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
      <div className="flex flex-col gap-8">
        {error ? <Problem {...asProblem(error)} /> : null}
        {data ? (
          LANES.map(({ lane, title, always }) => {
            const jobs = order(data.jobs.filter((j) => j.lane === lane));
            if (!jobs.length && !always) return null;
            const waiting = jobs.filter((j) => j.state === "waiting").length;
            return (
              <section key={lane}>
                <h2 className="mb-3 text-lg leading-tight font-semibold">{title}</h2>
                {data.paused.includes(lane) && waiting ? <Paused count={waiting} /> : null}
                {jobs.length ? (
                  <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {jobs.map((j) => (
                      <JobCard key={j.id} job={j} explaining={data.jobs.find((a) => a.kind === "explain" && a.about === j.id && isActive(a))} />
                    ))}
                  </ul>
                ) : (
                  <Card className="py-0">
                    <EmptyState
                      title="Máy đang rảnh."
                      action={
                        <KitButton asChild>
                          <a href="#/new">Làm video mới</a>
                        </KitButton>
                      }
                    >
                      <p className="m-0">
                        Việc {kinds.slice(0, -1).join(", ")} hay {kinds[kinds.length - 1]} sẽ hiện ở đây kèm tiến độ.
                      </p>
                    </EmptyState>
                  </Card>
                )}
              </section>
            );
          })
        ) : error ? null : (
          // while the queue is read: the first lane's place, so nothing jumps when it comes
          <section aria-hidden>
            <Skeleton className="mb-3 h-6 w-56" />
            <Skeleton className="h-36 w-full rounded-lg" />
          </section>
        )}
      </div>
    </Page>
  );
}
