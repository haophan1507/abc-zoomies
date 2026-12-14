// The picture of a letter line's word on the lyric review screen: a slot in the row (the picture, or "chưa có hình",
// and its buttons), and above the rows the button that has Claude draw every word still without one. The pictures are
// the app's (ReviewProps.pictures): a change is written at once, not with the song.
import React, { useRef } from "react";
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

export const WordSlot: React.FC<{ word: string; pictures: WordPictures }> = ({ word, pictures: p }) => {
  const file = useRef<HTMLInputElement>(null);
  const src = p.src(word);
  const claude = p.claude(word);
  const working = claude === "waiting" || claude === "drawing";
  const off = working || p.busy(word);
  const problem = p.problem?.word === word ? p.problem : null;
  return (
    <div className="sr-pic">
      <div className={`sr-pic-thumb ${src ? "" : "sr-pic-none"}`}>
        {/* eslint-disable-next-line @remotion/warn-native-media-tag -- a page thumbnail, never part of a video */}
        {working ? <span className="sr-spin" aria-label="Claude đang vẽ" /> : src ? <img src={src} alt={`hình ${word}`} /> : <span>chưa có hình</span>}
      </div>
      <div className="sr-pic-side">
        <div className="sr-pic-btns">
          <button type="button" className="sr-btn sr-small" disabled={off || p.claudeOff !== null} title={SENDS} onClick={() => p.draw([word])}>
            {src ? "Vẽ lại" : "Vẽ bằng Claude"}
          </button>
          {p.hasPrevious(word) ? (
            <button type="button" className="sr-btn sr-small" disabled={off} onClick={() => p.restore(word)}>
              Lấy lại hình trước
            </button>
          ) : null}
          <button type="button" className="sr-btn sr-small" disabled={off} onClick={() => file.current?.click()}>
            Chọn file hình
          </button>
          <input
            ref={file}
            type="file"
            accept=".svg,.png"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) p.choose(word, f);
            }}
          />
          {src ? (
            <button type="button" className="sr-btn sr-small sr-danger" disabled={off} onClick={() => p.remove(word)}>
              Bỏ hình
            </button>
          ) : null}
        </div>
        <span className="sr-hint">
          {claude === "drawing" ? "Claude đang vẽ…" : claude === "waiting" ? "Đang chờ tới lượt Claude…" : `Hình của từ "${word}"`}
        </span>
        {claude === "failed" ? <span className="sr-pic-bad">Claude vẽ chưa đạt, thử lại.</span> : null}
        {problem ? (
          <span className="sr-pic-bad">
            {problem.what} {problem.next}
          </span>
        ) : null}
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
    <div className="sr-pics">
      <div className="sr-pics-row">
        <strong>Hình của từ</strong>
        {p.batch ? (
          <>
            <span className="sr-spin" aria-hidden />
            <span>
              đang vẽ {p.batch.word} ({p.batch.k}/{p.batch.n})
            </span>
            <button type="button" className="sr-btn sr-small sr-danger" onClick={p.batch.stop}>
              Dừng vẽ
            </button>
          </>
        ) : missing.length ? (
          <button type="button" className="sr-btn sr-small" disabled={p.claudeOff !== null} onClick={() => p.draw(missing)}>
            Vẽ hình cho {missing.length} từ còn thiếu
          </button>
        ) : null}
      </div>
      <span className="sr-hint">
        {SENDS} Hình được lưu ngay, không cần bấm Lưu, và dùng chung cho mọi bài: các câu cùng một từ có chung một hình.
        {p.claudeOff ? <> {p.claudeOff}</> : null}
      </span>
      {problem ? (
        <span className="sr-pic-bad">
          {problem.what} {problem.next}
        </span>
      ) : null}
    </div>
  );
};
