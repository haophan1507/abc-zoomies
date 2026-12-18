// "Trên YouTube": the side box of a video's page and of a compilation's. It says where the video is on the connected
// channel (from the channel itself), leads to the publish page, and sets, changes or takes off the time a private
// video goes public. Nothing here makes a video public at once or deletes one.
import { useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Section, TextLink } from "@/ui";
import { api, asProblem } from "./api";
import { timeText } from "./data";
import { say, sayProblem } from "./notify";
import { YoutubeState } from "./YoutubeState";
import { fullTime, publishHash, stateText, studioUrl, useYoutube, watchUrl, type ChannelVideo, type YoutubeView } from "./youtube";

const WHY = "text-sm text-muted-foreground";
// at least this far ahead (the server refuses less)
export const AHEAD_MS = 15 * 60_000;

const pad = (n: number) => String(n).padStart(2, "0");
/** a time as the date and time boxes show it, on this machine's clock */
export const toBoxes = (at: number) => {
  const d = new Date(at);
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
};
export const fromBoxes = (date: string, time: string) => (date && time ? new Date(`${date}T${time}`).getTime() : NaN);
/** what is wrong with a time to go public, in words; null = fine */
export const whenProblem = (at: number) => (!Number.isFinite(at) ? "Chưa chọn ngày và giờ." : at < Date.now() + AHEAD_MS ? "Giờ công khai phải sau bây giờ ít nhất 15 phút." : null);

/** a day and a time, with the full time written under them */
export function WhenBoxes({ date, time, onChange }: { date: string; time: string; onChange: (date: string, time: string) => void }) {
  const at = fromBoxes(date, time);
  const wrong = whenProblem(at);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" className="w-auto" value={date} aria-label="Ngày công khai" onChange={(e) => onChange(e.target.value, time)} />
        <Input type="time" className="w-auto" value={time} aria-label="Giờ công khai" onChange={(e) => onChange(date, e.target.value)} />
        <span className={WHY}>giờ của máy này</span>
      </div>
      <span className={wrong ? "text-sm text-destructive" : WHY}>{wrong ?? fullTime(at)}</span>
    </div>
  );
}

// The box asking for a new time; null = it is closed.
function TimeDialog({ video, onClose }: { video: ChannelVideo | null; onClose: () => void }) {
  const start = toBoxes(video?.publishAt ?? Date.now() + 24 * 3600_000);
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [busy, setBusy] = useState(false);
  const at = fromBoxes(date, time);
  const save = async () => {
    if (!video) return;
    setBusy(true);
    try {
      await api.put(`/api/youtube/videos/${encodeURIComponent(video.id)}/publish-at`, { at });
      say(`Đã hẹn giờ công khai: ${fullTime(at)}.`);
      onClose();
    } catch (e) {
      sayProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={video !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{video?.publishAt ? "Đổi giờ công khai" : "Hẹn giờ công khai"}</DialogTitle>
          <DialogDescription>Video vẫn riêng tư tới giờ này, rồi YouTube tự công khai nó.</DialogDescription>
        </DialogHeader>
        <WhenBoxes
          date={date}
          time={time}
          onChange={(d, t) => {
            setDate(d);
            setTime(t);
          }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Thôi
          </Button>
          <Button busy={busy} disabled={whenProblem(at) !== null} onClick={() => void save()}>
            Hẹn giờ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Uploaded({ v, onTime, onUnschedule, busy }: { v: ChannelVideo; onTime: () => void; onUnschedule: () => void; busy: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <YoutubeState v={v} />
      <div>
        {v.state === "failed" && v.failure ? <div className={WHY}>YouTube ghi: {v.failure}</div> : null}
        <div className={WHY}>Tải lên {timeText(v.uploadedAt)}</div>
      </div>
      {v.state === "private" ? (
        <Button className="w-full" onClick={onTime}>
          Hẹn giờ công khai
        </Button>
      ) : null}
      {v.state === "scheduled" ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="flex-auto" onClick={onTime}>
            Đổi giờ
          </Button>
          <Button variant="outline" className="flex-auto" busy={busy} onClick={onUnschedule}>
            Bỏ hẹn giờ
          </Button>
        </div>
      ) : null}
      {v.state !== "gone" ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <TextLink href={watchUrl(v.id)} target="_blank" rel="noreferrer">
            Xem trên YouTube
          </TextLink>
          <TextLink href={studioUrl(v.id)} target="_blank" rel="noreferrer">
            Mở YouTube Studio
          </TextLink>
        </div>
      ) : null}
    </div>
  );
}

/** when the channel was read, and a button to read it again */
export function ChannelRead({ data, reload }: { data: YoutubeView; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    try {
      await api.post("/api/youtube/refresh");
      reload();
    } catch (e) {
      sayProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <span>{data.refreshing ? "Đang đọc kênh…" : data.fetchedAt ? `Đọc kênh ${timeText(data.fetchedAt)}` : "Chưa đọc được kênh"}</span>
      <Button variant="link" size="inline" busy={busy} disabled={data.refreshing} onClick={() => void again()}>
        Làm mới
      </Button>
      {data.error ? <span className="basis-full text-destructive">{`${data.error.what} ${data.error.next}`}</span> : null}
    </div>
  );
}

/** ytKey = the video's key; whyNot = why it cannot be published (no 1080p version yet), in words */
export function YoutubePanel({ ytKey, whyNot }: { ytKey: string; whyNot?: string }) {
  const { data, reload } = useYoutube();
  const [timing, setTiming] = useState<ChannelVideo | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const c = data.connection;
  if (c.state !== "connected") {
    return (
      <Section size="sm" title="Trên YouTube">
        <p className={WHY}>
          {c.state === "expired" ? "Cần chủ kênh đăng nhập lại YouTube trên máy này." : "Máy này chưa nối với kênh YouTube."}{" "}
          <TextLink href="#/settings">Mở Cài đặt</TextLink>
        </p>
      </Section>
    );
  }
  const entry = data.byKey[ytKey];
  const [newest, ...older] = entry?.videos ?? [];
  const unschedule = async (v: ChannelVideo) => {
    setBusy(true);
    try {
      await api.put(`/api/youtube/videos/${encodeURIComponent(v.id)}/publish-at`, { at: null });
      say("Đã bỏ hẹn giờ. Video vẫn riêng tư.");
    } catch (e) {
      sayProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section size="sm" title="Trên YouTube">
      <div className="flex flex-col gap-3">
        <div className={WHY}>Kênh: {c.channel?.title}</div>
        {entry?.job ? (
          <p className="text-sm">
            Đang đăng lên YouTube. <TextLink href="#/queue">Xem trong hàng đợi</TextLink>
          </p>
        ) : null}
        {newest ? <Uploaded v={newest} busy={busy} onTime={() => setTiming(newest)} onUnschedule={() => void unschedule(newest)} /> : null}
        {entry?.remade ? <p className="text-sm text-destructive">Bản đẹp trên máy mới hơn bản đã đăng.</p> : null}
        {entry?.job ? null : whyNot ? (
          <>
            <Button variant="outline" className="w-full" disabled>
              Đăng lên YouTube
            </Button>
            <p className={WHY}>{whyNot}</p>
          </>
        ) : (
          <Button asChild variant={newest ? "outline" : "default"} className="w-full">
            <a href={publishHash(ytKey)}>{newest ? "Đăng thêm một bản" : "Đăng lên YouTube"}</a>
          </Button>
        )}
        {older.length ? (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">Các bản đăng trước ({older.length})</summary>
            <ul className="mt-2 flex flex-col gap-1.5">
              {older.map((v) => (
                <li key={v.id}>
                  <TextLink href={studioUrl(v.id)} target="_blank" rel="noreferrer">
                    {stateText(v)}
                  </TextLink>{" "}
                  <span className="text-muted-foreground">· tải lên {timeText(v.uploadedAt)}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <ChannelRead data={data} reload={reload} />
      </div>
      {timing ? <TimeDialog key={timing.id} video={timing} onClose={() => setTiming(null)} /> : null}
    </Section>
  );
}

/** the two stages YouTube adds to "Các chặng": uploaded, public */
export function youtubeStages(data: YoutubeView | undefined, ytKey: string): { name: string; done: boolean; note?: string }[] {
  if (data?.connection.state !== "connected") return [];
  const v = data.byKey[ytKey]?.videos.find((x) => x.state !== "gone");
  return [
    { name: "Đã tải lên YouTube", done: Boolean(v), note: v ? timeText(v.uploadedAt) : undefined },
    { name: "Đã công khai", done: v?.state === "public", note: v?.state === "scheduled" ? stateText(v) : undefined },
  ];
}
