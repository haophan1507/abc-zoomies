// The channel's playlists, to tick the ones a video goes into once it is uploaded. Read from YouTube when the publish
// page opens and by "Làm mới" (a playlist just made in YouTube Studio).
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Checkbox } from "@/ui";
import { api, asProblem } from "./api";
import { Problem } from "./ui";

export type Playlist = { id: string; title: string; count: number; privacy: "public" | "unlisted" | "private" };
const PRIVACY = { public: "", unlisted: " · không công khai", private: " · riêng tư" };

// onRead = what the channel has, so a playlist chosen last time and deleted since is dropped
export function PlaylistPicker({ chosen, onChange, onRead }: { chosen: string[]; onChange: (ids: string[]) => void; onRead: (ids: string[]) => void }) {
  const [list, setList] = useState<Playlist[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ what: string; next: string; detail?: string } | null>(null);
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  });
  const load = useCallback(async () => {
    setBusy(true);
    setProblem(null);
    try {
      const got = await api.get<Playlist[]>("/api/youtube/playlists");
      setList(got);
      read.current(got.map((p) => p.id));
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => void load(), [load]);
  return (
    <div className="flex flex-col gap-3">
      {list?.length ? (
        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {list.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox checked={chosen.includes(p.id)} onCheckedChange={(c) => onChange(c === true ? [...chosen, p.id] : chosen.filter((id) => id !== p.id))} className="mt-0.5" />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {p.title}
                <span className="text-muted-foreground">
                  {" "}
                  · {p.count} video{PRIVACY[p.privacy] ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      ) : null}
      {problem ? <Problem {...problem} /> : null}
      <p className="text-sm text-muted-foreground">
        {list === null ? (busy ? "Đang đọc danh sách phát của kênh…" : "Chưa đọc được danh sách phát.") : list.length ? "Không bắt buộc. Video được thêm vào cuối các danh sách đã đánh dấu." : "Kênh chưa có danh sách phát nào. Tạo trong YouTube Studio rồi bấm Làm mới."}
      </p>
      <Button variant="outline" size="sm" className="self-start" busy={busy} onClick={() => void load()}>
        Làm mới
      </Button>
    </div>
  );
}
