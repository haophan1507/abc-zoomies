// Trang video: the player (the 1080p version first, the draft a click away), the stages this
// video has passed, and every action on it.
import { useEffect, useState } from "react";
import { api, asProblem } from "../api";
import { capital, isActive, mediaUrl, pendingText, renameOf, reviewHash, reviewText, timeText, useFormats, useQueue, useSetTitles, useVideos, videoPath, wordsOf } from "../data";
import type { FlagDef, FormatWords, VideoView } from "../data";
import { askToNotify } from "../notify";
import { Preview } from "../Preview";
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

function Stages({ video, words }: { video: VideoView; words: FormatWords }) {
  const toReview = reviewText(words, video.review);
  const items: { name: string; done: boolean; note?: string; href?: string }[] = [
    { name: capital(words.newScript), done: true },
    // only a format with a review step has this stage
    ...(video.review ? [{ name: capital(words.review ?? ""), done: !toReview, note: toReview ?? undefined, href: reviewHash(video.id) }] : []),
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
          {s.href ? (
            <a className="stage-name" href={s.href}>
              {s.name}
            </a>
          ) : (
            <span className="stage-name">{s.name}</span>
          )}
          {s.note ? <span className="stage-note">{s.note}</span> : null}
        </li>
      ))}
    </ol>
  );
}

// ["a", "b", "c"] -> "a, b và c"
const andList = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} và ${items[items.length - 1]}`);

// The options the page offers: every switch, and every valued option that lists its choices.
const shownFlags = (defs: FlagDef[]) => defs.filter((d) => !d.valued || d.choices?.length);

// A valued option as a list of its choices; the first, "" = no value: the format picks as it does by itself
// (`short` = how the format names a script: "Theo mặc định của bài").
export function ChoiceField({
  def,
  short,
  value,
  disabled,
  onChange,
}: {
  def: FlagDef;
  short: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const hint = def.choices?.find((c) => c.value === value)?.hint;
  return (
    <label className="field">
      {def.label ? <span className="field-label">{def.label}</span> : null}
      <select className="text" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Theo mặc định của {short}</option>
        {def.choices?.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

// A live preview of the video as it is now (its script and options), without a render.
function LivePreview({ video }: { video: VideoView }) {
  const [script, setScript] = useState<unknown>(undefined);
  const [problem, setProblem] = useState<Shown | null>(null);
  useEffect(() => {
    api.get<{ script: unknown }>(`/api/scripts/${encodeURIComponent(video.format)}/${encodeURIComponent(video.script)}`).then(
      (r) => setScript(r.script),
      (e: unknown) => setProblem(asProblem(e)),
    );
  }, [video.format, video.script]);
  if (problem) return <Problem {...problem} />;
  if (script === undefined) {
    return (
      <div className="player player-empty">
        <p>Đang mở video xem thử…</p>
      </div>
    );
  }
  return <Preview format={video.format} script={script} set={video.set} options={video.options} />;
}

// The format's options: a switch is a checkbox labelled with its help, a valued option a list of its choices.
function Options({ video, defs, words, working }: { video: VideoView; defs: FlagDef[]; words: FormatWords; working: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  if (!defs.length && !problem) return null;
  // on/off for a switch; a value, or "" for none, for a valued option
  const change = async (name: string, value: boolean | string) => {
    setBusy(name);
    setProblem(null);
    try {
      // the server keeps exactly the options sent: the others go along as they are
      await api.put(`${videoPath(video.id)}/flags`, { flags: { ...video.flags, [name]: value } });
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="card side-card">
      <h2 className="side-title">Tuỳ chọn</h2>
      {defs.map((d) =>
        d.valued ? (
          <ChoiceField
            key={d.name}
            def={d}
            short={words.short}
            value={typeof video.flags[d.name] === "string" ? (video.flags[d.name] as string) : ""}
            disabled={working || busy !== null}
            onChange={(v) => void change(d.name, v)}
          />
        ) : (
          <label key={d.name} className="option">
            <input
              type="checkbox"
              checked={video.flags[d.name] === true}
              disabled={working || busy !== null}
              onChange={(e) => void change(d.name, e.target.checked)}
            />
            <span>{d.help[0].toUpperCase() + d.help.slice(1)}</span>
          </label>
        ),
      )}
      {working && defs.length ? <p className="side-why">Đợi việc đang làm xong rồi đổi tuỳ chọn.</p> : null}
      {problem ? <Problem {...problem} /> : null}
    </div>
  );
}

// Each file the video has on this machine: saved where the user wants it, or shown in its folder.
function Files({ video, setTitle }: { video: VideoView; setTitle: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const files = (["draft", "final"] as const).flatMap((q) => {
    const f = video.local[q];
    return f ? [{ q, f, label: q === "draft" ? "Bản nháp" : "Bản đẹp (1080p)" }] : [];
  });
  if (!files.length) return null;
  const reveal = async (q: "draft" | "final") => {
    setBusy(q);
    setProblem(null);
    try {
      await api.post(`${videoPath(video.id)}/reveal`, { quality: q });
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="card side-card">
      <h2 className="side-title">File trên máy</h2>
      <div className="side-actions">
        {files.map(({ q, f, label }) => {
          const name = `${video.title} - bộ ${setTitle} - ${q === "draft" ? "bản nháp" : "1080p"}.mp4`;
          return (
            <div key={q} className="side-file">
              <div className="side-job">{label}</div>
              <a className="btn btn-plain" href={`${mediaUrl(f)}&download=${encodeURIComponent(name)}`} download={name}>
                Tải về
              </a>
              <Button busy={busy === q} onClick={() => void reveal(q)}>
                Mở thư mục chứa file
              </Button>
            </div>
          );
        })}
      </div>
      {problem ? <Problem {...problem} /> : null}
    </div>
  );
}

function Video({ video, setTitle, words, flags }: { video: VideoView; setTitle: string; words: FormatWords; flags: FlagDef[] }) {
  const { data: queue } = useQueue();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [asking, setAsking] = useState(false);
  const [previewing, setPreviewing] = useState(false);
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
  // the review step leads while places are left to check and there is no 1080p version yet
  const reviewFirst = Boolean(video.review?.pending) && !video.local.final;
  // in the review stage with nothing wrong, only places left to check: those are what the box says
  const onlyPending = !video.problems.length && Boolean(video.review?.pending);
  const toFix = onlyPending && video.review ? [capital(pendingText(words, video.review.pending)) + "."] : video.problems;
  const more = `#/new/${encodeURIComponent(video.format)}/${encodeURIComponent(video.script)}`;
  const hasFiles = Boolean(video.local.draft || video.local.final);

  return (
    <Page title={video.title} rename={renameOf(video, words)}>
      <p className="page-sub">Bộ chữ {setTitle}</p>
      {problem ? <Problem {...problem} /> : null}
      <div className="video-layout">
        <div className="video-main">
          {previewing ? <LivePreview video={video} /> : <Player video={video} />}
          {previewing ? (
            <div className="player-bar">
              <span className="player-which">Xem thử</span>
              <span className="player-when">chạy ngay trên trang, chưa phải video đã làm</span>
            </div>
          ) : null}
          {(["draft", "final"] as const)
            .filter((q) => video.stale[q] || video.staleOptions[q] || video.staleAssets[q])
            .map((q) => (
              <div key={q} className="stale">
                <span>
                  {q === "draft" ? "Bản nháp" : "Bản đẹp (1080p)"} này làm trước khi{" "}
                  {andList(
                    [video.stale[q] ? `${words.content} được sửa` : null, video.staleAssets[q] ? "hình của từ được đổi" : null, video.staleOptions[q] ? "đổi tuỳ chọn" : null].filter(
                      (x): x is string => Boolean(x),
                    ),
                  )}
                  .
                </span>
                <Button busy={busy === q} disabled={working || (q === "final" && video.problems.length > 0)} onClick={() => render(q)}>
                  {q === "draft" ? "Làm lại bản nháp" : "Làm lại bản đẹp (1080p)"}
                </Button>
              </div>
            ))}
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
                <div className="problem-what">{capital(words.short)} này còn chỗ cần xem lại</div>
                <ul className="problem-list">
                  {toFix.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                {onlyPending ? (
                  <a className="btn btn-primary" href={reviewHash(video.id)}>
                    {capital(words.review ?? "")}
                  </a>
                ) : (
                  <p className="problem-next">
                    {video.review ? `Bấm "${capital(words.review ?? "")}" để sửa.` : `Nhờ chủ dự án sửa ${words.short} này.`}
                  </p>
                )}
              </div>
            </div>
          ) : null}

          <div className="card side-card">
            <h2 className="side-title">Làm tiếp</h2>
            <div className="side-actions">
              <Button onClick={() => setPreviewing((p) => !p)}>{previewing ? (hasFiles ? "Xem bản đã làm" : "Đóng xem thử") : "Xem thử"}</Button>
              {video.review ? (
                <a className={`btn ${reviewFirst ? "btn-primary" : "btn-plain"}`} href={reviewHash(video.id)}>
                  {capital(words.review ?? "")}
                </a>
              ) : null}
              <Button kind={!video.local.draft && !reviewFirst ? "primary" : "plain"} busy={busy === "draft"} disabled={working} onClick={() => render("draft")}>
                {video.local.draft ? "Làm lại bản nháp" : "Làm bản nháp"}
              </Button>
              <Button
                kind={video.local.draft && !video.local.final && !reviewFirst ? "primary" : "plain"}
                busy={busy === "final"}
                disabled={working || video.problems.length > 0}
                onClick={() => render("final")}
              >
                {video.local.final ? "Làm lại bản đẹp (1080p)" : "Làm bản đẹp (1080p)"}
              </Button>
              {video.problems.length ? (
                <p className="side-why">
                  {/* in the review stage the problems are listed above */}
                  {video.stage === "review" ? `Chưa làm được bản đẹp khi ${words.short} còn chỗ cần xem lại.` : `Chưa làm được bản đẹp: ${video.problems.join(" ")}`}
                </p>
              ) : null}
              {working ? <p className="side-why">Đợi việc đang làm xong, hoặc huỷ nó trong hàng đợi.</p> : null}
              <a className="btn btn-plain" href={more}>
                Thêm bộ chữ khác cho {words.short} này
              </a>
              <span className="later">
                <Button disabled>Đăng lên YouTube</Button>
                <span className="later-note">sẽ có ở bản sau</span>
              </span>
            </div>
          </div>

          <Files video={video} setTitle={setTitle} />

          <Options video={video} defs={shownFlags(flags)} words={words} working={working} />

          <div className="card side-card">
            <h2 className="side-title">Các chặng</h2>
            <Stages video={video} words={words} />
          </div>

          <Button kind="danger" busy={busy === "delete"} disabled={working} onClick={() => setAsking(true)}>
            Xoá video trên máy
          </Button>
        </aside>
      </div>
      <Confirm open={asking} title="Xoá video này trên máy?" yes="Xoá video" onYes={remove} onNo={() => setAsking(false)}>
        <p style={{ margin: 0 }}>
          {hasFiles
            ? `Bản nháp và bản đẹp của video này sẽ bị xoá khỏi máy, không lấy lại được. Muốn xem lại thì phải làm lại. ${capital(words.script)} vẫn còn.`
            : `Video này sẽ bị bỏ khỏi bảng. ${capital(words.script)} vẫn còn.`}
        </p>
      </Confirm>
    </Page>
  );
}

export function VideoPage({ id }: { id: string }) {
  const { data, error } = useVideos();
  const formats = useFormats();
  const video = data?.find((v) => v.id === id);
  const title = useSetTitles(video ? [video.format] : []);
  const failed = error ?? formats.error;
  if (failed && (!data || !formats.data)) return <Page title="Video">{<Problem {...asProblem(failed)} />}</Page>;
  if (!data || !formats.data) return null;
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
  const flags = formats.data.find((f) => f.id === video.format)?.flags ?? [];
  return <Video video={video} setTitle={title(video.format, video.set)} words={wordsOf(formats.data, video.format)} flags={flags} />;
}
