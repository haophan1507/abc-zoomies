// Trang video: the player (the 1080p version first, the draft a click away), the stages this
// video has passed, and every action on it.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Download, FolderOpen } from "lucide-react";
import { Button, cn, Section, Segment, Segmented, Separator, Stand, TextLink } from "@/ui";
import { api, asProblem } from "../api";
import { capital, clock, isActive, loadSets, mediaUrl, pendingText, renameOf, reviewHash, reviewText, timeText, useFormats, useQueue, useSetTitles, useVideos, videoPath, wordsOf } from "../data";
import type { FlagDef, FormatWords, Job, SetChoice, VideoView } from "../data";
import { askToNotify, say, sayProblem, sayQueued } from "../notify";
import { FormatOptions, shownFlags } from "../FormatOptions";
import { MIX, MixPicker } from "../MixPicker";
import { ThumbnailBox } from "../ThumbnailBox";
import { Preview } from "../Preview";
import { AskClaude, Confirm, Page, PageLoading, Problem } from "../ui";
import { JobProgress } from "./Queue";
import { ShortsBox } from "./Shorts";
import { YoutubePanel, youtubeStages } from "../YoutubePanel";
import { useYoutube } from "../youtube";

type Shown = { what: string; next: string; detail?: string };

// Why a button above cannot be used now.
const WHY = "-mt-1 text-sm text-muted-foreground";
// A button whose label may run over two lines in the narrow side column.
const WIDE = "h-auto min-h-11 w-full px-3 py-2 text-center whitespace-normal";

function Player({ video }: { video: VideoView }) {
  const { draft, final } = video.local;
  const [which, setWhich] = useState<"final" | "draft">(final ? "final" : "draft");
  const shown = (which === "final" ? final : draft) ?? final ?? draft;
  const isFinal = shown === final;
  if (!shown) {
    return (
      <Stand>
        <p>Chưa có bản nào để xem.</p>
        <p className="mt-1 font-normal text-media-foreground/70">Làm bản nháp để xem video này trong vài phút.</p>
      </Stand>
    );
  }
  return (
    <div>
      <Stand asChild>
        {/* a plain page, not a Remotion composition: the browser's own player */}
        {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
        <video key={shown.file + shown.at} src={mediaUrl(shown)} controls preload="metadata" />
      </Stand>
      <PlayerBar>
        {draft && final ? (
          <Segmented label="Bản đang xem">
            <Segment pressed={isFinal} onClick={() => setWhich("final")}>
              Bản đẹp (1080p)
            </Segment>
            <Segment pressed={!isFinal} onClick={() => setWhich("draft")}>
              Bản nháp
            </Segment>
          </Segmented>
        ) : (
          <span className="font-semibold">{isFinal ? "Bản đẹp (1080p)" : "Bản nháp"}</span>
        )}
        <span className="ml-auto text-sm text-muted-foreground">làm {timeText(shown.at)}</span>
      </PlayerBar>
    </div>
  );
}

// Under the player: which version it plays, and when that was made.
function PlayerBar({ children }: { children: ReactNode }) {
  return <div className="mt-3 flex min-h-10 items-center gap-3">{children}</div>;
}

function Stages({ video, words }: { video: VideoView; words: FormatWords }) {
  const toReview = reviewText(words, video.review);
  const { data: yt } = useYoutube();
  const items: { name: string; done: boolean; note?: string; href?: string }[] = [
    { name: capital(words.newScript), done: true },
    // only a format with a review step has this stage
    ...(video.review ? [{ name: capital(words.review ?? ""), done: !toReview, note: toReview ?? undefined, href: reviewHash(video.id) }] : []),
    { name: "Bản nháp", done: Boolean(video.local.draft), note: video.local.draft ? timeText(video.local.draft.at) : undefined },
    { name: "Bản đẹp (1080p)", done: Boolean(video.local.final), note: video.local.final ? timeText(video.local.final.at) : undefined },
    ...youtubeStages(yt, video.id),
  ];
  return (
    <ol className="flex flex-col">
      {items.map((s) => (
        <li key={s.name} className={cn("grid grid-cols-[20px_1fr] items-center gap-x-3 py-1.5", s.done ? "text-foreground" : "text-muted-foreground")}>
          <span
            className={cn("grid size-5 place-items-center rounded-sm border text-xs font-semibold", s.done ? "border-success bg-success text-white" : "border-border")}
            aria-hidden
          >
            {s.done ? "✓" : ""}
          </span>
          {s.href ? (
            <TextLink className="justify-self-start font-normal text-inherit hover:text-primary-strong" href={s.href}>
              {s.name}
            </TextLink>
          ) : (
            <span>{s.name}</span>
          )}
          {s.note ? <span className="col-start-2 text-sm text-muted-foreground">{s.note}</span> : null}
        </li>
      ))}
    </ol>
  );
}

// ["a", "b", "c"] -> "a, b và c"
const andList = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} và ${items[items.length - 1]}`);

// A live preview of the video as it is now (its script as its options make it, and its options), without a render.
function LivePreview({ video }: { video: VideoView }) {
  const [script, setScript] = useState<unknown>(undefined);
  const [problem, setProblem] = useState<Shown | null>(null);
  // the options that make the script (a song sung faster, or twice): a change asks for it again
  const flagsKey = JSON.stringify(video.flags);
  useEffect(() => {
    // the one playing stays until the new one comes: the preview keeps its place
    setProblem(null);
    api.get<{ script: unknown }>(`${videoPath(video.id)}/script`).then(
      (r) => setScript(r.script),
      (e: unknown) => setProblem(asProblem(e)),
    );
  }, [video.id, flagsKey]);
  if (problem) return <Problem {...problem} />;
  if (script === undefined) {
    return (
      <Stand>
        <p>Đang mở video xem thử…</p>
      </Stand>
    );
  }
  return <Preview format={video.format} script={script} set={video.set} options={video.options} />;
}

// The format's options (FormatOptions) beside a live preview that shows each change at once and stays in view while the
// options scroll. Each change is saved at once and marks the files made before as made with other options.
function Options({ video, defs, working }: { video: VideoView; defs: FlagDef[]; working: boolean }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  // a video of the mixed set: the sets it can mix, for its own choices (MixPicker)
  const mixed = video.set === MIX;
  const [sets, setSets] = useState<SetChoice[]>();
  useEffect(() => {
    if (mixed) loadSets(video.format).then(setSets, (e: unknown) => setProblem(asProblem(e)));
  }, [mixed, video.format]);
  if (!shownFlags(defs).length && !mixed && !problem) return null;
  // what applies to an option left at its default, read from the video's options
  const applied = Object.fromEntries(defs.flatMap((d) => (d.option && typeof video.options[d.option] === "string" ? [[d.name, video.options[d.option] as string]] : [])));
  const change = async (flags: Record<string, string | boolean>) => {
    setBusy(true);
    setProblem(null);
    try {
      // the server keeps exactly the options sent
      await api.put(`${videoPath(video.id)}/flags`, { flags });
      // one notice for a run of changes, not a pile
      say("Đã lưu tuỳ chọn", { id: "flags", body: video.local.draft || video.local.final ? "Video đã làm chưa đổi theo: làm lại thì mới có." : undefined });
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    // overflow-visible: the preview sticks to the window, not to the box
    <Section title="Tuỳ chọn" className="overflow-visible">
      <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <FormatOptions defs={defs} values={video.flags} applied={applied} disabled={working} busy={busy} onChange={(f) => void change(f)} />
          {mixed && sets ? <MixPicker sets={sets} values={video.flags} disabled={working} busy={busy} onChange={(f) => void change(f)} /> : null}
          {working ? <p className={WHY}>Đợi việc đang làm xong rồi đổi tuỳ chọn.</p> : null}
          {problem ? <Problem {...problem} /> : null}
        </div>
        <div className="sticky top-[77px] flex flex-col gap-2">
          <LivePreview video={video} />
          <p className="m-0 text-sm text-muted-foreground">Xem thử với các tuỳ chọn đang chọn. Kéo tới đoạn bạn muốn xem; muốn có video thật thì làm lại bản nháp.</p>
        </div>
      </div>
    </Section>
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
      say("Đã mở thư mục chứa file", { id: "reveal" });
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Section size="sm" title="File trên máy">
      <div className="flex flex-col gap-3">
        {files.map(({ q, f, label }) => {
          const name = `${video.title} - bộ ${setTitle} - ${q === "draft" ? "bản nháp" : "1080p"}.mp4`;
          return (
            <div key={q} className="flex flex-wrap items-center gap-2">
              <div className="mr-auto font-semibold">{label}</div>
              <Button asChild variant="outline">
                <a href={`${mediaUrl(f)}&download=${encodeURIComponent(name)}`} download={name}>
                  <Download aria-hidden />
                  Tải về
                </a>
              </Button>
              <Button variant="outline" busy={busy === q} onClick={() => void reveal(q)}>
                {busy === q ? null : <FolderOpen aria-hidden />}
                Mở thư mục chứa file
              </Button>
            </div>
          );
        })}
      </div>
      {problem ? <Problem {...problem} /> : null}
    </Section>
  );
}

function Video({ video, setTitle, words, flags, shorts }: { video: VideoView; setTitle: string; words: FormatWords; flags: FlagDef[]; shorts: boolean }) {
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
      // the page shows it at its top, which the button pressed may be far from
      setProblem(asProblem(e));
      sayProblem(asProblem(e));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const render = (quality: "draft" | "final") => {
    askToNotify();
    void act(quality, async () => {
      const made = await api.post<Job>(`${videoPath(video.id)}/render`, { quality });
      sayQueued([made.title], Boolean(video.local[quality]));
    });
  };
  const remove = async () => {
    setAsking(false);
    if (await act("delete", () => api.del(`${videoPath(video.id)}?files=1`))) {
      say(`Đã xoá video: ${video.title}, bộ ${setTitle}`);
      location.hash = "#/";
    }
  };
  // the review step leads while places are left to check and there is no 1080p version yet
  const reviewFirst = Boolean(video.review?.pending) && !video.local.final;
  // in the review stage with nothing wrong, only places left to check: those are what the box says
  const onlyPending = !video.problems.length && Boolean(video.review?.pending);
  const toFix = onlyPending && video.review ? [capital(pendingText(words, video.review.pending)) + "."] : video.problems;
  const more = `#/new/${encodeURIComponent(video.format)}/${encodeURIComponent(video.script)}`;
  const hasFiles = Boolean(video.local.draft || video.local.final);

  return (
    <Page
      title={video.title}
      rename={renameOf(video, words)}
      sub={
        <p className="text-lg">
          Bộ chữ {setTitle}
          {video.seconds ? <span className="text-muted-foreground"> · dài {clock(video.seconds)}</span> : null}
        </p>
      }
    >
      <div className="flex flex-col gap-5">
        {problem ? <Problem {...problem} /> : null}
        <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6">
          <div className="flex min-w-0 flex-col gap-4">
            <div>
              {previewing ? <LivePreview video={video} /> : <Player video={video} />}
              {previewing ? (
                <PlayerBar>
                  <span className="font-semibold">Xem thử</span>
                  <span className="ml-auto text-sm text-muted-foreground">chạy ngay trên trang, chưa phải video đã làm</span>
                </PlayerBar>
              ) : null}
            </div>
            {(["draft", "final"] as const)
              .filter((q) => video.stale[q] || video.staleOptions[q] || video.staleAssets[q])
              .map((q) => (
                <div key={q} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-md bg-muted px-4 py-3">
                  <span className="min-w-[200px] flex-1 font-semibold">
                    {q === "draft" ? "Bản nháp" : "Bản đẹp (1080p)"} này làm trước khi{" "}
                    {andList(
                      [video.stale[q] ? `${words.content} được sửa` : null, video.staleAssets[q] ? "hình của từ được đổi" : null, video.staleOptions[q] ? `đổi tuỳ chọn (${andList(video.staleOptions[q])})` : null].filter(
                        (x): x is string => Boolean(x),
                      ),
                    )}
                    .
                  </span>
                  <Button variant="outline" busy={busy === q} disabled={working || (q === "final" && video.problems.length > 0)} onClick={() => render(q)}>
                    {q === "draft" ? "Làm lại bản nháp" : "Làm lại bản đẹp (1080p)"}
                  </Button>
                </div>
              ))}
            {video.warnings.length ? (
              <div className="rounded-md bg-muted px-4 py-3">
                <div className="mb-1 font-semibold">Ghi chú</div>
                <ul className="list-disc pl-5">
                  {video.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Files video={video} setTitle={setTitle} />
            {video.thumbnail !== undefined ? (
              <Section size="sm" title="Ảnh bìa YouTube">
                <ThumbnailBox videoId={video.id} name={`${video.title} - bộ ${setTitle}`} thumbnail={video.thumbnail} />
                {video.thumbnail ? null : <p className="text-sm text-muted-foreground">Làm bản đẹp (1080p) thì máy tự làm luôn ảnh bìa.</p>}
              </Section>
            ) : null}
          </div>

          <aside className="flex flex-col gap-4">
            {working ? (
              <Section size="sm" title="Đang làm">
                {job && isActive(job) ? (
                  <>
                    <div className="font-semibold">{job.title}</div>
                    <JobProgress job={job} />
                  </>
                ) : (
                  <div className="text-sm text-muted-foreground">Đang chờ tới lượt…</div>
                )}
                <TextLink className="self-start text-sm" href="#/queue">
                  Xem trong hàng đợi
                </TextLink>
              </Section>
            ) : null}

            {video.stage === "review" ? (
              // the list of what to fix between what happened and what to do next; with only places left to check, the
              // step that checks them
              <Problem
                what={`${capital(words.short)} này còn chỗ cần xem lại`}
                next={onlyPending ? undefined : video.review ? `Bấm "${capital(words.review ?? "")}" để sửa.` : `Nhờ chủ dự án sửa ${words.short} này.`}
                action={
                  onlyPending ? (
                    <Button asChild>
                      <a href={reviewHash(video.id)}>{capital(words.review ?? "")}</a>
                    </Button>
                  ) : undefined
                }
              >
                <ul className="mt-1 mb-1.5 list-disc pl-4">
                  {toFix.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </Problem>
            ) : null}

            <Section size="sm" title="Làm tiếp">
              <div className="flex flex-col gap-2.5">
                <Button variant="outline" className="w-full" onClick={() => setPreviewing((p) => !p)}>
                  {previewing ? (hasFiles ? "Xem bản đã làm" : "Đóng xem thử") : "Xem thử"}
                </Button>
                {video.review ? (
                  <Button asChild variant={reviewFirst ? "default" : "outline"} className="w-full">
                    <a href={reviewHash(video.id)}>{capital(words.review ?? "")}</a>
                  </Button>
                ) : null}
                <Button
                  variant={!video.local.draft && !reviewFirst ? "default" : "outline"}
                  className="w-full"
                  busy={busy === "draft"}
                  disabled={working}
                  onClick={() => render("draft")}
                >
                  {video.local.draft ? "Làm lại bản nháp" : "Làm bản nháp"}
                </Button>
                <Button
                  variant={video.local.draft && !video.local.final && !reviewFirst ? "default" : "outline"}
                  className="w-full"
                  busy={busy === "final"}
                  disabled={working || video.problems.length > 0}
                  onClick={() => render("final")}
                >
                  {video.local.final ? "Làm lại bản đẹp (1080p)" : "Làm bản đẹp (1080p)"}
                </Button>
                {video.problems.length ? (
                  <p className={WHY}>
                    {/* in the review stage the problems are listed above */}
                    {video.stage === "review" ? `Chưa làm được bản đẹp khi ${words.short} còn chỗ cần xem lại.` : `Chưa làm được bản đẹp: ${video.problems.join(" ")}`}
                  </p>
                ) : null}
                {working ? <p className={WHY}>Đợi việc đang làm xong, hoặc huỷ nó trong hàng đợi.</p> : null}
                <Separator className="my-1" />
                <Button asChild variant="outline" className={WIDE}>
                  <a href={more}>Thêm bộ chữ khác cho {words.short} này</a>
                </Button>
                <AskClaude about={{ kind: "video", id: video.id }} label="Hỏi Claude về video này" />
              </div>
            </Section>

            <YoutubePanel ytKey={video.id} whyNot={video.local.final ? undefined : "Làm bản đẹp (1080p) trước rồi mới đăng được."} />

            {shorts ? <ShortsBox videoId={video.id} ready={Boolean(video.local.final)} /> : null}

            <Section size="sm" title="Các chặng">
              <Stages video={video} words={words} />
            </Section>
          </aside>
        </div>
        <Options video={video} defs={flags} working={working} />
        <Button variant="destructive-outline" className="self-end" busy={busy === "delete"} disabled={working} onClick={() => setAsking(true)}>
          Xoá video trên máy
        </Button>
      </div>
      <Confirm open={asking} title="Xoá video này trên máy?" yes="Xoá video" onYes={remove} onNo={() => setAsking(false)}>
        <p>
          {hasFiles
            ? `Bản nháp, bản đẹp và ảnh bìa của video này sẽ bị xoá khỏi máy, không lấy lại được. Muốn xem lại thì phải làm lại. Các Shorts đã cắt từ nó vẫn còn. ${capital(words.script)} vẫn còn.`
            : `Video này sẽ bị bỏ khỏi bảng. ${capital(words.script)} vẫn còn.`}{" "}
          Dòng của video này vẫn còn trong Sổ video.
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
  if (!data || !formats.data) return <PageLoading />;
  if (!video) {
    return (
      <Page title="Video">
        <Problem
          what="Không tìm thấy video này."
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
  const format = formats.data.find((f) => f.id === video.format);
  return <Video video={video} setTitle={title(video.format, video.set)} words={wordsOf(formats.data, video.format)} flags={format?.flags ?? []} shorts={Boolean(format?.hasShorts)} />;
}
