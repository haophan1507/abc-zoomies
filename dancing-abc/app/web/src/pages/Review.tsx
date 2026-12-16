// Trang soát: the format's own review screen (src/formats/review.ts) beside a live preview of the script being edited.
// The page is only the frame: it loads and saves the script, asks the server what is wrong with an edit, and hands the
// screen the preview's time and the ways to move it.
import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import type { ReviewProblem } from "../../../../src/formats/cliTypes";
import type { ReviewProps } from "../../../../src/formats/types";
import { api, ApiError, asProblem } from "../api";
import { useLeaveGuard } from "../App";
import { Assists, MARK } from "../Assist";
import { capital, pendingText, renameOf, useFormats, useVideos, videoHash, videoPath, wordsOf } from "../data";
import type { Assist, FormatWords, Job, VideoView } from "../data";
import { useTopic } from "../live";
import { askToNotify, say, sayProblem, sayQueued } from "../notify";
import { Preview } from "../Preview";
import type { PreviewHandle } from "../Preview";
import { AskClaude, Button, Confirm, Page, PageLoading, Problem } from "../ui";
import { Button as KitButton, Note, Section, Skeleton } from "@/ui";
import { useWordPictures } from "../WordPictures";

type Shown = { what: string; next: string; detail?: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- formats differ in their script types
type Screen = React.FC<ReviewProps<any>>;
type Saved = { script: unknown; version: number; pending: number; problems: ReviewProblem[]; hasOriginal: boolean; busy: boolean };
type Check = { pending: number; problems: ReviewProblem[]; valid: boolean; invalid?: string };

// The review screens are loaded with the first review page, not with the page's main bundle.
let reviews: Promise<Record<string, Screen>> | null = null;
function loadReviews(): Promise<Record<string, Screen>> {
  reviews ??= import("../../../../src/formats/review").then((m) => m.REVIEWS);
  reviews.catch(() => (reviews = null));
  return reviews;
}

// the preview draws the video again only when what it plays changes, not with each key typed in the list
const LivePreview = memo(Preview);

// the two columns: the format's screen, and the preview with what helps it; a narrower preview under 1100px. The
// window scrolls the list; the preview stays in view beside it (under the page's head: --page-top, ui.tsx)
const LAYOUT = "grid grid-cols-[minmax(0,1fr)_480px] items-start gap-6 max-[1100px]:grid-cols-[minmax(0,1fr)_380px]";

function Review({ video, words, assists }: { video: VideoView; words: FormatWords; assists: Assist[] }) {
  const { short, machine } = words;
  const path = `/api/scripts/${encodeURIComponent(video.format)}/${encodeURIComponent(video.script)}`;
  // undefined = still loading; null = this format has no review step
  const [screen, setScreen] = useState<Screen | null | undefined>(undefined);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [unreadable, setUnreadable] = useState<(Shown & { hasOriginal: boolean }) | null>(null);
  const [script, setScript] = useState<unknown>(null);
  const [dirty, setDirty] = useState(false);
  // what the server says of the script being edited (`of`), and the last script it found valid, for the preview
  const [check, setCheck] = useState<(Check & { of: unknown }) | null>(null);
  const [lastValid, setLastValid] = useState<unknown>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [asking, setAsking] = useState<"revert" | "changed" | null>(null);
  const [sec, setSec] = useState(0);
  const [focus, setFocus] = useState<number | undefined>(undefined);
  // the lines Claude changed, until they are saved or discarded
  const [marked, setMarked] = useState<ReviewProps<unknown>["marked"]>(undefined);
  const preview = useRef<PreviewHandle>(null);
  const checks = useRef(0);
  const guard = useLeaveGuard(dirty);
  // the word pictures change apart from the script: at once, with no Lưu
  const art = useWordPictures();

  useEffect(() => {
    loadReviews().then(
      (r) => setScreen(() => r[video.format] ?? null),
      (e: unknown) => setProblem(asProblem(e)),
    );
  }, [video.format]);

  const take = (s: Saved) => {
    checks.current++;
    setSaved(s);
    setScript(s.script);
    setLastValid(s.script);
    setDirty(false);
    setCheck(null);
    setUnreadable(null);
    setMarked(undefined);
  };

  const load = useCallback(async () => {
    try {
      take(await api.get<Saved>(path));
    } catch (e) {
      const body = e instanceof ApiError ? (e.body as { unreadable?: unknown; hasOriginal?: unknown } | null) : null;
      if (body?.unreadable) {
        setSaved(null);
        setUnreadable({ ...asProblem(e), hasOriginal: body.hasOriginal === true });
      } else setProblem(asProblem(e));
    }
  }, [path]);

  useEffect(() => {
    void load();
  }, [load]);

  // a script being made again (its format's import step) is read only until that ends
  useTopic("videos", () => {
    if (saved?.busy) void load();
  });

  // An edit is checked by the server once the typing stops; only the answer for the latest edit is kept.
  useEffect(() => {
    if (!dirty) return;
    const n = ++checks.current;
    const t = setTimeout(() => {
      api.post<Check>(`${path}/check`, { script }).then(
        (c) => {
          if (n !== checks.current) return;
          // a script the schema refuses has no count of its own: the last one stays
          setCheck((prev) => ({ ...c, pending: c.valid ? c.pending : (prev?.pending ?? saved?.pending ?? 0), of: script }));
          if (c.valid) setLastValid(script);
        },
        () => {},
      );
    }, 400);
    return () => clearTimeout(t);
  }, [dirty, script, path, saved?.pending]);

  const act = async (name: string, call: () => Promise<void>) => {
    setBusy(name);
    setProblem(null);
    try {
      await call();
    } catch (e) {
      if (e instanceof ApiError && (e.body as { changed?: unknown } | null)?.changed) setAsking("changed");
      else {
        setProblem(asProblem(e));
        sayProblem(asProblem(e));
      }
    } finally {
      setBusy(null);
    }
  };
  const save = (force: boolean) => {
    setAsking(null);
    if (!saved) return;
    void act("save", async () => {
      take(await api.put<Saved>(path, { script, version: saved.version, ...(force ? { force: true } : {}) }));
      setNote("Đã lưu.");
      say("Đã lưu", { body: video.local.draft ? `Bản nháp chưa đổi theo: bấm “Làm lại bản nháp” để có.` : undefined });
    });
  };
  const revert = () => {
    setAsking(null);
    void act("revert", async () => {
      take(await api.post<Saved>(`${path}/revert`));
      setNote(`Đã trả về bản ${machine}.`);
      say(`Đã trả về bản ${machine}`);
    });
  };
  const discard = () => {
    if (!saved) return;
    take(saved);
    setProblem(null);
    say("Đã bỏ thay đổi chưa lưu");
  };
  const reload = () => {
    setAsking(null);
    setNote(null);
    void act("reload", load);
  };
  const redraft = () => {
    askToNotify();
    void act("draft", async () => {
      sayQueued([(await api.post<Job>(`${videoPath(video.id)}/render`, { quality: "draft" })).title], Boolean(video.local.draft));
      location.hash = videoHash(video.id);
    });
  };

  const seek = useCallback((s: number) => preview.current?.seek(s), []);
  const play = useCallback((from: number, to?: number) => preview.current?.play(from, to), []);
  const onTime = useCallback((s: number) => setSec(Math.floor(s * 10) / 10), []);
  const show = (line: number) => {
    // the same line twice still scrolls: the screen sees the focus change
    setFocus(undefined);
    requestAnimationFrame(() => setFocus(line));
  };

  // a script reviewed with no video of its own (video.id empty) goes back to the page of scripts
  const own = video.id === "";
  const back = (
    <KitButton asChild variant="outline">
      <a href={own ? "#/scripts" : videoHash(video.id)}>{own ? "Về danh sách" : "Về trang video"}</a>
    </KitButton>
  );
  const revertButton = saved?.hasOriginal || unreadable?.hasOriginal ? (
    <Button busy={busy === "revert"} disabled={(busy !== null && busy !== "revert") || saved?.busy} onClick={() => setAsking("revert")}>
      Trả về bản {machine}
    </Button>
  ) : null;
  const dialogs = (
    <>
      <Confirm
        open={asking === "revert"}
        title={`Trả ${short} về bản ${machine}?`}
        yes={`Trả về bản ${machine}`}
        onYes={revert}
        onNo={() => setAsking(null)}
      >
        <p className="m-0">
          {capital(short)} sẽ về đúng như lúc {machine} xong. Mọi sửa đổi trên {short} này, cả những lần đã lưu, sẽ mất và không lấy lại được.
        </p>
      </Confirm>
      <Confirm open={asking === "changed"} title={`${capital(short)} đã bị sửa ở chỗ khác. Ghi đè hay tải lại?`} yes="Ghi đè" onYes={() => save(true)} onNo={() => setAsking(null)}>
        <p className="m-0">Ghi đè: bản bạn đang sửa thay bản kia. Tải lại: bỏ các sửa đổi của bạn để xem bản kia.</p>
        <Button onClick={reload}>Tải lại</Button>
      </Confirm>
      <Confirm open={guard.leaving !== null} title="Còn thay đổi chưa lưu" yes="Rời trang, bỏ thay đổi" no="Ở lại" onYes={guard.leave} onNo={guard.stay}>
        <p className="m-0">Những gì bạn sửa trên {short} này chưa được lưu. Rời trang thì chúng sẽ mất.</p>
      </Confirm>
    </>
  );

  if (screen === null) {
    return (
      <Page title={video.title}>
        <Problem what="Dạng video này không có bước soát." next="Quay lại trang video để làm tiếp." action={back} />
      </Page>
    );
  }
  if (unreadable) {
    return (
      <Page title={video.title}>
        <div className="flex flex-col gap-5">
          {problem ? <Problem {...problem} /> : null}
          <Problem what={unreadable.what} next={unreadable.next} action={revertButton ?? back} />
        </div>
        {dialogs}
      </Page>
    );
  }
  if (!saved || screen === undefined) {
    return (
      <Page title={video.title} sub={problem ? undefined : <p className="text-sm">Đang mở {short}…</p>}>
        {problem ? (
          <Problem {...problem} />
        ) : (
          <div className="flex flex-col gap-5" aria-busy>
            <div className={LAYOUT}>
              <Skeleton className="h-[60vh]" />
              <Skeleton className="aspect-video" />
            </div>
          </div>
        )}
      </Page>
    );
  }

  const Screen = screen;
  const current = dirty && check ? check : saved;
  const readOnly = saved.busy || busy !== null;
  // every edit comes in here: the screen's, and a script Claude gave back
  const change = (next: unknown) => {
    if (readOnly) return;
    setScript(next);
    setDirty(true);
    setNote(null);
  };
  // the preview only ever plays a script the server has found valid: the saved one, then each edit it accepts
  const behind = dirty && check !== null && check.of === script && !check.valid;

  return (
    <Page
      title={video.title}
      rename={renameOf(video, words)}
      stickyHead
      sub={
        <>
          <span className={current.pending ? "font-semibold text-destructive" : "font-semibold text-success"}>
            {current.pending ? pendingText(words, current.pending) : `không còn ${words.line ?? "chỗ"} nào cần xem`}
          </span>
          {note && !dirty ? (
            <>
              <Note ok>{note}</Note>
              {video.local.draft ? (
                <Button busy={busy === "draft"} disabled={(busy !== null && busy !== "draft") || Boolean(video.job)} onClick={redraft}>
                  Làm lại bản nháp
                </Button>
              ) : null}
            </>
          ) : null}
        </>
      }
      actions={
        <>
          {revertButton}
          <Button disabled={!dirty || readOnly} onClick={discard}>
            Bỏ thay đổi
          </Button>
          <Button kind="primary" busy={busy === "save"} disabled={!dirty || saved.busy || (busy !== null && busy !== "save")} onClick={() => save(false)}>
            Lưu
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {saved.busy ? <div className="rounded-md bg-muted px-4 py-3">{capital(short)} này đang được nhập lại, đợi xong rồi soát.</div> : null}
        {problem ? <Problem {...problem} /> : null}
        <div className={LAYOUT}>
          <fieldset className="m-0 min-w-0 border-0 p-0" disabled={readOnly}>
            <Screen
              script={script}
              onChange={change}
              marked={marked}
              pictures={art.pictures}
              problems={current.problems}
              sec={sec}
              seek={seek}
              play={play}
              focus={focus}
            />
          </fieldset>
          {/* taller than a small window: it scrolls under the mouse, with no second bar beside the window's; what is
              wrong comes right under the preview, so only the helpers may be cut */}
          <aside className="sticky top-(--page-top) flex max-h-[calc(100dvh-var(--page-top)-12px)] min-w-0 flex-col gap-4 overflow-y-auto [scrollbar-width:none] *:shrink-0">
            <LivePreview ref={preview} format={video.format} script={lastValid} set={video.set} options={video.options} stamp={art.stamp} onTime={onTime} />
            {behind ? <p className="m-0 text-sm text-muted-foreground">Khung xem thử đang hiện bản trước khi có chỗ sai.</p> : null}
            <Section size="sm" title={current.problems.length ? `Chỗ cần sửa (${current.problems.length})` : "Không có chỗ nào cần sửa"}>
              {current.problems.length ? (
                <ul className="m-0 list-disc space-y-1.5 pl-5 text-destructive">
                  {current.problems.map((p, i) => (
                    <li key={i}>
                      {p.line === undefined ? (
                        <span className="text-foreground">{p.text}</span>
                      ) : (
                        <button
                          type="button"
                          className="block cursor-pointer rounded-sm text-left text-destructive underline underline-offset-3 outline-none hover:no-underline focus-visible:ring-3 focus-visible:ring-ring/35"
                          onClick={() => show(p.line as number)}
                        >
                          {p.text}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
            <Assists
              assists={assists}
              path={path}
              about={`${video.format}/${video.script}`}
              script={script}
              words={words}
              dirty={dirty}
              disabled={readOnly}
              onResult={(next, lines) => {
                if (readOnly) return;
                change(next);
                setMarked({ lines, tag: MARK });
              }}
            />
            <AskClaude about={{ kind: "script", id: `${video.format}/${video.script}` }} label={`Hỏi Claude về ${words.short} này`} />
          </aside>
        </div>
      </div>
      {dialogs}
    </Page>
  );
}

// The review of a script from the page of scripts: no video of its own, so a video is made up for the page, with the set the
// format suggests (the preview needs one); nothing of it is saved or listed.
export function ScriptReviewPage({ format, script }: { format: string; script: string }) {
  const formats = useFormats();
  const [video, setVideo] = useState<VideoView | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  useEffect(() => {
    api.get<{ title: string; set: string; options: Record<string, unknown> }>(`/api/scripts/${encodeURIComponent(format)}/${encodeURIComponent(script)}/preview`).then(
      (p) =>
        setVideo({
          id: "",
          format,
          script,
          set: p.set,
          flags: {},
          createdAt: 0,
          title: p.title,
          formatTitle: "",
          local: {},
          stage: "review",
          stale: {},
          staleOptions: {},
          staleAssets: {},
          options: p.options,
          problems: [],
          warnings: [],
        }),
      (e: unknown) => setProblem(asProblem(e)),
    );
  }, [format, script]);
  const failed = problem ?? (formats.error ? asProblem(formats.error) : null);
  if (failed) {
    return (
      <Page title="Trang soát">
        <Problem
          {...failed}
          action={
            <KitButton asChild variant="outline">
              <a href="#/scripts">Về danh sách</a>
            </KitButton>
          }
        />
      </Page>
    );
  }
  if (!video || !formats.data) return <PageLoading />;
  return <Review video={video} words={wordsOf(formats.data, format)} assists={formats.data.find((f) => f.id === format)?.assists ?? []} />;
}

export function ReviewPage({ id }: { id: string }) {
  const { data, error } = useVideos();
  const formats = useFormats();
  const video = data?.find((v) => v.id === id);
  // with no video to say whose, the name of the review step when the formats that have one agree on it
  const steps = [...new Set((formats.data ?? []).filter((f) => f.hasReview).map((f) => f.words.review ?? ""))];
  const title = steps.length === 1 && steps[0] ? capital(steps[0]) : "Trang soát";
  const failed = error ?? formats.error;
  if (failed && (!data || !formats.data)) return <Page title={title}>{<Problem {...asProblem(failed)} />}</Page>;
  if (!data || !formats.data) return <PageLoading />;
  if (!video) {
    return (
      <Page title={title}>
        <Problem
          what="Không tìm thấy video này."
          next="Có thể nó vừa bị xoá. Quay về bảng video để chọn video khác."
          action={
            <KitButton asChild variant="outline">
              <a href="#/">Về bảng video</a>
            </KitButton>
          }
        />
      </Page>
    );
  }
  return <Review video={video} words={wordsOf(formats.data, video.format)} assists={formats.data.find((f) => f.id === video.format)?.assists ?? []} />;
}
