// The page frame: top bar, the "app has stopped" band, and routing by location.hash.
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader2Icon } from "lucide-react";
import { Toaster, TooltipProvider } from "@/ui";
import { ClaudeBubble } from "./ClaudeBubble";
import { capital, chatHash, isActive, scriptsTitle, useFormats, useQueue, videoHash, wordsOf } from "./data";
import type { ChatAbout, Job } from "./data";
import { useConnected, useRestarting, useTopic } from "./live";
import { notify } from "./notify";
import { Board } from "./pages/Board";
import { ChatPage } from "./pages/Chat";
import { compilationHash, CompilationPage, JoinPage } from "./pages/Compilations";
import { LedgerPage } from "./pages/Ledger";
import { PostedPage } from "./pages/Posted";
import { NewVideo } from "./pages/NewVideo";
import { Queue } from "./pages/Queue";
import { ReviewPage, ScriptReviewPage } from "./pages/Review";
import { Scripts } from "./pages/Scripts";
import { ShortEditPage, shortHash, ShortNewPage, ShortPage } from "./pages/Shorts";
import { loadSystem, Settings } from "./pages/Settings";
import { VideoPage } from "./pages/VideoPage";
import { PublishPage } from "./pages/Publish";
import { shownInPanel } from "./where";

// The kit's sample page (#/ui), for whoever builds a page: only under `npm run app:dev`, not in the built page.
const UiSample = import.meta.env.DEV ? lazy(() => import("./UiSample")) : null;

type Route =
  | { name: "home" }
  | { name: "video"; id: string }
  | { name: "review"; id: string }
  // the review of a script that has no video yet (from the page of scripts)
  | { name: "review-script"; format: string; script: string }
  | { name: "scripts" }
  | { name: "new"; format?: string; script?: string }
  // "Ghép video dài": a new one, or (id) a new list for one; a joined video's page
  | { name: "join"; id?: string }
  | { name: "compilation"; id: string }
  // Shorts: a new one from a video (its id), other parts for one, one's page
  | { name: "short-new" | "short-edit" | "short"; id: string }
  // publishing a video to YouTube: its key (a video's id, ghep/<…> or short/<…>)
  | { name: "publish"; key: string }
  | { name: "queue" }
  // "Sổ video": the book every machine shares
  | { name: "ledger" }
  // "Đã đăng": what is on YouTube, by letter set and by day
  | { name: "posted" }
  // about: a new chat about a video, a script or a job (#/claude?about=video:<id>)
  | { name: "claude"; id?: string; about?: ChatAbout }
  | { name: "settings" }
  | { name: "ui" };

// "video:<id>" -> { kind: "video", id }
function aboutOf(query: string): ChatAbout | undefined {
  const v = new URLSearchParams(query).get("about");
  const at = v?.indexOf(":") ?? -1;
  if (!v || at < 1) return undefined;
  const kind = v.slice(0, at);
  return kind === "video" || kind === "script" || kind === "job" ? { kind, id: v.slice(at + 1) } : undefined;
}

// Each part of the hash is encoded on its own: a video id has slashes in it. A query (?…) only after the path.
function parse(hash: string): Route {
  const [path, query = ""] = hash.split("?", 2);
  const parts = path
    .replace(/^#\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
  if ((parts[0] === "video" || parts[0] === "review") && parts[1]) return { name: parts[0], id: parts[1] };
  if (parts[0] === "review-script" && parts[1] && parts[2]) return { name: "review-script", format: parts[1], script: parts[2] };
  if (parts[0] === "join") return { name: "join", id: parts[1] };
  if (parts[0] === "compilation" && parts[1]) return { name: "compilation", id: parts[1] };
  if ((parts[0] === "short-new" || parts[0] === "short-edit" || parts[0] === "short") && parts[1]) return { name: parts[0], id: parts[1] };
  if (parts[0] === "publish" && parts[1]) return { name: "publish", key: parts.slice(1).join("/") };
  if (parts[0] === "new") return { name: "new", format: parts[1], script: parts[2] };
  if (parts[0] === "queue" || parts[0] === "ledger" || parts[0] === "posted" || parts[0] === "settings" || parts[0] === "scripts") return { name: parts[0] };
  if (parts[0] === "claude") return { name: "claude", id: parts[1], about: parts[1] ? undefined : aboutOf(query) };
  if (UiSample && parts[0] === "ui") return { name: "ui" };
  return { name: "home" };
}

// The page with unsaved changes, if one is open: any change of the hash (a link, Back, a typed address) asks it first.
type Guard = { hash: string; ask: (to: string) => void };
let guard: Guard | null = null;

function useHash(): string {
  return useSyncExternalStore(
    (cb) => {
      const changed = () => {
        if (guard && location.hash !== guard.hash) {
          const to = location.hash;
          // back on the guarded page without a hashchange; the page asks, and goes on to `to` if told to
          history.pushState(null, "", guard.hash);
          guard.ask(to);
          return;
        }
        cb();
      };
      window.addEventListener("hashchange", changed);
      return () => window.removeEventListener("hashchange", changed);
    },
    () => location.hash,
  );
}

// While `dirty`, leaving the page waits for an answer: `leaving` = where to, then leave() or stay().
// Closing the tab or reloading gets the browser's own question.
export function useLeaveGuard(dirty: boolean): { leaving: string | null; leave: () => void; stay: () => void } {
  const [leaving, setLeaving] = useState<string | null>(null);
  useEffect(() => {
    if (!dirty) return;
    const g: Guard = { hash: location.hash, ask: setLeaving };
    guard = g;
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", unload);
    return () => {
      if (guard === g) guard = null;
      window.removeEventListener("beforeunload", unload);
    };
  }, [dirty]);
  return {
    leaving,
    leave: () => {
      guard = null;
      setLeaving(null);
      if (leaving !== null) location.hash = leaving;
    },
    stay: () => setLeaving(null),
  };
}

// The nav's links: the one for the page that is open is marked.
const NAV_LINK =
  "inline-flex min-h-11 items-center gap-2 rounded-md px-4 font-medium text-muted-foreground no-underline hover:bg-muted hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground";

function TopBar({ route }: { route: Route }) {
  const connected = useConnected();
  const restarting = useRestarting();
  const { data: queue } = useQueue();
  const { data: formats } = useFormats();
  const scriptsLabel = formats ? scriptsTitle(formats) : null;
  const active = queue?.jobs.filter(isActive).length ?? 0;
  const videos = ["home", "video", "review", "new", "join", "compilation", "short-new", "short-edit", "short", "publish"].includes(route.name);
  const current = (on: boolean) => (on ? ("page" as const) : undefined);
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-card">
      <div className="mx-auto flex max-w-[1160px] items-center gap-7 px-8 py-2">
        <a className="flex items-center gap-3 text-lg font-semibold whitespace-nowrap text-foreground no-underline" href="#/">
          <span className="inline-grid size-9 place-items-center rounded-md bg-primary text-xs font-semibold text-primary-foreground" aria-hidden>
            ABC
          </span>
          Xưởng video ABC
        </a>
        <nav className="ml-auto flex gap-1.5">
          <a className={NAV_LINK} href="#/" aria-current={current(videos)}>
            Video
          </a>
          {scriptsLabel ? (
            <a className={NAV_LINK} href="#/scripts" aria-current={current(route.name === "scripts" || route.name === "review-script")}>
              {scriptsLabel}
            </a>
          ) : null}
          <a className={NAV_LINK} href="#/queue" aria-current={current(route.name === "queue")}>
            Hàng đợi
            {active > 0 ? (
              <span
                className="h-6 min-w-6 rounded-md bg-primary px-1.5 text-center text-sm leading-6 text-primary-foreground"
                aria-label={`${active} việc đang chạy hoặc chờ`}
              >
                {active}
              </span>
            ) : null}
          </a>
          <a className={NAV_LINK} href="#/posted" aria-current={current(route.name === "posted")}>
            Đã đăng
          </a>
          <a className={NAV_LINK} href="#/ledger" aria-current={current(route.name === "ledger")}>
            Sổ video
          </a>
          <a className={NAV_LINK} href="#/settings" aria-current={current(route.name === "settings")}>
            Cài đặt
          </a>
        </nav>
      </div>
      {connected || restarting ? null : (
        <div className="bg-destructive px-6 py-3 text-center font-semibold text-white" role="alert">
          Ứng dụng đã tắt. Bấm đúp lại file mở ứng dụng.
        </div>
      )}
    </header>
  );
}

// What a Claude job that ended says: it made no video. A chat's answer opens its chat, and is said only when that chat
// is not in front of the person; the other kinds' answers show on the page that asked for them.
function claudeNotice(j: Job): { title: string; body: string; hash?: string; quiet?: boolean } | null {
  if (j.kind === "chat" && j.about) {
    const hash = chatHash(j.about);
    const inFront = location.hash === hash || shownInPanel() === j.about;
    if (inFront && document.visibilityState === "visible" && document.hasFocus()) return null;
    return j.state === "done"
      ? { title: "Claude đã trả lời", body: j.title, hash, quiet: true }
      : { title: "Claude không trả lời được", body: `${j.title}. Mở cuộc trò chuyện để hỏi lại.`, hash };
  }
  if (j.state === "failed") return { title: `Lỗi: ${j.title}`, body: j.problems[0] ?? "Mở hàng đợi để xem chuyện gì xảy ra.", hash: "#/queue" };
  if (j.kind === "explain") return { title: `Xong: ${j.title}`, body: "Lời giải thích nằm dưới việc bị lỗi, trong Hàng đợi.", hash: "#/queue" };
  if (j.kind === "words") return { title: `Xong: ${j.title}`, body: "Xem hình mới ở trang đã nhờ Claude vẽ." };
  return { title: `Xong: ${j.title}`, body: "Claude đã làm xong. Kết quả hiện ở trang đã nhờ Claude." };
}

// A job that ends tells the person, whichever page is open. Each job once.
function useJobNotices() {
  const formats = useFormats().data;
  const told = useRef(new Set<string>());
  useTopic("job", (data) => {
    const j = data as Job | null;
    if (!j || told.current.has(j.id) || (j.state !== "done" && j.state !== "failed")) return;
    told.current.add(j.id);
    if (j.lane === "claude") {
      const n = claudeNotice(j);
      if (n) notify(n.title, n.body, n.hash, { quiet: n.quiet, failed: j.state === "failed" });
    } else if (j.kind === "join" && j.about) {
      // "Ghép video dài": its own page, not a video's
      if (j.state === "done") notify(`Xong: ${j.title}`, "Video ghép đã sẵn sàng để xem.", compilationHash(j.about));
      else notify(`Lỗi: ${j.title}`, j.problems[0] ?? "Mở hàng đợi để xem chuyện gì xảy ra.", "#/queue", { failed: true });
    } else if (j.kind === "short" && j.about) {
      if (j.state === "done") notify(`Xong: ${j.title}`, "Shorts đã sẵn sàng để xem.", shortHash(j.about));
      else notify(`Lỗi: ${j.title}`, j.problems[0] ?? "Mở hàng đợi để xem chuyện gì xảy ra.", "#/queue", { failed: true });
    } else if (j.kind === "thumbnail" && j.about) {
      if (j.state === "done") notify(`Xong: ${j.title}`, "Ảnh bìa đã sẵn sàng.", videoHash(j.about));
      else notify(`Lỗi: ${j.title}`, j.problems[0] ?? "Mở hàng đợi để xem chuyện gì xảy ra.", "#/queue", { failed: true });
    } else if (j.kind === "upload") {
      // published to YouTube: the video's page (a compilation's or a Short's job names no video)
      const where = j.about?.startsWith("short/") ? shortHash(j.about.slice(6)) : j.videoIds.length === 1 ? videoHash(j.videoIds[0]) : "#/";
      if (j.state === "done") notify(`Xong: ${j.title}`, j.problems[0] ? `Video đã lên kênh, nhưng: ${j.problems[0]}` : "Video đã lên kênh YouTube.", where, { failed: Boolean(j.problems[0]) });
      else notify(`Lỗi: ${j.title}`, j.problems[0] ?? "Mở hàng đợi để xem chuyện gì xảy ra.", "#/queue", { failed: true });
    } else if (j.kind === "prepare") {
      // a script was made, no video: the page of scripts says what to do with it
      const w = wordsOf(formats, (j.about ?? "").split("/")[0]);
      if (j.state === "done") notify(`Xong: ${j.title}`, `${capital(w.short)} đã sẵn sàng để làm video.`, "#/scripts");
      else notify(`Lỗi: ${j.title}`, j.problems[0] ?? "Mở để xem chuyện gì xảy ra.", "#/scripts", { failed: true });
    } else if (j.state === "done") {
      const one = j.videoIds.length === 1 ? videoHash(j.videoIds[0]) : "#/";
      notify(`Xong: ${j.title}`, "Video đã sẵn sàng để xem.", one);
    } else {
      notify(`Lỗi: ${j.title}`, j.problems[0] ?? "Mở hàng đợi để xem chuyện gì xảy ra.", "#/queue", { failed: true });
    }
  });
}

// While the server restarts itself after Claude changed its code: the page waits, then reads everything again (live.ts).
// Past a minute and a half it says what to do, as the band of a stopped app does.
function Restarting() {
  const restarting = useRestarting();
  const [long, setLong] = useState(false);
  useEffect(() => {
    setLong(false);
    if (!restarting) return;
    const t = setTimeout(() => setLong(true), 90_000);
    return () => clearTimeout(t);
  }, [restarting]);
  if (!restarting) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-background/85" role="status" aria-live="polite">
      <div className="flex max-w-110 items-center gap-3 rounded-lg border border-border bg-card px-6 py-5 shadow-dialog">
        <Loader2Icon className="size-6 flex-none text-primary motion-safe:animate-spin" aria-hidden />
        <div>
          <div className="font-semibold">Đang khởi động lại ứng dụng…</div>
          <div className="text-sm text-muted-foreground">
            {long ? "Lâu hơn thường lệ. Nếu cửa sổ đen đã đóng, bấm đúp lại file mở ứng dụng." : "Claude vừa sửa ứng dụng. Trang sẽ tự nối lại sau vài giây."}
          </div>
        </div>
      </div>
    </div>
  );
}

function Body({ route }: { route: Route }) {
  switch (route.name) {
    case "home":
      return <Board />;
    case "video":
      return <VideoPage id={route.id} />;
    case "review":
      return <ReviewPage id={route.id} />;
    case "review-script":
      return <ScriptReviewPage format={route.format} script={route.script} />;
    case "scripts":
      return <Scripts />;
    case "new":
      return <NewVideo format={route.format} script={route.script} />;
    case "join":
      return <JoinPage id={route.id} />;
    case "compilation":
      return <CompilationPage id={route.id} />;
    case "short-new":
      return <ShortNewPage videoId={route.id} />;
    case "short-edit":
      return <ShortEditPage id={route.id} />;
    case "short":
      return <ShortPage id={route.id} />;
    case "publish":
      return <PublishPage ytKey={route.key} />;
    case "queue":
      return <Queue />;
    case "ledger":
      return <LedgerPage />;
    case "posted":
      return <PostedPage />;
    case "claude":
      return <ChatPage id={route.id} about={route.about} />;
    case "settings":
      return <Settings />;
    case "ui":
      return UiSample ? (
        <Suspense fallback={null}>
          <UiSample />
        </Suspense>
      ) : null;
  }
}

export function App() {
  const hash = useHash();
  const route = parse(hash);
  useJobNotices();

  // Without Node or ffmpeg nothing else works: open on Settings, which says how to fix it.
  useEffect(() => {
    loadSystem().then(
      (s) => {
        const missing = s.checks.some((c) => (c.id === "node" || c.id === "ffmpeg") && !c.ok);
        if (missing) location.hash = "#/settings";
      },
      () => {},
    );
  }, []);

  return (
    <TooltipProvider>
      <TopBar route={route} />
      {/* the chat page stays when another chat is opened: its list does not load again */}
      <Body key={route.name === "claude" ? "claude" : hash} route={route} />
      {route.name === "claude" ? null : <ClaudeBubble />}
      <Restarting />
      {/* under the top bar, in the middle: clear of the page's own buttons (right) and the Claude bubble */}
      <Toaster position="top-center" offset={{ top: 73 }} closeButton />
    </TooltipProvider>
  );
}
