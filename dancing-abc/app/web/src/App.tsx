// The page frame: top bar, the "app has stopped" band, and routing by location.hash.
import { useEffect, useRef, useSyncExternalStore } from "react";
import { isActive, useQueue, videoHash } from "./data";
import type { Job } from "./data";
import { useConnected, useTopic } from "./live";
import { notify } from "./notify";
import { Board } from "./pages/Board";
import { NewVideo } from "./pages/NewVideo";
import { Queue } from "./pages/Queue";
import { loadSystem, Settings } from "./pages/Settings";
import { VideoPage } from "./pages/VideoPage";

type Route =
  | { name: "home" }
  | { name: "video"; id: string }
  | { name: "new"; format?: string; script?: string }
  | { name: "queue" }
  | { name: "settings" };

// Each part of the hash is encoded on its own: a video id has slashes in it.
function parse(hash: string): Route {
  const parts = hash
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
  if (parts[0] === "video" && parts[1]) return { name: "video", id: parts[1] };
  if (parts[0] === "new") return { name: "new", format: parts[1], script: parts[2] };
  if (parts[0] === "queue" || parts[0] === "settings") return { name: parts[0] };
  return { name: "home" };
}

function useHash(): string {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    () => location.hash,
  );
}

function TopBar({ route }: { route: Route }) {
  const connected = useConnected();
  const { data: queue } = useQueue();
  const active = queue?.jobs.filter(isActive).length ?? 0;
  const videos = route.name === "home" || route.name === "video" || route.name === "new";
  const current = (on: boolean) => (on ? ("page" as const) : undefined);
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="#/">
          <span className="brand-mark" aria-hidden>
            ABC
          </span>
          Xưởng video ABC
        </a>
        <nav className="nav">
          <a href="#/" aria-current={current(videos)}>
            Video
          </a>
          <a href="#/queue" aria-current={current(route.name === "queue")}>
            Hàng đợi
            {active > 0 ? (
              <span className="count" aria-label={`${active} việc đang chạy hoặc chờ`}>
                {active}
              </span>
            ) : null}
          </a>
          <a href="#/settings" aria-current={current(route.name === "settings")}>
            Cài đặt
          </a>
        </nav>
      </div>
      {connected ? null : (
        <div className="offline" role="alert">
          Ứng dụng đã tắt. Bấm đúp lại file mở ứng dụng.
        </div>
      )}
    </header>
  );
}

// A job that ends tells the person, whichever page is open. Each job once.
function useJobNotices() {
  const told = useRef(new Set<string>());
  useTopic("job", (data) => {
    const j = data as Job | null;
    if (!j || told.current.has(j.id) || (j.state !== "done" && j.state !== "failed")) return;
    told.current.add(j.id);
    if (j.state === "done") {
      const one = j.videoIds.length === 1 ? videoHash(j.videoIds[0]) : "#/";
      notify(`Xong: ${j.title}`, "Video đã sẵn sàng để xem.", one);
    } else {
      notify(`Lỗi: ${j.title}`, j.problems[0] ?? "Mở hàng đợi để xem chuyện gì xảy ra.", "#/queue");
    }
  });
}

function Body({ route }: { route: Route }) {
  switch (route.name) {
    case "home":
      return <Board />;
    case "video":
      return <VideoPage id={route.id} />;
    case "new":
      return <NewVideo format={route.format} script={route.script} />;
    case "queue":
      return <Queue />;
    case "settings":
      return <Settings />;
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
    <>
      <TopBar route={route} />
      <Body key={hash} route={route} />
    </>
  );
}
