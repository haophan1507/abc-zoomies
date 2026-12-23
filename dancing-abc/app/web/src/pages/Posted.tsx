// "Đã đăng" (#/posted): which song went to YouTube with which letter set, and when, to choose what to publish next. A
// table of the letter sets by the songs, the sets used near the chosen day last and in red; every video by its day; and
// the videos uploaded by hand, which the person names once.
import { useMemo, useState } from "react";
import { Badge, cn, EmptyState, Input, NativeSelect, Note, Section, Skeleton, TextLink } from "@/ui";
import { api, asProblem } from "../api";
import { videoHash } from "../data";
import { say, sayProblem } from "../notify";
import { counts, dateText, dayOf, gapOf, gapText, NEAR_DAYS, usePosted, type Post, type Posted } from "../posted";
import { Button, Page, Problem } from "../ui";
import { publishHash, studioUrl, watchUrl, type ChannelVideo } from "../youtube";
import { fromBoxes, toBoxes } from "../YoutubePanel";

const HINT = "text-sm text-muted-foreground";
const TH = "py-2 pr-3 font-semibold whitespace-nowrap";
const TD = "py-2 pr-3";
const PAGE = 50;

const STATE: Record<Post["state"], { text: string; short: string; badge: "success" | "accent" | "muted" }> = {
  public: { text: "Đã công khai", short: "", badge: "success" },
  scheduled: { text: "Đã hẹn giờ", short: "hẹn", badge: "accent" },
  queued: { text: "Đang chờ đăng", short: "chờ đăng", badge: "accent" },
  private: { text: "Riêng tư, chưa hẹn giờ", short: "riêng tư", badge: "muted" },
  unlisted: { text: "Không công khai", short: "không công khai", badge: "muted" },
  processing: { text: "YouTube đang xử lý", short: "đang xử lý", badge: "muted" },
  failed: { text: "YouTube không nhận", short: "", badge: "muted" },
  gone: { text: "Đã gỡ khỏi kênh", short: "", badge: "muted" },
};

// where a post opens: for everyone once public, in YouTube Studio before
const hrefOf = (p: Post) => (p.videoId ? (p.state === "public" || p.state === "unlisted" ? watchUrl(p.videoId) : studioUrl(p.videoId)) : p.link);

function PostLine({ p, near }: { p: Post; near: boolean }) {
  const s = STATE[p.state];
  const text = p.at ? `${dateText(p.at)}${s.short ? ` (${s.short})` : ""}` : s.short || "đã đăng";
  const href = hrefOf(p);
  const look = cn("block whitespace-nowrap", near && "font-semibold text-destructive");
  return href ? (
    <TextLink className={look} href={href} target="_blank" rel="noreferrer">
      {text}
    </TextLink>
  ) : (
    <span className={look}>{text}</span>
  );
}

type Row = { id: string; title: string; image?: string; posts: Post[]; nearest?: Post; gap: number; ready: number };

// The sets never published first (those with a finished video before the others), then the one used the longest from the
// day; those used near it last.
function rowsOf(data: Posted, day: number): Row[] {
  const bySet = new Map<string, Post[]>();
  for (const p of data.posts) if (p.kind === "video" && p.set) bySet.set(p.set, [...(bySet.get(p.set) ?? []), p]);
  // 2 = a finished video of this machine waits to be published, 1 = one of another machine
  const ready = (set: string) => {
    const waiting = Object.entries(data.made).filter(([key]) => key.endsWith(`/${set}`) && !data.posts.some((p) => p.key === key));
    return waiting.some(([, m]) => m.here) ? 2 : waiting.length ? 1 : 0;
  };
  const rows = data.sets.map((s): Row => {
    const posts = bySet.get(s.id) ?? [];
    const nearest = posts.filter(counts).sort((a, b) => Math.abs(gapOf(a, day)) - Math.abs(gapOf(b, day)))[0];
    // on the channel without a day to count from: after the sets never used
    return { ...s, posts, nearest, ready: ready(s.id), gap: nearest ? Math.abs(gapOf(nearest, day)) : posts.length ? 1e6 : Infinity };
  });
  return rows.sort((a, b) => (a.gap === b.gap ? b.ready - a.ready || a.title.localeCompare(b.title, "vi") : b.gap - a.gap));
}

function SetTable({ data }: { data: Posted }) {
  const today = toBoxes(Date.now()).date;
  const [date, setDate] = useState(today);
  const day = dayOf(date ? fromBoxes(date, "12:00") : Date.now());
  const isToday = !date || date === today;
  const rows = useMemo(() => rowsOf(data, day), [data, day]);
  // a song with nothing published and nothing finished says nothing here
  const told = data.scripts.filter((s) => data.posts.some((p) => p.script === s.id) || Object.keys(data.made).some((k) => k.startsWith(`${s.id}/`)));
  const columns = told.length ? told : data.scripts;
  const avoid = rows.filter((r) => r.gap <= NEAR_DAYS).reverse();
  const near = (p: Post) => counts(p) && Math.abs(gapOf(p, day)) <= NEAR_DAYS;
  return (
    <Section title="Chọn bộ chữ">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label htmlFor="posted-day">Định đăng ngày</label>
          <Input id="posted-day" type="date" className="w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
          <span className={HINT}>Bộ chữ chưa đăng nằm trên cùng. Bộ đỏ, nằm dưới, là bộ có video đăng trong vòng {NEAR_DAYS} ngày trước hoặc sau ngày này.</span>
        </div>
        {avoid.length ? (
          <div data-avoid className="rounded-md border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm">
            <div className="font-semibold text-destructive">Nên né, vì đã có video gần ngày này:</div>
            <ul className="m-0 list-disc pl-5">
              {avoid.map((r) => (
                <li key={r.id}>
                  <b>{r.title}</b>:{" "}
                  {r.posts
                    .filter(near)
                    .map((p) => `${p.title}, ${gapText(gapOf(p, day), isToday)}`)
                    .join("; ")}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b align-bottom">
                <th className={cn(TH, "sticky left-0 bg-card")}>Bộ chữ</th>
                <th className={TH}>Gần ngày này nhất</th>
                {columns.map((s) => (
                  <th key={s.id} className="min-w-32 py-2 pr-3 font-semibold" title={s.format}>
                    {s.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const red = r.gap <= NEAR_DAYS;
                return (
                  <tr key={r.id} data-set={r.id} data-near={red || undefined} className={cn("border-b last:border-b-0", red && "bg-destructive-soft")}>
                    <th scope="row" className={cn(TD, "sticky left-0 font-semibold", red ? "bg-destructive-soft" : "bg-card")}>
                      <span className="flex items-center gap-2.5 pl-1 whitespace-nowrap">
                        {/* a page, not a video: the browser's own image */}
                        {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
                        {r.image ? <img src={`/${r.image}`} alt="" width={64} height={36} loading="lazy" className="h-9 w-16 flex-none rounded-sm bg-muted object-cover" /> : null}
                        {r.title}
                      </span>
                    </th>
                    <td className={cn(TD, "whitespace-nowrap", red && "font-semibold text-destructive")}>
                      {r.nearest ? gapText(gapOf(r.nearest, day), isToday) : r.posts.length ? <span className="text-muted-foreground">không có ngày</span> : <Badge variant="success">chưa đăng</Badge>}
                    </td>
                    {columns.map((s) => (
                      <td key={s.id} className={TD}>
                        <Cell posts={r.posts.filter((p) => p.script === s.id)} videoKey={`${s.id}/${r.id}`} data={data} near={near} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Section>
  );
}

function Cell({ posts, videoKey, data, near }: { posts: Post[]; videoKey: string; data: Posted; near: (p: Post) => boolean }) {
  if (posts.length) return posts.map((p) => <PostLine key={p.id} p={p} near={near(p)} />);
  const made = data.made[videoKey];
  if (made?.here) return <TextLink href={data.connected ? publishHash(videoKey) : videoHash(videoKey)}>có bản đẹp</TextLink>;
  if (made) return <span className="text-muted-foreground">ở {made.machines}</span>;
  return <span className="text-muted-foreground">–</span>;
}

const KIND: Record<Post["kind"], string> = { video: "", short: "Shorts", compilation: "Video ghép", other: "" };

function ByDay({ posts }: { posts: Post[] }) {
  const [shown, setShown] = useState(PAGE);
  const today = dayOf(Date.now());
  // what has no time yet still waits for one: on top; public, but nobody wrote when: at the end, where the server puts it
  const waits = (p: Post) => !p.at && p.state !== "public";
  const list = useMemo(() => [...posts.filter(waits), ...posts.filter((p) => !waits(p))], [posts]);
  return (
    <Section title="Theo ngày">
      {list.length ? (
        <div className="flex flex-col gap-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="text-muted-foreground">
                <tr className="border-b">
                  {["Ngày", "Video", "Bộ chữ", "Trên YouTube"].map((h) => (
                    <th key={h} className={TH}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.slice(0, shown).map((p) => {
                  const href = hrefOf(p);
                  const s = STATE[p.state];
                  return (
                    <tr key={p.id} className="border-b align-top last:border-b-0">
                      <td className={cn(TD, "whitespace-nowrap")}>
                        {p.at ? (
                          <>
                            {dateText(p.at)}, {toBoxes(p.at).time}
                            <div className="text-xs text-muted-foreground">{gapText(gapOf(p, today), true)}</div>
                          </>
                        ) : (
                          <span className="text-muted-foreground">{waits(p) ? "chưa có ngày" : "không rõ ngày"}</span>
                        )}
                      </td>
                      <td className={TD}>
                        {href ? (
                          <TextLink href={href} target="_blank" rel="noreferrer">
                            {p.title || "Video không rõ tên"}
                          </TextLink>
                        ) : (
                          <span className="font-medium">{p.title || "Video không rõ tên"}</span>
                        )}
                        {KIND[p.kind] ? <div className="text-xs text-muted-foreground">{KIND[p.kind]}</div> : null}
                      </td>
                      <td className={TD}>{p.setTitle || "—"}</td>
                      <td className={TD}>
                        <Badge variant={s.badge}>{s.text}</Badge>
                        {p.views !== undefined ? <div className="text-xs text-muted-foreground">{p.views.toLocaleString("vi-VN")} lượt xem</div> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {list.length > shown ? (
            <div>
              <Button onClick={() => setShown((n) => n + PAGE)}>Xem thêm {Math.min(PAGE, list.length - shown)} video</Button>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState title="Chưa có video nào được đăng">Video đăng hay hẹn giờ từ ứng dụng sẽ hiện ở đây.</EmptyState>
      )}
    </Section>
  );
}

// One video uploaded by hand: its song and its set, once.
function UnknownRow({ v, data }: { v: ChannelVideo; data: Posted }) {
  const [script, setScript] = useState("");
  const [set, setSet] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api.post(`/api/youtube/videos/${encodeURIComponent(v.id)}/adopt`, { key: `${script}/${set}` });
      say("Đã ghi bài và bộ chữ cho video");
    } catch (e) {
      sayProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-b-0">
      <div className="min-w-60 flex-1">
        <TextLink className="[overflow-wrap:anywhere]" href={studioUrl(v.id)} target="_blank" rel="noreferrer">
          {v.title || v.id}
        </TextLink>
        <div className={HINT}>
          {STATE[v.state].text} · {dateText(v.publishAt ?? v.uploadedAt)}
        </div>
      </div>
      <NativeSelect aria-label={`Bài của video ${v.title}`} value={script} onChange={(e) => setScript(e.target.value)}>
        <option value="">Chọn bài…</option>
        {data.scripts.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect aria-label={`Bộ chữ của video ${v.title}`} value={set} onChange={(e) => setSet(e.target.value)}>
        <option value="">Chọn bộ chữ…</option>
        {data.sets.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
      </NativeSelect>
      <Button busy={busy} disabled={!script || !set} onClick={() => void save()}>
        Lưu
      </Button>
    </li>
  );
}

function Unknown({ data }: { data: Posted }) {
  const [shown, setShown] = useState(10);
  if (!data.unknown.length) return null;
  return (
    <Section title={`Chưa rõ bài nào (${data.unknown.length})`}>
      <p className={HINT}>
        Các video này được đăng tay trong YouTube Studio nên chưa có trong bảng trên. Chọn bài và bộ chữ rồi bấm Lưu: ứng dụng gắn một thẻ vào video trên YouTube để máy nào cũng nhận ra. Chọn cho đúng, vì muốn đổi lại phải xoá thẻ đó
        trong YouTube Studio. Không phải video của ứng dụng, là Shorts hay video ghép thì để nguyên.
      </p>
      <ul className="m-0 flex list-none flex-col p-0">
        {data.unknown.slice(0, shown).map((v) => (
          <UnknownRow key={v.id} v={v} data={data} />
        ))}
      </ul>
      {data.unknown.length > shown ? (
        <div>
          <Button onClick={() => setShown((n) => n + 20)}>Xem thêm</Button>
        </div>
      ) : null}
    </Section>
  );
}

export function PostedPage() {
  const { data, error } = usePosted();
  const [busy, setBusy] = useState(false);
  const refresh = async () => {
    setBusy(true);
    try {
      await api.post("/api/youtube/refresh");
    } catch (e) {
      sayProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page
      title="Đã đăng"
      actions={
        data?.connected ? (
          <Button busy={busy || data.refreshing} onClick={() => void refresh()}>
            Làm mới
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-5">
        {error && !data ? <Problem {...asProblem(error)} /> : null}
        {data?.error ? <Problem {...data.error} /> : null}
        {data && !data.connected ? (
          <Note>
            Máy này chưa nối với kênh YouTube nên trang này lấy từ Sổ video, có thể trễ khoảng 10 phút. <TextLink href="#/settings">Nối ở Cài đặt</TextLink>.
          </Note>
        ) : data && !data.fromChannel ? (
          <Note>Đang đọc kênh YouTube…</Note>
        ) : null}
        {data ? (
          <>
            <SetTable data={data} />
            <Unknown data={data} />
            <ByDay posts={data.posts} />
          </>
        ) : error ? null : (
          <Skeleton className="h-96 rounded-lg" />
        )}
      </div>
    </Page>
  );
}

/** on the publish page: the videos with the same letter set near the day this one is to go public. Told, never in the way */
export function NearSetHint({ ytKey, at }: { ytKey: string; at: number }) {
  const { data } = usePosted();
  const day = dayOf(at);
  const set = ytKey.split("/")[2];
  const near = (data?.posts ?? []).filter((p) => counts(p) && p.set === set && p.key !== ytKey && Math.abs(gapOf(p, day)) <= NEAR_DAYS);
  if (!near.length) return null;
  const setTitle = data?.sets.find((s) => s.id === set)?.title ?? set;
  return (
    <div className="mt-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm">
      Bộ chữ {setTitle} cũng dùng gần ngày này:
      <ul className="m-0 list-disc pl-5">
        {near.map((p) => (
          <li key={p.id}>
            {p.title}, {dateText(p.at)} ({gapText(gapOf(p, day), false)})
          </li>
        ))}
      </ul>
      <TextLink href="#/posted">Xem bộ chữ nào còn trống</TextLink>
    </div>
  );
}
