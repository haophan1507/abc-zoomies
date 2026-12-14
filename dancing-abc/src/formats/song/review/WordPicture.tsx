// The picture of a letter line's word on the lyric review screen: a slot in the row (the picture, or "chưa có hình",
// and its buttons), and above the rows the button that has Claude draw every word still without one. The pictures are
// the app's (ReviewProps.pictures): a change is written at once, not with the song.
import React, { useRef } from "react";
import { Loader2Icon } from "lucide-react";
import { Button, cn } from "@/ui";
import { isReservedName, wordKey } from "../../../kit/wordKey.ts";
import type { WordPictures } from "../../types";
import type { SongLine } from "../types";

/** the picture name of a letter line's word; null = no word, or one that cannot name a picture */
export const pictureWord = (l: SongLine): string | null => (l.kind === "letter" && l.word ? wordKey(l.word) : null);

/** why a letter line's word can have no picture, when it looks like it could: Windows keeps the name for a device */
export const noPictureWhy = (l: SongLine): string | null => {
  const key = l.kind === "letter" && l.word ? l.word.trim().toLowerCase() : "";
  return isReservedName(key) ? `Từ "${key}" không có hình được: máy Windows không cho đặt tên file như vậy.` : null;
};

const SENDS = "Gửi cho Claude: chỉ từ cần vẽ (ví dụ apple).";

/** what a slot's buttons do (one word each); the same object for the screen's whole life */
export type SlotActions = {
  draw: (word: string) => void;
  restore: (word: string) => void;
  choose: (word: string, file: File) => void;
  remove: (word: string) => void;
};

/**
 * The word's picture in its row, from plain values (so the row around it can be memoised): src = its address or null,
 * claude = Claude and the word, busy = a file action under way, previous = one can be brought back, problem = what the
 * last action on it could not do, claudeOff = Claude cannot draw on this machine now.
 */
export const WordSlot: React.FC<{
  word: string;
  src: string | null;
  claude: ReturnType<WordPictures["claude"]>;
  busy: boolean;
  previous: boolean;
  problem: string | null;
  claudeOff: boolean;
  act: SlotActions;
}> = ({ word, src, claude, busy, previous, problem, claudeOff, act }) => {
  const file = useRef<HTMLInputElement>(null);
  const working = claude === "waiting" || claude === "drawing";
  const off = working || busy;
  return (
    <div className="flex items-start gap-3">
      <div
        className={cn(
          "grid size-[72px] flex-none place-items-center rounded-md border bg-white",
          src ? "border-border" : "border-dashed border-border bg-muted text-center text-xs text-muted-foreground",
        )}
      >
        {working ? (
          <Loader2Icon className="size-6 animate-spin text-primary" role="img" aria-label="Claude đang vẽ" />
        ) : src ? (
          // eslint-disable-next-line @remotion/warn-native-media-tag -- a page thumbnail, never part of a video
          <img className="size-16 object-contain" src={src} alt={`hình ${word}`} />
        ) : (
          <span>chưa có hình</span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={off || claudeOff} title={SENDS} onClick={() => act.draw(word)}>
            {src ? "Vẽ lại" : "Vẽ bằng Claude"}
          </Button>
          {previous ? (
            <Button variant="outline" size="sm" disabled={off} onClick={() => act.restore(word)}>
              Lấy lại hình trước
            </Button>
          ) : null}
          <Button variant="outline" size="sm" disabled={off} onClick={() => file.current?.click()}>
            Chọn file hình
          </Button>
          <input
            ref={file}
            type="file"
            accept=".svg,.png"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) act.choose(word, f);
            }}
          />
          {src ? (
            <Button variant="destructive-outline" size="sm" disabled={off} onClick={() => act.remove(word)}>
              Bỏ hình
            </Button>
          ) : null}
        </div>
        <span className="text-sm text-muted-foreground">
          {claude === "drawing" ? "Claude đang vẽ…" : claude === "waiting" ? "Đang chờ tới lượt Claude…" : `Hình của từ "${word}"`}
        </span>
        {claude === "failed" ? <span className="text-sm font-semibold text-destructive">Claude vẽ chưa đạt, thử lại.</span> : null}
        {problem ? <span className="text-sm font-semibold text-destructive">{problem}</span> : null}
      </div>
    </div>
  );
};

/** above the rows: what the pictures are, and "draw the N missing ones" with its progress and a stop */
export const MissingPictures: React.FC<{ lines: SongLine[]; pictures: WordPictures }> = ({ lines, pictures: p }) => {
  const words = [...new Set(lines.map(pictureWord).filter((w): w is string => w !== null))];
  const missing = words.filter((w) => !p.src(w) && p.claude(w) !== "waiting" && p.claude(w) !== "drawing");
  const problem = p.problem && !p.problem.word ? p.problem : null;
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-card px-4 py-3 shadow-card">
      <div className="flex min-h-9 flex-wrap items-center gap-2">
        <strong>Hình của từ</strong>
        {p.batch ? (
          <>
            <Loader2Icon className="size-5 animate-spin text-primary" aria-hidden />
            <span role="status">
              đang vẽ {p.batch.word} ({p.batch.k}/{p.batch.n})
            </span>
            <Button variant="destructive-outline" size="sm" onClick={p.batch.stop}>
              Dừng vẽ
            </Button>
          </>
        ) : missing.length ? (
          <Button variant="outline" size="sm" disabled={p.claudeOff !== null} onClick={() => p.draw(missing)}>
            Vẽ hình cho {missing.length} từ còn thiếu
          </Button>
        ) : null}
      </div>
      <span className="text-sm text-muted-foreground">
        {SENDS} Hình được lưu ngay, không cần bấm Lưu, và dùng chung cho mọi bài: các câu cùng một từ có chung một hình.
        {p.claudeOff ? <> {p.claudeOff}</> : null}
      </span>
      {problem ? (
        <span className="text-sm font-semibold text-destructive">
          {problem.what} {problem.next}
        </span>
      ) : null}
    </div>
  );
};
