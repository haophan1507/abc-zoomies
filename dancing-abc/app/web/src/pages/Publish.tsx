// Trang đăng (#/publish/<key>): the texts, the cover and the time of one 1080p video before it goes to the connected
// YouTube channel. The video always goes up private; "Hẹn giờ công khai" gives it the time YouTube makes it public
// by itself. Claude can draft the texts (in English), which the person reads and changes before publishing.
import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Field, Input, Label, RadioGroup, RadioGroupItem, Section, Stand, Textarea, TextLink } from "@/ui";
import { api, asProblem } from "../api";
import { clock, hasEnded, mediaUrl, useQueue, useVideos, videoHash, type Job, type VideoFile } from "../data";
import { askToNotify, sayProblem, sayQueued } from "../notify";
import { PlaylistPicker } from "../PlaylistPicker";
import { postedProblem } from "../sameName";
import { ThumbnailBox } from "../ThumbnailBox";
import { NearSetHint } from "./Posted";
import { shortHash } from "./Shorts";
import { Confirm, Page, PageLoading, Problem } from "../ui";
import { fromBoxes, toBoxes, WhenBoxes, whenProblem } from "../YoutubePanel";
import { fullTime, stateText, useYoutube, type YoutubeChannel } from "../youtube";

type Target = { key: string; title: string; file: string; fileAt: number; seconds: number; videoIds: string[]; thumbnail?: VideoFile | null; warnings: string[]; short?: true };
type Form = { target: Target; channel: YoutubeChannel | null; title: string; description: string; tags: string[]; kids: boolean; synthetic: boolean; playlists: string[]; publishAt: number };
type Texts = { title: string; description: string; tags: string[] };
// thumbnail = the one the app drew for the video
type Cover = { at: number } | { file: string; url: string } | { thumbnail: true } | null;

const HINT = "text-sm text-muted-foreground";
const tagsOf = (text: string) => [...new Set(text.split(",").map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean))];
// as YouTube counts them, with the two tags the app adds (youtube.mjs tagsLength, tagOf, upload.mjs)
const tagsLength = (tags: string[]) => tags.reduce((n, t) => n + t.length + (/\s/.test(t) ? 2 : 0), Math.max(0, tags.length - 1));
const appTags = (key: string) => [("abcz:" + key).length <= 100 ? "abcz:" + key : "abcz:#0123456789abcdef", "abcz-up:00000000-0000-0000-0000-000000000000"];

function problems(key: string, t: Texts): { title?: string; description?: string; tags?: string } {
  const out: { title?: string; description?: string; tags?: string } = {};
  if (!t.title.trim()) out.title = "Chưa có tiêu đề.";
  else if ([...t.title].length > 100) out.title = "Tiêu đề dài quá 100 ký tự.";
  else if (/[<>]/.test(t.title)) out.title = "Tiêu đề không được có dấu < hoặc >.";
  if (new TextEncoder().encode(t.description).length > 5000) out.description = "Mô tả dài quá.";
  else if (/[<>]/.test(t.description)) out.description = "Mô tả không được có dấu < hoặc >.";
  if (t.tags.some((x) => x.length > 100)) out.tags = "Có thẻ dài quá 100 ký tự.";
  else if (tagsLength([...t.tags, ...appTags(key)]) > 500) out.tags = "Nhiều thẻ quá, bớt vài thẻ.";
  return out;
}

function PublishForm({ form }: { form: Form }) {
  const key = form.target.key;
  const [title, setTitle] = useState(form.title);
  const [description, setDescription] = useState(form.description);
  const [tags, setTags] = useState(form.tags.join(", "));
  const [kids, setKids] = useState(form.kids);
  const [synthetic, setSynthetic] = useState(form.synthetic);
  // those of the last video of the same script, until changed
  const [playlists, setPlaylists] = useState(form.playlists);
  // until they are on the page none is sent: nobody saw what was ticked
  const [listed, setListed] = useState(false);
  const [mode, setMode] = useState<"schedule" | "private">("schedule");
  const start = toBoxes(form.publishAt);
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [cover, setCover] = useState<Cover>(form.target.thumbnail ? { thumbnail: true } : null);
  // the thumbnail as it is now: one made while this page is open becomes the cover, unless another was chosen
  const { data: videos } = useVideos();
  const live = videos?.find((v) => v.id === key);
  const thumbnail = live ? live.thumbnail : form.target.thumbnail;
  const had = useRef(Boolean(form.target.thumbnail));
  useEffect(() => {
    if (thumbnail && !had.current) setCover((c) => c ?? { thumbnail: true });
    if (!thumbnail) setCover((c) => (c && "thumbnail" in c ? null : c));
    had.current = Boolean(thumbnail);
  }, [thumbnail]);
  const [busy, setBusy] = useState<"" | "cover" | "publish" | "claude">("");
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<{ what: string; next: string; detail?: string } | null>(null);
  const player = useRef<HTMLVideoElement>(null);
  const { data: yt } = useYoutube();
  const { data: queue } = useQueue();

  // Claude's draft: the job asked for, and the texts it replaced
  const [claudeJob, setClaudeJob] = useState<string | null>(null);
  const [mine, setMine] = useState<Texts | null>(null);
  const job: Job | undefined = claudeJob ? queue?.jobs.find((j) => j.id === claudeJob) : undefined;
  useEffect(() => {
    if (!job || !hasEnded(job.state)) return;
    setClaudeJob(null);
    const r = job.result as Texts | undefined;
    if (job.state === "done" && r) {
      setMine({ title, description, tags: tagsOf(tags) });
      setTitle(r.title);
      setDescription(r.description);
      setTags(r.tags.join(", "));
      void api.post(`/api/jobs/${encodeURIComponent(job.id)}/taken`).catch(() => {});
    } else if (job.state === "failed") setProblem({ what: "Claude chưa viết được.", next: job.problems[0] ?? "Bấm lại để thử lần nữa." });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the job ending is what to act on
  }, [job?.state, job?.result]);

  const texts: Texts = { title: title.trim(), description: description.trim(), tags: tagsOf(tags) };
  const wrong = problems(key, texts);
  const at = mode === "schedule" ? fromBoxes(date, time) : null;
  const whenWrong = at === null ? null : whenProblem(at);
  const blocked = Object.keys(wrong).length > 0 || whenWrong !== null;
  // said in red, never in the way: the person may want it so
  const sameTitle = postedProblem(yt, texts.title);
  const already = yt?.byKey[key]?.videos.filter((v) => v.state !== "gone") ?? [];

  const askClaude = async () => {
    setBusy("claude");
    setProblem(null);
    try {
      setClaudeJob((await api.post<Job>("/api/youtube/describe", { key })).id);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy("");
    }
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy("cover");
    setProblem(null);
    try {
      const sent = await fetch(`/api/youtube/cover`, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream", "x-app-token": (await (await fetch("/api/session")).json() as { token: string }).token },
        body: file,
      });
      const r = (await sent.json()) as { file?: string; error?: { what: string; next: string } };
      if (!sent.ok || !r.file) throw Object.assign(new Error(r.error?.what ?? "Không gửi được ảnh."), { what: r.error?.what ?? "Không gửi được ảnh.", next: r.error?.next ?? "Thử lại." });
      setCover({ file: r.file, url: URL.createObjectURL(file) });
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy("");
    }
  };

  const publish = async () => {
    setAsking(false);
    askToNotify();
    setBusy("publish");
    setProblem(null);
    try {
      const sent = cover === null ? null : "at" in cover ? { at: cover.at } : "thumbnail" in cover ? { thumbnail: true } : { file: cover.file };
      const j = await api.post<Job>("/api/youtube/publish", { key, ...texts, kids, synthetic, cover: sent, ...(listed ? { playlists } : {}), publishAt: at });
      sayQueued([j.title]);
      // back to the video's page; a compilation's page is the one this came from
      if (key.startsWith("short/")) location.hash = shortHash(key.slice(6));
      else if (key.startsWith("ghep/")) history.back();
      else location.hash = videoHash(key);
    } catch (e) {
      const p = asProblem(e);
      setProblem(p);
      sayProblem(p);
    } finally {
      setBusy("");
    }
  };

  const name = form.target.file.split("/").pop() ?? "";
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-5">
        {problem ? <Problem {...problem} /> : null}
        {already.length ? (
          <div className="rounded-md bg-muted px-4 py-3 text-sm">
            Video này đã có {already.length} bản trên kênh (bản mới nhất: {stateText(already[0])}). Bấm đăng sẽ thêm một bản nữa.
          </div>
        ) : null}
        {form.target.warnings.length ? (
          <div className="rounded-md bg-muted px-4 py-3 text-sm">
            <ul className="list-disc pl-5">
              {form.target.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <Section title="Chữ trên YouTube">
          <div className="flex flex-col gap-4">
            <Field label="Tiêu đề" hint={`${[...title].length}/100 ký tự`} error={wrong.title ?? sameTitle}>
              <Input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="Mô tả" error={wrong.description}>
              <Textarea rows={7} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <Field label="Thẻ" hint="Cách nhau bằng dấu phẩy." error={wrong.tags}>
              <Input value={tags} onChange={(e) => setTags(e.target.value)} />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" busy={busy === "claude" || Boolean(claudeJob)} onClick={() => void askClaude()}>
                {claudeJob ? "Claude đang viết…" : "Nhờ Claude viết"}
              </Button>
              {mine ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setTitle(mine.title);
                    setDescription(mine.description);
                    setTags(mine.tags.join(", "));
                    setMine(null);
                  }}
                >
                  Trả lại chữ của tôi
                </Button>
              ) : null}
              <span className={HINT}>Gửi cho Claude tên video, độ dài và lời của video. Claude viết bằng tiếng Anh; đọc lại và sửa trước khi đăng.</span>
            </div>
          </div>
        </Section>

        {form.target.short ? (
          <Section title="Shorts">
            <div className="flex flex-wrap items-start gap-4">
              <Stand asChild className="aspect-[9/16] w-60 flex-none">
                {/* a plain page, not a Remotion composition: the browser's own player */}
                {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
                <video src={mediaUrl({ file: name, at: form.target.fileAt })} controls preload="metadata" />
              </Stand>
              <p className={`${HINT} min-w-50 flex-1`}>YouTube tự nhận video dọc ngắn này là Shorts và tự lấy một khung hình làm ảnh bìa.</p>
            </div>
          </Section>
        ) : (
        <Section title="Ảnh bìa">
          <div className="flex flex-col gap-3">
            {thumbnail !== undefined ? (
              <div className="flex flex-col gap-3">
                <ThumbnailBox videoId={key} name={form.target.title} thumbnail={thumbnail} />
                {thumbnail && !(cover && "thumbnail" in cover) ? (
                  <Button variant="outline" className="self-start" onClick={() => setCover({ thumbnail: true })}>
                    Dùng ảnh bìa này
                  </Button>
                ) : null}
                <p className={HINT}>Hoặc lấy một khung hình của video:</p>
              </div>
            ) : null}
            <Stand asChild>
              {/* a plain page, not a Remotion composition: the browser's own player */}
              {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
              <video ref={player} src={mediaUrl({ file: name, at: form.target.fileAt })} controls preload="metadata" />
            </Stand>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" onClick={() => setCover({ at: player.current?.currentTime ?? 0 })}>
                Lấy hình này
              </Button>
              <label className="cursor-pointer">
                <span className="text-sm font-semibold text-primary-strong underline underline-offset-3">{busy === "cover" ? "Đang gửi ảnh…" : "Hoặc chọn file ảnh"}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void pickFile(e.target.files?.[0])} />
              </label>
              {cover ? (
                <Button variant="ghost" size="sm" onClick={() => setCover(null)}>
                  Bỏ ảnh bìa
                </Button>
              ) : null}
            </div>
            <p className={HINT}>
              {cover === null
                ? "Chưa chọn: YouTube tự lấy một khung hình. Kéo video tới khung muốn dùng rồi bấm Lấy hình này."
                : "at" in cover
                  ? `Ảnh bìa: khung hình ở ${clock(cover.at)}.`
                  : "thumbnail" in cover
                    ? "Ảnh bìa: ảnh máy làm theo mẫu của bài, ở trên cùng."
                    : "Ảnh bìa: file ảnh đã chọn."}
            </p>
            {/* a page, not a video: the browser's own image of the file the person chose */}
            {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
            {cover && "url" in cover ? <img src={cover.url} alt="Ảnh bìa đã chọn" className="aspect-video w-64 rounded-md object-cover" /> : null}
          </div>
        </Section>
        )}
      </div>

      <aside className="flex flex-col gap-4">
        {form.channel ? (
          <Section size="sm" title="Danh sách phát">
            <PlaylistPicker
              chosen={playlists}
              onChange={setPlaylists}
              onRead={(have) => {
                setListed(true);
                setPlaylists((c) => c.filter((id) => have.includes(id)));
              }}
            />
          </Section>
        ) : null}
        <Section size="sm" title="Đăng">
          <div className="flex flex-col gap-4">
            <div className="text-sm">
              Kênh: <span className="font-semibold">{form.channel?.title ?? "chưa nối"}</span>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox checked={kids} onCheckedChange={(c) => setKids(c === true)} className="mt-0.5" />
              <span>Dành cho trẻ em</span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox checked={synthetic} onCheckedChange={(c) => setSynthetic(c === true)} className="mt-0.5" />
              <span>Có nội dung làm bằng AI trông như thật</span>
            </label>
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as "schedule" | "private")} className="gap-3">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="schedule" id="mode-schedule" />
                  <Label htmlFor="mode-schedule">Hẹn giờ công khai</Label>
                </div>
                {mode === "schedule" ? (
                  <div className="pl-6">
                    <WhenBoxes
                      date={date}
                      time={time}
                      onChange={(d, t) => {
                        setDate(d);
                        setTime(t);
                      }}
                    />
                    <p className={`${HINT} mt-1`}>Video lên kênh ở chế độ riêng tư, tới giờ YouTube tự công khai.</p>
                    {form.target.videoIds.length && at !== null && Number.isFinite(at) ? <NearSetHint ytKey={key} at={at} /> : null}
                  </div>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="private" id="mode-private" />
                <Label htmlFor="mode-private">Chỉ riêng tư, hẹn giờ sau</Label>
              </div>
            </RadioGroup>
            <Button busy={busy === "publish"} disabled={blocked || !form.channel} onClick={() => (mode === "schedule" ? setAsking(true) : void publish())}>
              Đăng lên YouTube
            </Button>
            {blocked ? <p className={HINT}>Sửa những chỗ báo đỏ rồi bấm đăng.</p> : sameTitle ? <p className="text-sm text-destructive">Tiêu đề đang trùng với video khác. Nên sửa; vẫn đăng được nếu bạn muốn.</p> : null}
            <TextLink className="self-start text-sm" href="#/queue">
              Xem hàng đợi
            </TextLink>
          </div>
        </Section>
      </aside>

      <Confirm open={asking} title="Đăng và hẹn giờ công khai?" yes="Đăng lên YouTube" onYes={() => void publish()} onNo={() => setAsking(false)}>
        <p>
          Kênh <b>{form.channel?.title}</b> sẽ có video <b>{texts.title}</b>, riêng tư cho tới <b>{at !== null && Number.isFinite(at) ? fullTime(at) : ""}</b>, rồi YouTube tự công khai.
        </p>
      </Confirm>
    </div>
  );
}

export function PublishPage({ ytKey }: { ytKey: string }) {
  const [state, setState] = useState<{ form?: Form; error?: unknown }>({});
  useEffect(() => {
    let live = true;
    api.get<Form>(`/api/youtube/form/${ytKey.split("/").map(encodeURIComponent).join("/")}`).then(
      (form) => live && setState({ form }),
      (error: unknown) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
  }, [ytKey]);
  if (state.error) {
    return (
      <Page title="Đăng lên YouTube">
        <Problem {...asProblem(state.error)} />
      </Page>
    );
  }
  if (!state.form) return <PageLoading />;
  return (
    <Page title="Đăng lên YouTube" sub={state.form.target.title}>
      <PublishForm form={state.form} />
    </Page>
  );
}
