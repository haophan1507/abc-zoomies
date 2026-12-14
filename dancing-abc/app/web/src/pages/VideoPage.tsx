// Trang video: the player (the 1080p version first, the draft a click away), the stages this
// video has passed, and every action on it.
import { useEffect, useId, useState } from "react";
import type { ReactNode } from "react";
import { Download, FolderOpen } from "lucide-react";
import { Button, Card, Checkbox, Separator, Skeleton, cn } from "@/ui";
import { api, asProblem } from "../api";
import { capital, isActive, mediaUrl, pendingText, renameOf, reviewHash, reviewText, timeText, useFormats, useQueue, useSetTitles, useVideos, videoPath, wordsOf } from "../data";
import type { FlagDef, FormatWords, VideoView } from "../data";
import { askToNotify } from "../notify";
import { Preview } from "../Preview";
import { Confirm, Page, Problem } from "../ui";
import { JobProgress } from "./Queue";

type Shown = { what: string; next: string; detail?: string };

// The dark 16:9 frame the player sits in, and what it says while there is nothing to play.
const FRAME = "block aspect-video w-full rounded-lg bg-[#1f1d26]";
const EMPTY = cn(FRAME, "flex flex-col items-center justify-center px-6 text-center text-[19px] font-semibold text-[#f1eee8]");

// A box of the side column: its title, then what it holds.
function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-3 px-5 py-4.5">
      <h2 className="text-[17px] leading-tight font-bold">{title}</h2>
      {children}
    </Card>
  );
}

// Why a button above cannot be used now.
const WHY = "-mt-1 text-sm text-muted-foreground";
// A link in a line of text.
const LINK = "rounded-sm underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/35";
// A button whose label may run over two lines in the narrow side column.
const WIDE = "h-auto min-h-11 w-full px-3 py-2 text-center whitespace-normal";

function Player({ video }: { video: VideoView }) {
  const { draft, final } = video.local;
  const [which, setWhich] = useState<"final" | "draft">(final ? "final" : "draft");
  const shown = (which === "final" ? final : draft) ?? final ?? draft;
  const isFinal = shown === final;
  if (!shown) {
    return (
      <div className={EMPTY}>
        <p>Chưa có bản nào để xem.</p>
        <p className="mt-1 font-normal text-[#b9b4c2]">Làm bản nháp để xem video này trong vài phút.</p>
      </div>
    );
  }
  return (
    <div>
      {/* a plain page, not a Remotion composition: the browser's own player */}
      {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
      <video key={shown.file + shown.at} className={FRAME} src={mediaUrl(shown)} controls preload="metadata" />
      <PlayerBar>
        {draft && final ? (
          <div className="inline-flex gap-1 rounded-[12px] bg-muted p-1" role="group" aria-label="Bản đang xem">
            <Segment pressed={isFinal} onClick={() => setWhich("final")}>
              Bản đẹp (1080p)
            </Segment>
            <Segment pressed={!isFinal} onClick={() => setWhich("draft")}>
              Bản nháp
            </Segment>
          </div>
        ) : (
          <span className="font-bold">{isFinal ? "Bản đẹp (1080p)" : "Bản nháp"}</span>
        )}
        <span className="ml-auto text-[15px] text-muted-foreground">làm {timeText(shown.at)}</span>
      </PlayerBar>
    </div>
  );
}

// Under the player: which version it plays, and when that was made.
function PlayerBar({ children }: { children: ReactNode }) {
  return <div className="mt-3 flex min-h-10 items-center gap-3.5">{children}</div>;
}

// One of the two versions to play: pressed = the one playing.
function Segment({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="min-h-10 cursor-pointer rounded-[9px] px-4.5 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/35 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-[0_1px_3px_rgba(42,40,51,0.12)]"
    >
      {children}
    </button>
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
    <ol className="flex flex-col">
      {items.map((s) => (
        <li key={s.name} className={cn("grid grid-cols-[26px_1fr] items-center gap-x-2.5 py-1.5", s.done ? "text-foreground" : "text-muted-foreground")}>
          <span
            className={cn("grid size-[22px] place-items-center rounded-full border-2 text-[13px] font-bold", s.done ? "border-success bg-success text-white" : "border-border")}
            aria-hidden
          >
            {s.done ? "✓" : ""}
          </span>
          {s.href ? (
            <a className={cn(LINK, "justify-self-start text-inherit hover:text-primary-strong")} href={s.href}>
              {s.name}
            </a>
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
  // the browser's own list (not the kit's Select): every choice stays in the page's text, and the keys work as ever
  return (
    <label data-ui className="flex flex-col gap-1.5">
      {def.label ? <span className="font-bold">{def.label}</span> : null}
      <select
        className="h-11 w-full min-w-0 cursor-pointer rounded-md border border-input bg-card px-3.5 text-base text-foreground shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Theo mặc định của {short}</option>
        {def.choices?.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
      {hint ? <span className="text-sm text-muted-foreground">{hint}</span> : null}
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
      <div className={EMPTY}>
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
    <SideCard title="Tuỳ chọn">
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
          <Switch
            key={d.name}
            label={d.help[0].toUpperCase() + d.help.slice(1)}
            checked={video.flags[d.name] === true}
            disabled={working || busy !== null}
            onChange={(on) => void change(d.name, on)}
          />
        ),
      )}
      {working && defs.length ? <p className={WHY}>Đợi việc đang làm xong rồi đổi tuỳ chọn.</p> : null}
      {problem ? <Problem {...problem} /> : null}
    </SideCard>
  );
}

// A switch: a tick box with its help as the label (a click on the label ticks it too).
function Switch({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start gap-2.5 py-1">
      <Checkbox id={id} className="mt-0.5" checked={checked} disabled={disabled} onCheckedChange={(c) => onChange(c === true)} />
      <label htmlFor={id} className={disabled ? "cursor-default" : "cursor-pointer"}>
        <span>{label}</span>
      </label>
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
    <SideCard title="File trên máy">
      <div className="flex flex-col gap-4">
        {files.map(({ q, f, label }) => {
          const name = `${video.title} - bộ ${setTitle} - ${q === "draft" ? "bản nháp" : "1080p"}.mp4`;
          return (
            <div key={q} className="flex flex-col gap-2">
              <div className="font-semibold">{label}</div>
              <Button asChild variant="outline" className="w-full">
                <a href={`${mediaUrl(f)}&download=${encodeURIComponent(name)}`} download={name}>
                  <Download aria-hidden />
                  Tải về
                </a>
              </Button>
              <Button variant="outline" className="w-full" busy={busy === q} onClick={() => void reveal(q)}>
                {busy === q ? null : <FolderOpen aria-hidden />}
                Mở thư mục chứa file
              </Button>
            </div>
          );
        })}
      </div>
      {problem ? <Problem {...problem} /> : null}
    </SideCard>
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
      <div data-ui className="flex flex-col gap-6">
        <p className="-mt-4 text-[19px] text-muted-foreground">Bộ chữ {setTitle}</p>
        {problem ? <Problem {...problem} /> : null}
        <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-7">
          <div className="flex min-w-0 flex-col gap-4">
            <div>
              {previewing ? <LivePreview video={video} /> : <Player video={video} />}
              {previewing ? (
                <PlayerBar>
                  <span className="font-bold">Xem thử</span>
                  <span className="ml-auto text-[15px] text-muted-foreground">chạy ngay trên trang, chưa phải video đã làm</span>
                </PlayerBar>
              ) : null}
            </div>
            {(["draft", "final"] as const)
              .filter((q) => video.stale[q] || video.staleOptions[q] || video.staleAssets[q])
              .map((q) => (
                <div key={q} className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 rounded-md bg-accent px-4 py-3">
                  <span className="min-w-[200px] flex-1 font-semibold">
                    {q === "draft" ? "Bản nháp" : "Bản đẹp (1080p)"} này làm trước khi{" "}
                    {andList(
                      [video.stale[q] ? `${words.content} được sửa` : null, video.staleAssets[q] ? "hình của từ được đổi" : null, video.staleOptions[q] ? "đổi tuỳ chọn" : null].filter(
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
              <div className="rounded-md bg-muted px-4.5 py-3.5">
                <div className="mb-1 font-bold">Ghi chú</div>
                <ul className="list-disc pl-5">
                  {video.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <aside className="flex flex-col gap-4">
            {working ? (
              <SideCard title="Đang làm">
                {job && isActive(job) ? (
                  <>
                    <div className="font-semibold">{job.title}</div>
                    <JobProgress job={job} />
                  </>
                ) : (
                  <div className="text-[15px] text-muted-foreground">Đang chờ tới lượt…</div>
                )}
                <a className={cn(LINK, "self-start text-[15px] text-primary-strong")} href="#/queue">
                  Xem trong hàng đợi
                </a>
              </SideCard>
            ) : null}

            {video.stage === "review" ? (
              // as the kit's Problem looks, with the list of what to fix between what happened and what to do
              <div className="flex gap-3.5 rounded-md border border-[#f3caca] bg-destructive-soft px-5 py-4" role="alert">
                <span className="grid size-7 flex-none place-items-center rounded-full bg-destructive font-bold text-white" aria-hidden>
                  !
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold">{capital(words.short)} này còn chỗ cần xem lại</div>
                  <ul className="mt-1 mb-1.5 list-disc pl-4.5">
                    {toFix.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                  {onlyPending ? (
                    <Button asChild className="mt-1">
                      <a href={reviewHash(video.id)}>{capital(words.review ?? "")}</a>
                    </Button>
                  ) : (
                    <p className="mt-0.5">
                      {video.review ? `Bấm "${capital(words.review ?? "")}" để sửa.` : `Nhờ chủ dự án sửa ${words.short} này.`}
                    </p>
                  )}
                </div>
              </div>
            ) : null}

            <SideCard title="Làm tiếp">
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
                <span className="flex flex-col gap-1">
                  <Button variant="outline" className="w-full" disabled>
                    Đăng lên YouTube
                  </Button>
                  <span className="text-sm text-muted-foreground italic">sẽ có ở bản sau</span>
                </span>
              </div>
            </SideCard>

            <Files video={video} setTitle={setTitle} />

            <Options video={video} defs={shownFlags(flags)} words={words} working={working} />

            <SideCard title="Các chặng">
              <Stages video={video} words={words} />
            </SideCard>

            <Button variant="destructive-outline" className="w-full" busy={busy === "delete"} disabled={working} onClick={() => setAsking(true)}>
              Xoá video trên máy
            </Button>
          </aside>
        </div>
      </div>
      <Confirm open={asking} title="Xoá video này trên máy?" yes="Xoá video" onYes={remove} onNo={() => setAsking(false)}>
        <p>
          {hasFiles
            ? `Bản nháp và bản đẹp của video này sẽ bị xoá khỏi máy, không lấy lại được. Muốn xem lại thì phải làm lại. ${capital(words.script)} vẫn còn.`
            : `Video này sẽ bị bỏ khỏi bảng. ${capital(words.script)} vẫn còn.`}
        </p>
      </Confirm>
    </Page>
  );
}

// While the video list loads: grey blocks where the title, the player and the side column will be.
function Loading() {
  return (
    <main data-ui className="mx-auto max-w-[1160px] px-8 pt-9 pb-20" aria-busy>
      <Skeleton className="mb-3 h-9 w-72" />
      <Skeleton className="mb-6 h-6 w-48" />
      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-7">
        <Skeleton className="aspect-video w-full rounded-lg" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      </div>
    </main>
  );
}

export function VideoPage({ id }: { id: string }) {
  const { data, error } = useVideos();
  const formats = useFormats();
  const video = data?.find((v) => v.id === id);
  const title = useSetTitles(video ? [video.format] : []);
  const failed = error ?? formats.error;
  if (failed && (!data || !formats.data)) return <Page title="Video">{<Problem {...asProblem(failed)} />}</Page>;
  if (!data || !formats.data) return <Loading />;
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
  const flags = formats.data.find((f) => f.id === video.format)?.flags ?? [];
  return <Video video={video} setTitle={title(video.format, video.set)} words={wordsOf(formats.data, video.format)} flags={flags} />;
}
