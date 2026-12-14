// Trang video: the player (the 1080p version first, the draft a click away), the stages this
// video has passed, and every action on it.
import { useState } from "react";
import { api, asProblem } from "../api";
import { isActive, mediaUrl, timeText, useQueue, useSetTitles, useVideos, videoPath } from "../data";
import type { VideoView } from "../data";
import { askToNotify } from "../notify";
import { Button, Confirm, Page, Problem } from "../ui";
import { JobProgress } from "./Queue";

type Shown = { what: string; next: string; detail?: string };

function Player({ video }: { video: VideoView }) {
  const { draft, final } = video.local;
  const [which, setWhich] = useState<"final" | "draft">(final ? "final" : "draft");
  const shown = (which === "final" ? final : draft) ?? final ?? draft;
  const isFinal = shown === final;
  if (!shown) {
    return (
      <div className="player player-empty">
        <p>Chưa có bản nào để xem.</p>
        <p className="hint">Làm bản nháp để xem video này trong vài phút.</p>
      </div>
    );
  }
  return (
    <div>
      {/* a plain page, not a Remotion composition: the browser's own player */}
      {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
      <video key={shown.file + shown.at} className="player" src={mediaUrl(shown)} controls preload="metadata" />
      <div className="player-bar">
        {draft && final ? (
          <div className="segmented" role="group" aria-label="Bản đang xem">
            <button type="button" aria-pressed={isFinal} onClick={() => setWhich("final")}>
              Bản đẹp (1080p)
            </button>
            <button type="button" aria-pressed={!isFinal} onClick={() => setWhich("draft")}>
              Bản nháp
            </button>
          </div>
        ) : (
          <span className="player-which">{isFinal ? "Bản đẹp (1080p)" : "Bản nháp"}</span>
        )}
        <span className="player-when">làm {timeText(shown.at)}</span>
      </div>
    </div>
  );
}

function Stages({ video }: { video: VideoView }) {
  const items: { name: string; done: boolean; note?: string }[] = [
    { name: "Thêm bài hát", done: true },
    { name: "Soát lời", done: video.stage !== "review", note: video.stage === "review" ? "còn chỗ cần xem lại" : undefined },
    { name: "Bản nháp", done: Boolean(video.local.draft), note: video.local.draft ? timeText(video.local.draft.at) : undefined },
    { name: "Bản đẹp (1080p)", done: Boolean(video.local.final), note: video.local.final ? timeText(video.local.final.at) : undefined },
    { name: "Đăng lên YouTube", done: false, note: "sẽ có ở bản sau" },
  ];
  return (
    <ol className="stages">
      {items.map((s) => (
        <li key={s.name} className={s.done ? "stage-done" : ""}>
          <span className="stage-dot" aria-hidden>
            {s.done ? "✓" : ""}
          </span>
          <span className="stage-name">{s.name}</span>
          {s.note ? <span className="stage-note">{s.note}</span> : null}
        </li>
      ))}
    </ol>
  );
}

function Video({ video, setTitle }: { video: VideoView; setTitle: string }) {
  const { data: queue } = useQueue();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [asking, setAsking] = useState(false);
  const job = video.job ? queue?.jobs.find((j) => j.id === video.job) : undefined;
  const working = Boolean(video.job);

  const act = async (name: string, call: () => Promise<unknown>) => {
    setBusy(name);
    setProblem(null);
    try {
      await call();
      return true;
    } catch (e) {
      setProblem(asProblem(e));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const render = (quality: "draft" | "final") => {
    askToNotify();
    void act(quality, () => api.post(`${videoPath(video.id)}/render`, { quality }));
  };
  const remove = async () => {
    setAsking(false);
    if (await act("delete", () => api.del(`${videoPath(video.id)}?files=1`))) location.hash = "#/";
  };
  const more = `#/new/${encodeURIComponent(video.format)}/${encodeURIComponent(video.script)}`;
  const hasFiles = Boolean(video.local.draft || video.local.final);

  return (
    <Page title={video.title}>
      <p className="page-sub">Bộ chữ {setTitle}</p>
      {problem ? <Problem {...problem} /> : null}
      <div className="video-layout">
        <div className="video-main">
          <Player video={video} />
          {video.warnings.length ? (
            <div className="notes">
              <div className="notes-title">Ghi chú</div>
              <ul>
                {video.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <aside className="video-side">
          {working ? (
            <div className="card side-card">
              <h2 className="side-title">Đang làm</h2>
              {job && isActive(job) ? (
                <>
                  <div className="side-job">{job.title}</div>
                  <JobProgress job={job} />
                </>
              ) : (
                <div className="job-step">Đang chờ tới lượt…</div>
              )}
              <a className="side-link" href="#/queue">
                Xem trong hàng đợi
              </a>
            </div>
          ) : null}

          {video.stage === "review" ? (
            <div className="problem" role="alert">
              <span className="problem-icon" aria-hidden>
                !
              </span>
              <div>
                <div className="problem-what">Bài này còn chỗ cần xem lại</div>
                <ul className="problem-list">
                  {video.problems.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                <p className="problem-next">Soát lời trong trang sẽ có ở bản sau; hiện nhờ chủ dự án sửa.</p>
              </div>
            </div>
          ) : null}

          <div className="card side-card">
            <h2 className="side-title">Làm tiếp</h2>
            <div className="side-actions">
              <Button kind={video.local.draft ? "plain" : "primary"} busy={busy === "draft"} disabled={working} onClick={() => render("draft")}>
                {video.local.draft ? "Làm lại bản nháp" : "Làm bản nháp"}
              </Button>
              <Button
                kind={video.local.draft && !video.local.final ? "primary" : "plain"}
                busy={busy === "final"}
                disabled={working || video.problems.length > 0}
                onClick={() => render("final")}
              >
                {video.local.final ? "Làm lại bản đẹp (1080p)" : "Làm bản đẹp (1080p)"}
              </Button>
              {video.problems.length ? <p className="side-why">Chưa làm được bản đẹp khi bài còn chỗ cần xem lại.</p> : null}
              {working ? <p className="side-why">Đợi việc đang làm xong, hoặc huỷ nó trong hàng đợi.</p> : null}
              <a className="btn btn-plain" href={more}>
                Thêm bộ chữ khác cho bài này
              </a>
              <span className="later">
                <Button disabled>Đăng lên YouTube</Button>
                <span className="later-note">sẽ có ở bản sau</span>
              </span>
            </div>
          </div>

          <div className="card side-card">
            <h2 className="side-title">Các chặng</h2>
            <Stages video={video} />
          </div>

          <Button kind="danger" busy={busy === "delete"} disabled={working} onClick={() => setAsking(true)}>
            Xoá video trên máy
          </Button>
        </aside>
      </div>
      <Confirm open={asking} title="Xoá video này trên máy?" yes="Xoá video" onYes={remove} onNo={() => setAsking(false)}>
        <p style={{ margin: 0 }}>
          {hasFiles
            ? "Bản nháp và bản đẹp của video này sẽ bị xoá khỏi máy, không lấy lại được. Muốn xem lại thì phải làm lại. Bài hát vẫn còn."
            : "Video này sẽ bị bỏ khỏi bảng. Bài hát vẫn còn."}
        </p>
      </Confirm>
    </Page>
  );
}

export function VideoPage({ id }: { id: string }) {
  const { data, error } = useVideos();
  const video = data?.find((v) => v.id === id);
  const title = useSetTitles(video ? [video.format] : []);
  if (error && !data) return <Page title="Video">{<Problem {...asProblem(error)} />}</Page>;
  if (!data) return null;
  if (!video) {
    return (
      <Page title="Video">
        <Problem
          what="Không tìm thấy video này."
          next="Có thể nó vừa bị xoá. Quay về bảng video để chọn video khác."
          action={
            <a className="btn btn-plain" href="#/">
              Về bảng video
            </a>
          }
        />
      </Page>
    );
  }
  return <Video video={video} setTitle={title(video.format, video.set)} />;
}
