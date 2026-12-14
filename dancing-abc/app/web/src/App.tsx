// The page frame: top bar, the "app has stopped" band, and routing by location.hash.
import { useEffect, useSyncExternalStore } from "react";
import { api, ApiError } from "./api";
import { useConnected, useLive } from "./live";
import { loadSystem, Settings } from "./pages/Settings";
import { Page } from "./ui";

type Route = { name: "home" } | { name: "video"; id: string } | { name: "new" } | { name: "queue" } | { name: "settings" };

function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "video" && parts[1]) return { name: "video", id: decodeURIComponent(parts[1]) };
  if (parts[0] === "new" || parts[0] === "queue" || parts[0] === "settings") return { name: parts[0] };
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

// The minimal shape of a job the top bar needs.
type Job = { id: string; state: string };

async function loadJobs(): Promise<Job[]> {
  try {
    const r = await api.get<Job[] | { jobs: Job[] }>("/api/jobs");
    return Array.isArray(r) ? r : r.jobs;
  } catch (e) {
    // No queue on the server yet: nothing to count.
    if (e instanceof ApiError && e.status === 404) return [];
    throw e;
  }
}

function mergeJob(jobs: Job[], data: unknown): Job[] {
  const j = data as Job | null;
  if (!j || typeof j.id !== "string") return jobs;
  const i = jobs.findIndex((x) => x.id === j.id);
  return i === -1 ? [...jobs, j] : jobs.map((x, k) => (k === i ? j : x));
}

function TopBar({ route }: { route: Route }) {
  const connected = useConnected();
  const jobs = useLive("job", loadJobs, mergeJob);
  const active = jobs?.filter((j) => j.state === "running" || j.state === "waiting").length ?? 0;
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

// Pages that come in a later step.
function Later({ title }: { title: string }) {
  return (
    <Page title={title}>
      <div className="card placeholder">Sẽ có ở bước sau</div>
    </Page>
  );
}

function Body({ route }: { route: Route }) {
  switch (route.name) {
    case "home":
      return <Later title="Video" />;
    case "video":
      return <Later title="Video" />;
    case "new":
      return <Later title="Thêm bài hát" />;
    case "queue":
      return <Later title="Hàng đợi" />;
    case "settings":
      return <Settings />;
  }
}

export function App() {
  const hash = useHash();
  const route = parse(hash);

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
