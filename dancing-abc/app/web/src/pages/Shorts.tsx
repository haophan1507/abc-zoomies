// Shorts (app/server/shorts.ts): a vertical cut of a finished video. The box on a video's page (ShortsBox), the page that
// ticks the parts to take (#/short-new/<video id>, and #/short-edit/<id> to change one), a Short's own page (#/short/<id>)
// and the list of them at the bottom of the board.
import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button, Checkbox, Field, Input, Section, Stand, TextLink } from "@/ui";
import { api, asProblem } from "../api";
import { capital, isActive, mediaUrl, timeText, useQueue, videoHash, videoPath } from "../data";
import type { Job, Queue, VideoFile } from "../data";
import { useLiveState } from "../live";
import { askToNotify, say, sayProblem, sayQueued } from "../notify";
import { postedProblem, usedProblem } from "../sameName";
import { isOffered, shortTitle, TITLE_CHARS } from "../shortTitle";
import { Confirm, Page, PageLoading, Problem } from "../ui";
import { useYoutube } from "../youtube";
import { YoutubePanel } from "../YoutubePanel";
import { clockText } from "./Compilations";
import { JobProgress } from "./Queue";

type Shown = { what: string; next: string; detail?: string };
export type ShortView = {
  id: string;
  videoId: string;
  videoTitle: string;
  setTitle: string;
  title: string;
  subtitle: string;
  picks: number[];
  words: string[];
  createdAt: number;
  made?: { at: number; seconds: number; videoAt: number };
  local?: VideoFile;
  source: "ok" | "remake" | "gone";
};
type Part = { start: number; end: number; label: string; letters?: string[] };
type Source = { title: string; subtitle: string; file: VideoFile; parts: Part[]; picks: number[]; maxSec: number; warnings: string[] };

type Suggestion = { picks: number[]; start: number; end: number; why: string[] };

const HINT = "text-sm text-muted-foreground";
// longer than this the page says a shorter one is better
const LONG_SEC = 60;
export const shortHash = (id: string) => `#/short/${encodeURIComponent(id)}`;
const newHash = (videoId: string) => `#/short-new/${encodeURIComponent(videoId)}`;
const editHash = (id: string) => `#/short-edit/${encodeURIComponent(id)}`;
const pathOf = (id: string) => `/api/shorts/${encodeURIComponent(id)}`;

const loadShorts = () => api.get<ShortView[]>("/api/shorts");
// what it is cut from may be made again: read again when the videos change too
const useShorts = () => useLiveState<ShortView[]>(loadShorts, { shorts: "reload", videos: "reload" });
const jobOf = (q: Queue | undefined, id: string): Job | undefined => q?.jobs.find((j) => j.kind === "short" && j.about === id && isActive(j));
const newest = (list: ShortView[]) => [...list].sort((a, b) => b.createdAt - a.createdAt);
const stateOf = (s: ShortView, job?: Job) => (job ? "đang làm" : !s.local ? "chưa có file" : s.source === "remake" ? "nên làm lại" : clockText(s.made?.seconds ?? 0));

/** on a video's page: its Shorts and the way to a new one; ready = it has a 1080p version */
export function ShortsBox({ videoId, ready }: { videoId: string; ready: boolean }) {
  const { data } = useShorts();
  const { data: queue } = useQueue();
  const mine = newest((data ?? []).filter((s) => s.videoId === videoId));
  return (
    <Section size="sm" title="Shorts">
      <div className="flex flex-col gap-3">
        {mine.length ? (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
            {mine.map((s) => (
              <li key={s.id}>
                <TextLink className="[overflow-wrap:anywhere]" href={shortHash(s.id)}>
                  {s.title}
                </TextLink>{" "}
                <span className="text-muted-foreground">· {stateOf(s, jobOf(queue, s.id))}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {ready ? (
          <Button asChild variant="outline" className="w-full">
            <a href={newHash(videoId)}>Làm Shorts</a>
          </Button>
        ) : (
          <Button variant="outline" className="w-full" disabled>
            Làm Shorts
          </Button>
        )}
        <p className={HINT}>{ready ? "Video dọc ngắn, cắt từ các câu bạn chọn." : "Làm bản đẹp (1080p) trước rồi mới làm Shorts được."}</p>
      </div>
    </Section>
  );
}

/** at the bottom of the board: every Short, those of deleted videos too */
export function BoardShorts({ queue }: { queue?: Queue }) {
  const { data, error } = useShorts();
  if (error) return <Problem {...asProblem(error)} />;
  if (!data?.length) return null;
  return (
    <Section title="Shorts">
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3 p-0">
        {newest(data).map((s) => (
          <li key={s.id} className="min-w-0 rounded-lg border border-border bg-card p-4">
            <TextLink className="font-semibold [overflow-wrap:anywhere]" href={shortHash(s.id)}>
              {s.title}
            </TextLink>
            <div className={HINT}>
              {s.videoTitle}, bộ {s.setTitle} · {stateOf(s, jobOf(queue, s.id))}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// --- choosing the parts ---

function Picker({ videoId, source, editing }: { videoId: string; source: Source; editing?: ShortView }) {
  const lettersOf = (list: Iterable<number>) => [...list].flatMap((i) => source.parts[i]?.letters ?? []);
  // null = the title offered, which follows the ticked parts until the person types one
  const [typed, setTyped] = useState(() => (editing && !isOffered(editing.title, source.title, lettersOf(editing.picks)) ? editing.title : null));
  const [subtitle, setSubtitle] = useState(editing?.subtitle ?? source.subtitle);
  // the parts of a Short made before the script changed may be others now: only those still there stay ticked
  const [picks, setPicks] = useState(() => new Set((editing?.picks ?? source.picks).filter((i) => source.parts[i])));
  const { data: shorts } = useShorts();
  const taken = (shorts ?? []).filter((s) => s.videoId === videoId && s.id !== editing?.id).map((s) => s.title);
  const title = typed ?? shortTitle(source.title, lettersOf(picks), taken);
  // both lines make its title on YouTube: with another line under it, the same title is another name
  const { data: yt } = useYoutube();
  const whole = `${title} ${subtitle}`;
  const same = title.trim()
    ? (usedProblem((shorts ?? []).filter((s) => s.id !== editing?.id).map((s) => `${s.title} ${s.subtitle}`), whole, "Shorts") ?? postedProblem(yt, whole, editing && `short/${editing.id}`))
    : undefined;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  // the stretches the app finds liveliest: undefined = still measuring, null = could not. The first one is ticked by
  // itself, unless the person ticked something meanwhile or is changing a Short
  const [ideas, setIdeas] = useState<Suggestion[] | null>();
  const touched = useRef(Boolean(editing));
  useEffect(() => {
    let live = true;
    api.get<Suggestion[]>(`${videoPath(videoId)}/short-suggestions`).then(
      (list) => {
        if (!live) return;
        setIdeas(list);
        if (!touched.current && list[0]) setPicks(new Set(list[0].picks));
      },
      () => live && setIdeas(null),
    );
    return () => {
      live = false;
    };
  }, [videoId]);
  // the part (or the suggested stretch) being heard: the player stops at its end
  const [playing, setPlaying] = useState<{ key: string; end: number } | null>(null);
  const player = useRef<HTMLVideoElement>(null);
  const seconds = [...picks].reduce((s, i) => s + source.parts[i].end - source.parts[i].start, 0);
  const tooLong = seconds > source.maxSec;

  const toggle = (i: number, on: boolean) => {
    touched.current = true;
    setPicks((p) => {
      const next = new Set(p);
      if (on) next.add(i);
      else next.delete(i);
      return next;
    });
  };
  const chosen = (s: Suggestion) => s.picks.length === picks.size && s.picks.every((i) => picks.has(i));
  const hear = (key: string, start: number, end: number) => {
    const v = player.current;
    if (!v) return;
    if (playing?.key === key) {
      v.pause();
      return;
    }
    v.currentTime = start;
    setPlaying({ key, end });
    v.play().catch(() => setPlaying(null));
  };
  const make = async () => {
    askToNotify();
    setBusy(true);
    setProblem(null);
    try {
      const body = { title, subtitle, picks: [...picks].sort((a, b) => a - b) };
      const s = editing ? await api.post<ShortView>(`${pathOf(editing.id)}/make`, body) : await api.post<ShortView>("/api/shorts", { videoId, ...body });
      sayQueued([`Làm Shorts: ${s.title}, bộ ${s.setTitle}`], Boolean(editing));
      location.hash = shortHash(s.id);
    } catch (e) {
      setProblem(asProblem(e));
      sayProblem(asProblem(e));
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-6">
      <div className="flex min-w-0 flex-col gap-4">
      {ideas === null || ideas?.length === 0 ? null : (
        <Section title="Gợi ý đoạn hay">
          {ideas ? (
            <>
              <p className={HINT}>Máy chấm theo nhạc và hình của video, không biết trước lượt xem. Xem thử rồi chọn đoạn bạn thích.</p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {ideas.map((s, n) => (
                  <li key={s.start} className="flex flex-wrap items-center gap-3 rounded-md border border-border px-3 py-2">
                    <div className="min-w-50 flex-1">
                      <div className="font-semibold tabular-nums">
                        Đoạn {n + 1}: {clockText(s.start)} đến {clockText(s.end)} <span className="font-normal text-muted-foreground">({Math.round(s.end - s.start)} giây)</span>
                      </div>
                      {s.why.length ? <div className={HINT}>{capital(s.why.join(", "))}</div> : null}
                    </div>
                    <Button variant="outline" size="sm" aria-label={`${playing?.key === `idea-${n}` ? "Dừng" : "Xem"}: đoạn ${n + 1}`} onClick={() => hear(`idea-${n}`, s.start, s.end)}>
                      {playing?.key === `idea-${n}` ? "Dừng" : "Xem"}
                    </Button>
                    <Button
                      variant={chosen(s) ? "default" : "outline"}
                      size="sm"
                      aria-pressed={chosen(s)}
                      onClick={() => {
                        touched.current = true;
                        setPicks(new Set(s.picks));
                      }}
                    >
                      {chosen(s) ? "Đang chọn" : "Chọn đoạn này"}
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={HINT} role="status">
              Đang tìm đoạn hay…
            </p>
          )}
        </Section>
      )}
      <Section title="Chọn các câu">
        <p className={HINT}>Các câu được chọn nối với nhau theo thứ tự trong video. Chọn các câu liền nhau thì nhạc chạy êm nhất.</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {source.parts.map((p, i) => (
            <li key={i} className="flex items-center gap-3 border-b border-border py-2 last:border-b-0">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                <Checkbox checked={picks.has(i)} onCheckedChange={(c) => toggle(i, c === true)} />
                <span className="w-12 flex-none text-sm text-muted-foreground tabular-nums">{clockText(p.start)}</span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.label}</span>
                <span className="flex-none text-sm text-muted-foreground tabular-nums">{Math.round(p.end - p.start)} giây</span>
              </label>
              <Button variant="outline" size="sm" aria-pressed={playing?.key === String(i)} aria-label={`${playing?.key === String(i) ? "Dừng" : "Xem"}: ${p.label}`} onClick={() => hear(String(i), p.start, p.end)}>
                {playing?.key === String(i) ? "Dừng" : "Xem"}
              </Button>
            </li>
          ))}
        </ul>
      </Section>
      </div>
      <aside className="sticky top-[77px] flex flex-col gap-4">
        {problem ? <Problem {...problem} /> : null}
        {source.warnings.map((w) => (
          <div key={w} className="rounded-md bg-muted px-4 py-3 text-sm">
            {w}
          </div>
        ))}
        <Stand asChild>
          {/* a plain page, not a Remotion composition: the browser's own player */}
          {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
          <video
            ref={player}
            src={mediaUrl(source.file)}
            controls
            preload="metadata"
            onPause={() => setPlaying(null)}
            onTimeUpdate={(e) => {
              if (playing && e.currentTarget.currentTime >= playing.end) e.currentTarget.pause();
            }}
          />
        </Stand>
        <Section size="sm" title="Chữ phía trên hình">
          <div className="flex flex-col gap-4">
            <Field label="Tiêu đề" hint={`${[...title].length}/${TITLE_CHARS} ký tự`} error={same}>
              <Input value={title} maxLength={TITLE_CHARS} onChange={(e) => setTyped(e.target.value)} />
            </Field>
            <Field label="Dòng phụ" hint="Để trống cũng được.">
              <Input value={subtitle} maxLength={40} onChange={(e) => setSubtitle(e.target.value)} />
            </Field>
          </div>
        </Section>
        <Section size="sm" title="Làm Shorts">
          <div className="flex flex-col gap-3">
            <div>
              Tổng độ dài: <b className="tabular-nums">{clockText(seconds)}</b> <span className="text-muted-foreground">({picks.size} câu)</span>
            </div>
            {tooLong ? (
              <p className="text-sm text-destructive">Shorts chỉ được dài tối đa 3 phút. Bỏ bớt vài câu.</p>
            ) : seconds > LONG_SEC ? (
              <p className={HINT}>Dài hơn 1 phút: vẫn làm được, nhưng ngắn hơn thì dễ được xem hết.</p>
            ) : null}
            <Button busy={busy} disabled={!picks.size || tooLong || !title.trim()} onClick={() => void make()}>
              {editing ? "Làm lại Shorts" : "Bắt đầu làm"}
            </Button>
          </div>
        </Section>
      </aside>
    </div>
  );
}

function PickerPage({ videoId, editing }: { videoId: string; editing?: ShortView }) {
  const [state, setState] = useState<{ source?: Source; error?: unknown }>({});
  useEffect(() => {
    let live = true;
    setState({});
    api.get<Source>(`${videoPath(videoId)}/short-parts`).then(
      (source) => live && setState({ source }),
      (error: unknown) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
  }, [videoId]);
  const heading = editing ? "Sửa Shorts" : "Làm Shorts";
  if (state.error) return <Page title={heading}>{<Problem {...asProblem(state.error)} />}</Page>;
  if (!state.source) return <PageLoading />;
  return (
    <Page title={heading} sub={editing ? editing.title : `Từ video ${state.source.title}`}>
      <Picker videoId={videoId} source={state.source} editing={editing} />
    </Page>
  );
}

function Missing() {
  return (
    <Page title="Shorts">
      <Problem
        what="Không tìm thấy Shorts này."
        next="Có thể nó vừa bị xoá."
        action={
          <Button asChild variant="outline">
            <a href="#/">Về bảng video</a>
          </Button>
        }
      />
    </Page>
  );
}

export const ShortNewPage = ({ videoId }: { videoId: string }) => <PickerPage key={videoId} videoId={videoId} />;

export function ShortEditPage({ id }: { id: string }) {
  const { data, error } = useShorts();
  if (error && !data) return <Page title="Sửa Shorts">{<Problem {...asProblem(error)} />}</Page>;
  if (!data) return <PageLoading />;
  const s = data.find((x) => x.id === id);
  return s ? <PickerPage key={id} videoId={s.videoId} editing={s} /> : <Missing />;
}

// --- one Short ---

export function ShortPage({ id }: { id: string }) {
  const { data, error } = useShorts();
  const { data: queue } = useQueue();
  if (error && !data) return <Page title="Shorts">{<Problem {...asProblem(error)} />}</Page>;
  if (!data) return <PageLoading />;
  const s = data.find((x) => x.id === id);
  return s ? <One key={id} s={s} queue={queue} /> : <Missing />;
}

function One({ s, queue }: { s: ShortView; queue?: Queue }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [asking, setAsking] = useState(false);
  const job = jobOf(queue, s.id);
  // the last job, when it ended badly after the file was made
  const last = (queue?.jobs ?? []).filter((j) => j.kind === "short" && j.about === s.id && j.endedAt).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0];
  const failed = !job && last && last.state !== "done" && (last.endedAt ?? 0) > (s.made?.at ?? 0) ? last : undefined;
  const act = async (name: string, call: () => Promise<unknown>) => {
    setBusy(name);
    setProblem(null);
    try {
      await call();
      return true;
    } catch (e) {
      setProblem(asProblem(e));
      sayProblem(asProblem(e));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const remake = () => {
    askToNotify();
    void act("make", async () => {
      await api.post(`${pathOf(s.id)}/make`, {});
      sayQueued([`Làm Shorts: ${s.title}, bộ ${s.setTitle}`], Boolean(s.local));
    });
  };
  const remove = async () => {
    setAsking(false);
    if (await act("delete", () => api.del(pathOf(s.id)))) {
      say(`Đã xoá Shorts: ${s.title}`);
      location.hash = s.source === "gone" ? "#/" : videoHash(s.videoId);
    }
  };
  const download = `${s.title} - bộ ${s.setTitle} - Shorts.mp4`;
  return (
    <Page
      title={`${s.title} · ${s.setTitle}`}
      sub={
        <p>
          Shorts{s.made ? ` · ${clockText(s.made.seconds)}` : ""} · từ{" "}
          {s.source === "gone" ? (
            `${s.videoTitle}, bộ ${s.setTitle}`
          ) : (
            <TextLink href={videoHash(s.videoId)}>
              {s.videoTitle}, bộ {s.setTitle}
            </TextLink>
          )}
        </p>
      }
    >
      <div className="flex flex-col gap-5">
        {problem ? <Problem {...problem} /> : null}
        <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6">
          <div className="flex min-w-0 flex-col gap-4">
            {s.local ? (
              <div className="mx-auto w-full max-w-90">
                <Stand asChild className="aspect-[9/16]">
                  {/* a plain page, not a Remotion composition: the browser's own player */}
                  {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
                  <video key={s.local.file + s.local.at} src={mediaUrl(s.local)} controls preload="metadata" />
                </Stand>
                <p className={`${HINT} mt-2 text-center`}>làm {timeText(s.local.at)}</p>
              </div>
            ) : (
              <Stand>
                <p>{job ? "Đang làm…" : "Chưa có file Shorts."}</p>
                <p className="mt-1 font-normal text-media-foreground/70">{job ? "Shorts sẽ hiện ở đây khi làm xong." : "Bấm \"Làm lại\" để làm."}</p>
              </Stand>
            )}
            {s.local && s.source === "remake" && !job ? (
              <div className="rounded-md bg-muted px-4 py-3 font-semibold">Bản đẹp của video đã được làm lại sau khi cắt Shorts này. Bấm "Làm lại" để Shorts theo bản mới.</div>
            ) : null}
            {failed ? (
              <Problem
                what={`Lần làm ${timeText(failed.endedAt ?? 0)} ${failed.state === "cancelled" ? "đã bị huỷ" : failed.state === "failed" ? "bị lỗi" : "bị ngắt vì ứng dụng tắt"}.`}
                next={failed.problems[0] ?? "Bấm \"Làm lại\" để thử lần nữa."}
              />
            ) : null}
          </div>
          <aside className="flex flex-col gap-4">
            {job ? (
              <Section size="sm" title="Đang làm">
                <JobProgress job={job} />
                <TextLink className="self-start text-sm" href="#/queue">
                  Xem trong hàng đợi
                </TextLink>
              </Section>
            ) : null}
            <Section size="sm" title="Làm tiếp">
              <div className="flex flex-col gap-2.5 [&>*]:w-full">
                {s.source === "gone" ? (
                  <p className={HINT}>Video gốc không còn bản đẹp trên máy nên không sửa hay làm lại Shorts được.</p>
                ) : (
                  <>
                    <Button asChild variant="outline">
                      <a href={editHash(s.id)}>Sửa câu và chữ</a>
                    </Button>
                    <Button variant={s.local && s.source === "ok" ? "outline" : "default"} busy={busy === "make"} disabled={Boolean(job)} onClick={remake}>
                      Làm lại
                    </Button>
                  </>
                )}
                {s.local ? (
                  <Button asChild variant="outline">
                    <a href={`${mediaUrl(s.local)}&download=${encodeURIComponent(download)}`} download={download}>
                      <Download aria-hidden />
                      Tải về
                    </a>
                  </Button>
                ) : null}
              </div>
            </Section>
            <YoutubePanel ytKey={`short/${s.id}`} whyNot={s.local && s.made ? undefined : "Làm Shorts xong rồi mới đăng được."} />
            <Section size="sm" title={`Các câu (${s.words.length})`}>
              <ol className="m-0 list-decimal pl-5 text-sm">
                {s.words.map((w, i) => (
                  <li key={i} className="[overflow-wrap:anywhere]">
                    {w}
                  </li>
                ))}
              </ol>
            </Section>
            <Button variant="destructive-outline" className="w-full" busy={busy === "delete"} disabled={Boolean(job)} onClick={() => setAsking(true)}>
              Xoá Shorts
            </Button>
          </aside>
        </div>
      </div>
      <Confirm open={asking} title="Xoá Shorts này?" yes="Xoá Shorts" onYes={() => void remove()} onNo={() => setAsking(false)}>
        <p>File Shorts sẽ bị xoá khỏi máy, không lấy lại được. Video gốc vẫn còn nguyên. Bản đã đăng trên YouTube (nếu có) không bị xoá.</p>
      </Confirm>
    </Page>
  );
}
