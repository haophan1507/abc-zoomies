// The YouTube thumbnail the app draws for a video: the picture, "Làm ảnh bìa" (or again) and "Tải về". A 1080p render
// makes it by itself; the button is for a video without one, or after its song, its set or its name changed.
import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/ui";
import { api, asProblem } from "./api";
import { isActive, mediaUrl, useQueue, videoPath, type Job, type VideoFile } from "./data";
import { sayQueued } from "./notify";
import { Problem } from "./ui";
import { JobProgress } from "./pages/Queue";

export function ThumbnailBox({ videoId, name, thumbnail }: { videoId: string; name: string; thumbnail: VideoFile | null }) {
  const { data: queue } = useQueue();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ what: string; next: string; detail?: string } | null>(null);
  const jobs = queue?.jobs.filter((j) => j.kind === "thumbnail" && j.about === videoId) ?? [];
  const job = jobs.find(isActive);
  const last = jobs.reduce<Job | undefined>((a, j) => (!a || j.createdAt > a.createdAt ? j : a), undefined);
  const failed = last?.state === "failed" ? last : undefined;
  const make = async () => {
    setBusy(true);
    setProblem(null);
    try {
      sayQueued([(await api.post<Job>(`${videoPath(videoId)}/thumbnail`)).title], Boolean(thumbnail));
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  const file = `${name} - ảnh bìa.jpg`;
  return (
    <div className="flex flex-col gap-3">
      {/* a page, not a video: the browser's own image */}
      {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
      {thumbnail ? <img src={mediaUrl(thumbnail)} alt="Ảnh bìa của video" className="aspect-video w-full max-w-[480px] rounded-md object-cover" /> : null}
      {job ? <JobProgress job={job} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" busy={busy} disabled={Boolean(job)} onClick={() => void make()}>
          {job ? (job.state === "waiting" ? "Ảnh bìa đang chờ tới lượt…" : "Đang làm ảnh bìa…") : thumbnail ? "Làm lại ảnh bìa" : "Làm ảnh bìa"}
        </Button>
        {thumbnail ? (
          <Button asChild variant="outline">
            <a href={`${mediaUrl(thumbnail)}&download=${encodeURIComponent(file)}`} download={file}>
              <Download aria-hidden />
              Tải về
            </a>
          </Button>
        ) : null}
      </div>
      {failed && !job ? <Problem what="Chưa làm được ảnh bìa." next={failed.problems[0] ?? "Bấm lại để thử lần nữa."} /> : null}
      {problem ? <Problem {...problem} /> : null}
    </div>
  );
}
