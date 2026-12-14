// The song's lyric review screen, shown by the app's review page beside the live preview: one row per line, the lines
// the machine guessed in red. A row edits when the line starts, its kind, letter, word and words sung, and plays it.
// Only the app's page imports this (through src/formats/review.ts): it stays out of the render bundle.
// Each row is memoised on plain values (its line object, its place, its problems, its picture's state) and acts through
// one set of handlers that never changes, so typing in a row, or the preview playing, redraws only the rows it touches.
import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, cn, Field, Input, NativeSelect } from "@/ui";
import type { ReviewProps, WordPictures } from "../../types";
import type { SongLine, SongMap } from "../types";
import { confirm, insertAfter, lineEnd, remove, setKind, setLetter, setStart, setText, setWord } from "./edit";
import { MissingPictures, noPictureWhy, pictureWord, WordSlot } from "./WordPicture";
import type { SlotActions } from "./WordPicture";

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

/** the filter's two buttons: the one chosen in the orange tint */
const FILTER = "aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground";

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
    <Input
      className="h-10 w-[92px] cursor-auto px-2 text-center tabular-nums"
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

/** what a row does, the same object for the screen's whole life: it reads the newest script when it acts */
type Act = SlotActions & {
  seek: (sec: number) => void;
  play: (from: number, to?: number) => void;
  /** one of edit.ts's changes, applied to the newest script */
  edit: (change: (map: SongMap) => SongMap) => void;
  /** sets when line i starts; "now" = where the preview is */
  time: (i: number, sec: number | "now") => void;
  /** asks before deleting line i (null = no more) */
  ask: (i: number | null) => void;
  /** deletes line i, after the question */
  drop: (i: number) => void;
};

/** the word picture's state as a row shows it (plain values, so the row can be memoised on them) */
type Pic = { word: string; src: string | null; claude: ReturnType<WordPictures["claude"]>; busy: boolean; previous: boolean; problem: string | null; claudeOff: boolean };

type RowProps = {
  l: SongLine;
  i: number;
  end: number;
  active: boolean;
  flash: boolean;
  deleting: boolean;
  /** the tag when an assist changed this line */
  tag?: string;
  /** this line's problems (none = NO_PROBLEMS, the same empty list each time) */
  problems: readonly string[];
  pic: Pic | null;
  /** why this line's word can have no picture */
  noPicture: string | null;
  rowRef: (i: number, el: HTMLDivElement | null) => void;
  act: Act;
};

const samePic = (a: Pic | null, b: Pic | null) =>
  a === b || (a !== null && b !== null && (Object.keys(a) as (keyof Pic)[]).every((k) => a[k] === b[k]));
const sameTexts = (a: readonly string[], b: readonly string[]) => a === b || (a.length === b.length && a.every((t, k) => t === b[k]));
const NO_PROBLEMS: readonly string[] = [];
/** a row is drawn again only when one of its values changes (its picture's state and its problems are new each time) */
const sameRow = (a: RowProps, b: RowProps) =>
  (Object.keys(a) as (keyof RowProps)[]).every((k) =>
    k === "pic" ? samePic(a.pic, b.pic) : k === "problems" ? sameTexts(a.problems, b.problems) : a[k] === b[k],
  );

const Row = memo(function Row({ l, i, end, active, flash, deleting, tag, problems, pic, noPicture, rowRef, act }: RowProps) {
  const guess = isGuess(l);
  return (
    <div
      ref={(el) => rowRef(i, el)}
      className={cn(
        "flex cursor-pointer flex-col gap-2.5 rounded-lg border border-border bg-card px-4 py-3.5 transition-[box-shadow,border-color] duration-150",
        guess && "border-2 border-destructive bg-destructive-soft",
        problems.length > 0 && "border-destructive",
        active && "border-primary shadow-[0_0_0_3px_var(--accent),var(--shadow-card)]",
        flash && "animate-flash",
      )}
      onClick={(e) => {
        // a click on the row itself, not on one of its boxes or buttons, moves the preview there
        if (!(e.target as HTMLElement).closest("input, select, textarea, button, label, [data-slot=field]")) act.seek(l.start);
      }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-14 font-bold">Câu {i + 1}</span>
        {guess ? <Badge className="bg-destructive text-[13px] text-white">máy đoán</Badge> : null}
        {tag ? <Badge className="text-[13px]">{tag}</Badge> : null}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <TimeField value={l.start} onSet={(s) => act.time(i, s)} />
          <Button variant="outline" size="sm" title="Lùi 0,1 giây" onClick={() => act.time(i, l.start - 0.1)}>
            −0,1
          </Button>
          <Button variant="outline" size="sm" title="Tới 0,1 giây" onClick={() => act.time(i, l.start + 0.1)}>
            +0,1
          </Button>
          <Button variant="outline" size="sm" title="Đặt giờ bắt đầu của câu bằng chỗ video đang phát" onClick={() => act.time(i, "now")}>
            Lấy giờ đang phát
          </Button>
        </div>
      </div>

      {l.kind === "recite" ? (
        <div className="flex flex-col gap-1">
          <strong>{fullAlphabet(l) ? "Đọc A→Z (26 chữ)" : `Đọc tên ${l.letters.length} chữ: ${l.letters.map((x) => x.letter).join(", ")}`}</strong>
          <span className="text-sm text-muted-foreground">Đổi giờ bắt đầu thì cả câu dời theo. Cần chỉnh từng chữ thì nhờ người biết code.</span>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {/* native lists: their options stay in the page's text, and 60 rows of them cost nothing */}
          <Field size="sm" className="cursor-auto" label="Loại câu">
            <NativeSelect size="sm" value={l.kind} onChange={(e) => act.edit((m) => setKind(m, i, e.target.value as "letter" | "group"))}>
              <option value="letter">câu của một chữ</option>
              <option value="group">câu chung</option>
            </NativeSelect>
          </Field>
          {l.kind === "letter" ? (
            <>
              <Field size="sm" className="cursor-auto" label="Chữ">
                <NativeSelect size="sm" className="min-w-32" value={l.letter} onChange={(e) => act.edit((m) => setLetter(m, i, e.target.value))}>
                  <option value="">(chưa chọn)</option>
                  {LETTERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field size="sm" className="cursor-auto" label="Từ">
                <Input className="h-10 w-[140px] px-2.5" value={l.word ?? ""} placeholder="(không có từ)" onChange={(e) => act.edit((m) => setWord(m, i, e.target.value))} />
              </Field>
            </>
          ) : null}
          <Field size="sm" className="min-w-0 flex-[1_1_260px] cursor-auto" label="Lời câu hát">
            <Input className="h-10 px-2.5" value={l.text} onChange={(e) => act.edit((m) => setText(m, i, e.target.value))} />
          </Field>
        </div>
      )}
      {pic ? <WordSlot {...pic} act={act} /> : noPicture ? <span className="text-sm text-muted-foreground">{noPicture}</span> : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => act.play(l.start, end)}>
          ▶ Nghe câu này
        </Button>
        {guess ? (
          <Button variant="outline" size="sm" className="border-success text-success hover:bg-success-soft" onClick={() => act.edit((m) => confirm(m, i))}>
            ✓ Đúng rồi
          </Button>
        ) : null}
        <Button variant="outline" size="sm" onClick={() => act.edit((m) => insertAfter(m, i, (l.start + end) / 2))}>
          Thêm câu bên dưới
        </Button>
        {deleting ? (
          <span className="inline-flex items-center gap-2 font-semibold text-destructive">
            Xoá câu này?
            <Button variant="destructive" size="sm" onClick={() => act.drop(i)}>
              Xoá
            </Button>
            <Button variant="outline" size="sm" data-focus="no" onClick={() => act.ask(null)}>
              Thôi
            </Button>
          </span>
        ) : (
          <Button variant="destructive-outline" size="sm" data-focus="ask" onClick={() => act.ask(i)}>
            Xoá
          </Button>
        )}
      </div>

      {problems.length ? (
        <ul className="m-0 cursor-auto list-disc rounded-md bg-destructive-soft py-2 pr-3 pl-7 font-semibold text-destructive">
          {problems.map((p, k) => (
            <li key={k}>{p}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}, sameRow);

export const SongReview: React.FC<ReviewProps<SongMap>> = ({ script, onChange, problems, sec, seek, play, focus, marked, pictures }) => {
  const lines = script.lines;
  const [only, setOnly] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  // a row to scroll to and flash once it is drawn
  const [goto, setGoto] = useState<{ i: number } | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  // where the focus goes once the rows are drawn again: the question's "Thôi", the row's "Xoá" again, or after a
  // delete the first box of the row that took the deleted one's place (the one before, if it was the last)
  const refocus = useRef<{ row: number; to: "no" | "ask" | "first"; lines: number } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const lastSec = useRef(sec);
  const playing = useRef(false);
  // what the rows' handlers read when they act: the newest of what the page gave
  const live = useRef({ script, onChange, sec, seek, play, pictures, only, deleting });
  useLayoutEffect(() => {
    live.current = { script, onChange, sec, seek, play, pictures, only, deleting };
  });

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
  // each line's problems
  const byLine = new Map<number, string[]>();
  for (const p of problems) if (p.line !== undefined) byLine.set(p.line, [...(byLine.get(p.line) ?? []), p.text]);

  const show = (i: number) => {
    const { script: s, only: o } = live.current;
    if (o && s.lines[i] && !isGuess(s.lines[i])) setOnly(false);
    setGoto({ i });
  };
  const showRef = useRef(show);
  useLayoutEffect(() => {
    showRef.current = show;
  });

  const act = useMemo<Act>(() => {
    const edit = (next: SongMap) => {
      setDeleting(null);
      live.current.onChange(next);
    };
    const p = () => live.current.pictures;
    return {
      seek: (s) => live.current.seek(s),
      play: (from, to) => live.current.play(from, to),
      edit: (change) => edit(change(live.current.script)),
      time: (i, s) => {
        const r = setStart(live.current.script, i, s === "now" ? live.current.sec : s);
        edit(r.map);
        if (r.index !== i) showRef.current(r.index);
      },
      ask: (i) => {
        const row = i ?? live.current.deleting;
        if (row !== null) refocus.current = { row, to: i === null ? "ask" : "no", lines: live.current.script.lines.length };
        setDeleting(i);
      },
      drop: (i) => {
        const n = live.current.script.lines.length;
        refocus.current = { row: i, to: "first", lines: n - 1 };
        edit(remove(live.current.script, i));
      },
      draw: (w) => p()?.draw([w]),
      restore: (w) => p()?.restore(w),
      choose: (w, f) => p()?.choose(w, f),
      remove: (w) => p()?.remove(w),
    };
  }, []);
  const rowRef = useMemo(
    () => (i: number, el: HTMLDivElement | null) => {
      rows.current[i] = el;
    },
    [],
  );

  useEffect(() => {
    const f = refocus.current;
    if (!f || f.lines !== lines.length) return;
    refocus.current = null;
    if (f.to !== "first") {
      rows.current[f.row]?.querySelector<HTMLElement>(`[data-focus=${f.to}]`)?.focus();
      return;
    }
    // the rows shown (the filter may hide some): the first at or after the deleted one's place, else the one before
    const shown = (k: number) => (rows.current[k]?.isConnected ? rows.current[k] : null);
    let row: HTMLDivElement | null = null;
    for (let k = f.row; k < lines.length && !row; k++) row = shown(k);
    for (let k = f.row - 1; k >= 0 && !row; k--) row = shown(k);
    row?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
  });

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
    // only a new focus moves the list
    if (focus !== undefined) showRef.current(focus);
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

  const picOf = (l: SongLine): Pic | null => {
    const word = pictures ? pictureWord(l) : null;
    if (!word || !pictures) return null;
    const problem = pictures.problem?.word === word ? `${pictures.problem.what} ${pictures.problem.next}` : null;
    return {
      word,
      src: pictures.src(word),
      claude: pictures.claude(word),
      busy: pictures.busy(word),
      previous: pictures.hasPrevious(word),
      problem,
      claudeOff: pictures.claudeOff !== null,
    };
  };

  return (
    <div className="flex flex-col gap-3.5">
      {pictures ? <MissingPictures lines={lines} pictures={pictures} /> : null}
      <div className="sticky top-0 z-[1] flex flex-col gap-3 bg-background pb-2.5" ref={top}>
        <div className="flex gap-2" role="group" aria-label="Lọc câu">
          <Button variant="outline" size="sm" aria-pressed={!only} className={FILTER} onClick={() => setOnly(false)}>
            Tất cả
          </Button>
          <Button variant="outline" size="sm" aria-pressed={only} className={FILTER} onClick={() => setOnly(true)}>
            Chỉ câu cần xem ({pending})
          </Button>
        </div>
        <div className="flex flex-wrap gap-1" aria-label="Chữ đã có câu">
          {LETTERS.map((c) => (
            <button
              key={c}
              type="button"
              className={cn(
                "size-9 rounded-md border font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/35",
                hasLetter.has(c)
                  ? "cursor-pointer border-success bg-success-soft text-success hover:bg-success hover:text-white"
                  : "cursor-default border-border bg-muted text-muted-foreground",
              )}
              disabled={!hasLetter.has(c)}
              title={hasLetter.has(c) ? `Tới câu đầu của chữ ${c}` : `Chưa có câu cho chữ ${c}`}
              onClick={() => show(lines.findIndex((l) => l.kind === "letter" && l.letter === c))}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      {only && pending === 0 ? <p className="m-0 text-muted-foreground">Không còn câu nào cần xem.</p> : null}
      <div className="flex flex-col gap-2.5">
        {lines.map((l, i) =>
          only && !isGuess(l) ? null : (
            <Row
              key={i}
              l={l}
              i={i}
              end={lineEnd(script, i)}
              active={i === active}
              flash={flash === i}
              deleting={deleting === i}
              tag={marks.has(l) ? marked?.tag : undefined}
              problems={byLine.get(i) ?? NO_PROBLEMS}
              pic={picOf(l)}
              noPicture={pictures ? noPictureWhy(l) : null}
              rowRef={rowRef}
              act={act}
            />
          ),
        )}
      </div>
    </div>
  );
};
