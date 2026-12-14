// The song's lyric review screen, shown by the app's review page beside the live preview: one row per line, the lines
// the machine guessed in red. A row edits when the line starts, its kind, letter, word and words sung, and plays it.
// Only the app's page imports this (through src/formats/review.ts): it and its CSS stay out of the render bundle.
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { ReviewProblem } from "../../cliTypes";
import type { ReviewProps } from "../../types";
import type { SongLine, SongMap } from "../types";
import { confirm, insertAfter, lineEnd, remove, setKind, setLetter, setStart, setText, setWord } from "./edit";
import { MissingPictures, noPictureWhy, pictureWord, WordSlot } from "./WordPicture";
import "./review.css";

const LETTERS = Array.from({ length: 26 }, (_, k) => String.fromCharCode(65 + k));

/** minutes:seconds.tenths, e.g. 1:05.3 */
const clock = (sec: number): string => {
  const t = Math.round(Math.abs(sec) * 10) / 10;
  const m = Math.floor(t / 60);
  const s = (t - m * 60).toFixed(1).padStart(4, "0");
  return `${sec < 0 && t > 0 ? "-" : ""}${m}:${s}`;
};

/** reads "1:05.3", "65.3" or "65,3"; null when it is not a time */
const readClock = (text: string): number | null => {
  const t = text.trim().replace(",", ".");
  const parts = /^(-?)(?:(\d+):)?(\d+(?:\.\d*)?)$/.exec(t);
  if (!parts) return null;
  const sec = Number(parts[2] ?? 0) * 60 + Number(parts[3]);
  return parts[1] ? -sec : sec;
};

const isGuess = (l: SongLine) => l.status === "guess";

/**
 * Brings a row into view by scrolling only the list's own scroll box, never the window (scrollIntoView would move
 * the page too, and its header with the save button with it). top = what covers the box's top (the sticky filter).
 */
const reveal = (row: HTMLElement | null | undefined, top: HTMLElement | null, how: "center" | "nearest") => {
  if (!row) return;
  let box = row.parentElement;
  while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
  if (!box) return;
  const b = box.getBoundingClientRect();
  const r = row.getBoundingClientRect();
  const inset = top ? top.offsetHeight + 8 : 0;
  const view = b.height - inset;
  let by = 0;
  if (how === "center") by = r.top - b.top - inset - (view - Math.min(r.height, view)) / 2;
  else if (r.top < b.top + inset) by = r.top - b.top - inset;
  else if (r.bottom > b.bottom) by = Math.min(r.bottom - b.bottom + 8, r.top - b.top - inset);
  if (by) box.scrollBy({ top: by, behavior: "smooth" });
};

/** the recited alphabet in full and in order */
const fullAlphabet = (l: SongLine) => l.kind === "recite" && l.letters.length === 26 && l.letters.every((x, k) => x.letter === LETTERS[k]);

/** a time box: typing is kept until Enter or leaving the box, so the row does not move while the time is being typed */
const TimeField: React.FC<{ value: number; onSet: (sec: number) => void }> = ({ value, onSet }) => {
  const [text, setTextValue] = useState(clock(value));
  useEffect(() => setTextValue(clock(value)), [value]);
  const commit = () => {
    const sec = readClock(text);
    // an unchanged box keeps the exact time (the box shows it rounded to a tenth)
    if (sec === null || text.trim() === clock(value)) setTextValue(clock(value));
    else onSet(sec);
  };
  return (
    <input
      className="sr-time"
      inputMode="decimal"
      value={text}
      aria-label="Giờ bắt đầu (phút:giây)"
      onChange={(e) => setTextValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setTextValue(clock(value));
      }}
    />
  );
};

export const SongReview: React.FC<ReviewProps<SongMap>> = ({ script, onChange, problems, sec, seek, play, focus, marked, pictures }) => {
  const lines = script.lines;
  const [only, setOnly] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  // a row to scroll to and flash once it is drawn
  const [goto, setGoto] = useState<{ i: number } | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const top = useRef<HTMLDivElement>(null);
  const lastSec = useRef(sec);
  const playing = useRef(false);

  // the lines as they were when marked: an edit after keeps the line objects it does not touch, wherever they move
  // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per new mark, from the script it came with
  const marks = useMemo(() => new Set(marked?.lines.map((i) => lines[i])), [marked]);
  const pending = lines.filter(isGuess).length;
  const hasLetter = new Set(lines.flatMap((l) => (l.kind === "letter" ? [l.letter] : [])));
  // the line the preview is in (sec is cut down to a tenth: a seek to a line's start may read a little before it)
  const now = sec + 0.099;
  let active = -1;
  lines.forEach((l, k) => {
    if (l.start <= now && now < lineEnd(script, k)) active = k;
  });

  const show = (i: number) => {
    if (only && lines[i] && !isGuess(lines[i])) setOnly(false);
    setGoto({ i });
  };

  useEffect(() => {
    if (!goto) return;
    reveal(rows.current[goto.i], top.current, "center");
    setFlash(null);
    const raf = requestAnimationFrame(() => setFlash(goto.i));
    const t = setTimeout(() => setFlash(null), 1600);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [goto]);

  useEffect(() => {
    if (focus !== undefined) show(focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new focus moves the list
  }, [focus]);

  // small forward steps of the time = the preview is playing
  useEffect(() => {
    const step = sec - lastSec.current;
    playing.current = step > 0 && step < 0.5;
    lastSec.current = sec;
  }, [sec]);
  useEffect(() => {
    if (playing.current && active >= 0) reveal(rows.current[active], top.current, "nearest");
  }, [active]);

  const edit = (next: SongMap) => {
    setDeleting(null);
    onChange(next);
  };
  const time = (i: number, s: number) => {
    const r = setStart(script, i, s);
    edit(r.map);
    if (r.index !== i) show(r.index);
  };

  const row = (l: SongLine, i: number) => {
    const word = pictures ? pictureWord(l) : null;
    const mine: ReviewProblem[] = problems.filter((p) => p.line === i);
    const classes = ["sr-row", isGuess(l) ? "sr-guess" : "", i === active ? "sr-active" : "", mine.length ? "sr-bad" : "", flash === i ? "sr-flash" : ""];
    return (
      <div
        key={i}
        ref={(el) => {
          rows.current[i] = el;
        }}
        className={classes.filter(Boolean).join(" ")}
        onClick={(e) => {
          // a click on the row itself, not on one of its boxes or buttons, moves the preview there
          if (!(e.target as HTMLElement).closest("input, select, textarea, button, label")) seek(l.start);
        }}
      >
        <div className="sr-head">
          <span className="sr-num">Câu {i + 1}</span>
          {isGuess(l) ? <span className="sr-tag">máy đoán</span> : null}
          {marks.has(l) ? <span className="sr-tag sr-marked">{marked?.tag}</span> : null}
          <div className="sr-timebox">
            <TimeField value={l.start} onSet={(s) => time(i, s)} />
            <button type="button" className="sr-btn sr-small" title="Lùi 0,1 giây" onClick={() => time(i, l.start - 0.1)}>
              −0,1
            </button>
            <button type="button" className="sr-btn sr-small" title="Tới 0,1 giây" onClick={() => time(i, l.start + 0.1)}>
              +0,1
            </button>
            <button type="button" className="sr-btn sr-small" title="Đặt giờ bắt đầu của câu bằng chỗ video đang phát" onClick={() => time(i, sec)}>
              Lấy giờ đang phát
            </button>
          </div>
        </div>

        {l.kind === "recite" ? (
          <div className="sr-recite">
            <strong>{fullAlphabet(l) ? "Đọc A→Z (26 chữ)" : `Đọc bảng chữ cái: máy nghe được ${l.letters.length} chữ`}</strong>
            <span className="sr-hint">Đổi giờ bắt đầu thì cả câu dời theo. Cần chỉnh từng chữ thì nhờ người biết code.</span>
          </div>
        ) : (
          <div className="sr-fields">
            <label className="sr-field">
              <span>Loại câu</span>
              <select value={l.kind} onChange={(e) => edit(setKind(script, i, e.target.value as "letter" | "group"))}>
                <option value="letter">câu của một chữ</option>
                <option value="group">câu chung</option>
              </select>
            </label>
            {l.kind === "letter" ? (
              <>
                <label className="sr-field">
                  <span>Chữ</span>
                  <select value={l.letter} onChange={(e) => edit(setLetter(script, i, e.target.value))}>
                    <option value="">(chưa chọn)</option>
                    {LETTERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sr-field">
                  <span>Từ</span>
                  <input className="sr-word" value={l.word ?? ""} placeholder="(không có từ)" onChange={(e) => edit(setWord(script, i, e.target.value))} />
                </label>
              </>
            ) : null}
            <label className="sr-field sr-wide">
              <span>Lời câu hát</span>
              <input value={l.text} onChange={(e) => edit(setText(script, i, e.target.value))} />
            </label>
          </div>
        )}
        {word && pictures ? <WordSlot word={word} pictures={pictures} /> : pictures && noPictureWhy(l) ? <span className="sr-hint">{noPictureWhy(l)}</span> : null}

        <div className="sr-actions">
          <button type="button" className="sr-btn" onClick={() => play(l.start, lineEnd(script, i))}>
            ▶ Nghe câu này
          </button>
          {isGuess(l) ? (
            <button type="button" className="sr-btn sr-ok" onClick={() => edit(confirm(script, i))}>
              ✓ Đúng rồi
            </button>
          ) : null}
          <button type="button" className="sr-btn" onClick={() => edit(insertAfter(script, i, (l.start + lineEnd(script, i)) / 2))}>
            Thêm câu bên dưới
          </button>
          {deleting === i ? (
            <span className="sr-ask">
              Xoá câu này?
              <button type="button" className="sr-btn sr-danger-solid" onClick={() => edit(remove(script, i))}>
                Xoá
              </button>
              <button type="button" className="sr-btn" onClick={() => setDeleting(null)}>
                Thôi
              </button>
            </span>
          ) : (
            <button type="button" className="sr-btn sr-danger" onClick={() => setDeleting(i)}>
              Xoá
            </button>
          )}
        </div>

        {mine.length ? (
          <ul className="sr-problems">
            {mine.map((p, k) => (
              <li key={k}>{p.text}</li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  };

  return (
    <div className="sr">
      {pictures ? <MissingPictures lines={lines} pictures={pictures} /> : null}
      <div className="sr-top" ref={top}>
        <div className="sr-filter" role="group" aria-label="Lọc câu">
          <button type="button" className={`sr-btn ${only ? "" : "sr-on"}`} onClick={() => setOnly(false)}>
            Tất cả
          </button>
          <button type="button" className={`sr-btn ${only ? "sr-on" : ""}`} onClick={() => setOnly(true)}>
            Chỉ câu cần xem ({pending})
          </button>
        </div>
        <div className="sr-letters" aria-label="Chữ đã có câu">
          {LETTERS.map((c) => (
            <button
              key={c}
              type="button"
              className={`sr-letter ${hasLetter.has(c) ? "sr-has" : ""}`}
              disabled={!hasLetter.has(c)}
              title={hasLetter.has(c) ? `Tới câu đầu của chữ ${c}` : `Chưa có câu cho chữ ${c}`}
              onClick={() => show(lines.findIndex((l) => l.kind === "letter" && l.letter === c))}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      {only && pending === 0 ? <p className="sr-empty">Không còn câu nào cần xem.</p> : null}
      <div className="sr-list">{lines.map((l, i) => (only && !isGuess(l) ? null : row(l, i)))}</div>
    </div>
  );
};
