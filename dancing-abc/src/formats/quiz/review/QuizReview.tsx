// The quiz's review screen, shown by the app's review page beside the live preview: one row per round, the rounds the
// machine guessed in red. A row edits the letter, the question, when it is asked and when the answer shows, and the
// wrong letters; it plays the round and deletes it. Only the app's page imports this (through src/formats/review.ts):
// it stays out of the render bundle. Rows are memoised on plain values and act through one set of handlers that never
// changes, so the preview playing redraws only the rows it touches.
import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, cn, Field, Input, NativeSelect } from "@/ui";
import type { ReviewProps } from "../../types";
import type { QuizRound, QuizScript } from "../types";
import { add, confirm, remove, roundEnd, setAsk, setAskAt, setLetter, setOthers, setOutroAt, setRevealAt } from "./edit";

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

/**
 * Brings a row into view by scrolling only the list's own scroll box, never the window (scrollIntoView would move
 * the page too, and its header with the save button with it).
 */
const reveal = (row: HTMLElement | null | undefined, how: "center" | "nearest") => {
  if (!row) return;
  let box = row.parentElement;
  while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
  if (!box) return;
  const b = box.getBoundingClientRect();
  const r = row.getBoundingClientRect();
  let by = 0;
  if (how === "center") by = r.top - b.top - (b.height - Math.min(r.height, b.height)) / 2;
  else if (r.top < b.top) by = r.top - b.top;
  else if (r.bottom > b.bottom) by = Math.min(r.bottom - b.bottom + 8, r.top - b.top);
  if (by) box.scrollBy({ top: by, behavior: "smooth" });
};

/** a time box: typing is kept until Enter or leaving the box, so a half-typed time is never applied */
const TimeField: React.FC<{ value: number; label: string; onSet: (sec: number) => void }> = ({ value, label, onSet }) => {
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
      aria-label={`${label} (phút:giây)`}
      onChange={(e) => setTextValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setTextValue(clock(value));
      }}
    />
  );
};

/** the time box, its two step buttons and "take the playhead" */
const TimeControls: React.FC<{ value: number; label: string; what: string; onSet: (sec: number | "now") => void }> = ({ value, label, what, onSet }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    <TimeField value={value} label={label} onSet={onSet} />
    <Button variant="outline" size="sm" title="Lùi 0,1 giây" onClick={() => onSet(value - 0.1)}>
      −0,1
    </Button>
    <Button variant="outline" size="sm" title="Tới 0,1 giây" onClick={() => onSet(value + 0.1)}>
      +0,1
    </Button>
    <Button variant="outline" size="sm" title={`Đặt ${what} bằng chỗ video đang phát`} onClick={() => onSet("now")}>
      Lấy giờ đang phát
    </Button>
  </div>
);

/** a box of wrong letters: kept until Enter or leaving the box */
const OthersField: React.FC<{ value: string[] | undefined; onSet: (text: string) => void }> = ({ value, onSet }) => {
  const shown = value ? value.join(" ") : "";
  const [text, setTextValue] = useState(shown);
  useEffect(() => setTextValue(shown), [shown]);
  const commit = () => {
    if (text.trim() !== shown) onSet(text);
  };
  return (
    <Input
      className="h-10 w-[160px] px-2.5"
      value={text}
      placeholder="máy chọn"
      aria-label="Chữ sai, cách nhau bằng dấu cách"
      onChange={(e) => setTextValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setTextValue(shown);
      }}
    />
  );
};

/** what a row does, the same object for the screen's whole life: it reads the newest script when it acts */
type Act = {
  seek: (sec: number) => void;
  play: (from: number, to?: number) => void;
  /** one of edit.ts's changes, applied to the newest script */
  edit: (change: (s: QuizScript) => QuizScript) => void;
  /** asks before deleting round i (null = no more) */
  ask: (i: number | null) => void;
  /** deletes round i, after the question */
  drop: (i: number) => void;
};

type RowProps = {
  r: QuizRound;
  i: number;
  end: number;
  active: boolean;
  flash: boolean;
  deleting: boolean;
  /** the tag when an assist changed this round */
  tag?: string;
  /** this round's problems (none = NO_PROBLEMS, the same empty list each time) */
  problems: readonly string[];
  rowRef: (i: number, el: HTMLDivElement | null) => void;
  act: Act;
};

const sameTexts = (a: readonly string[], b: readonly string[]) => a === b || (a.length === b.length && a.every((t, k) => t === b[k]));
const NO_PROBLEMS: readonly string[] = [];
/** a row is drawn again only when one of its values changes (its problems are a new list each time) */
const sameRow = (a: RowProps, b: RowProps) => (Object.keys(a) as (keyof RowProps)[]).every((k) => (k === "problems" ? sameTexts(a.problems, b.problems) : a[k] === b[k]));

const Row = memo(function Row({ r, i, end, active, flash, deleting, tag, problems, rowRef, act }: RowProps) {
  const guess = r.status === "guess";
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
        if (!(e.target as HTMLElement).closest("input, select, textarea, button, label, [data-slot=field]")) act.seek(r.askAt);
      }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-14 font-bold">Câu {i + 1}</span>
        {guess ? <Badge className="bg-destructive text-[13px] text-white">máy đoán</Badge> : null}
        {tag ? <Badge className="text-[13px]">{tag}</Badge> : null}
      </div>

      <div className="flex flex-wrap gap-2.5">
        {/* native list: its options stay in the page's text */}
        <Field size="sm" className="cursor-auto" label="Chữ cần tìm">
          <NativeSelect size="sm" className="min-w-32" value={r.letter} onChange={(e) => act.edit((s) => setLetter(s, i, e.target.value))}>
            {LETTERS.includes(r.letter) ? null : <option value={r.letter}>{r.letter || "(chưa chọn)"}</option>}
            {LETTERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field size="sm" className="min-w-0 flex-[1_1_260px] cursor-auto" label="Câu hỏi">
          <Input className="h-10 px-2.5" value={r.ask} onChange={(e) => act.edit((s) => setAsk(s, i, e.target.value))} />
        </Field>
        <Field size="sm" className="cursor-auto" label="Chữ sai">
          <OthersField value={r.others} onSet={(text) => act.edit((s) => setOthers(s, i, text))} />
        </Field>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2.5">
        <Field size="sm" className="cursor-auto" label="Lúc hỏi">
          <TimeControls value={r.askAt} label="Lúc hỏi" what="lúc hỏi" onSet={(sec) => act.edit((s) => setAskAt(s, i, sec === "now" ? NOW.current : sec))} />
        </Field>
        <Field size="sm" className="cursor-auto" label="Lúc đáp">
          <TimeControls value={r.revealAt} label="Lúc đáp" what="lúc đáp" onSet={(sec) => act.edit((s) => setRevealAt(s, i, sec === "now" ? NOW.current : sec))} />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => act.play(r.askAt, end)}>
          ▶ Nghe câu này
        </Button>
        {guess ? (
          <Button variant="outline" size="sm" className="border-success text-success hover:bg-success-soft" onClick={() => act.edit((s) => confirm(s, i))}>
            ✓ Đúng rồi
          </Button>
        ) : null}
        {deleting ? (
          <span className="inline-flex items-center gap-2 font-semibold text-destructive">
            Xoá câu này?
            <Button variant="destructive" size="sm" onClick={() => act.drop(i)}>
              Xoá
            </Button>
            <Button variant="outline" size="sm" onClick={() => act.ask(null)}>
              Thôi
            </Button>
          </span>
        ) : (
          <Button variant="destructive-outline" size="sm" onClick={() => act.ask(i)}>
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

/** where the preview is when a "take the playhead" button is pressed (a row reads it when it acts, so it never redraws for it) */
const NOW = { current: 0 };

export const QuizReview: React.FC<ReviewProps<QuizScript>> = ({ script, onChange, problems, sec, seek, play, focus, marked }) => {
  const rounds = script.rounds;
  const [deleting, setDeleting] = useState<number | null>(null);
  // a round to scroll to and flash once it is drawn
  const [goto, setGoto] = useState<{ i: number } | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const lastSec = useRef(sec);
  const playing = useRef(false);
  // what the rows' handlers read when they act: the newest of what the page gave
  const live = useRef({ script, onChange, seek, play, deleting });
  useLayoutEffect(() => {
    live.current = { script, onChange, seek, play, deleting };
    NOW.current = sec;
  });

  // the rounds as they were when marked: an edit after keeps the round objects it does not touch
  // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per new mark, from the script it came with
  const marks = useMemo(() => new Set(marked?.lines.map((i) => rounds[i])), [marked]);
  // the round the preview is in (sec is cut down to a tenth: a seek to a round's start may read a little before it)
  const now = sec + 0.099;
  let active = -1;
  rounds.forEach((r, k) => {
    if (r.askAt <= now && now < roundEnd(script, k)) active = k;
  });
  // each round's problems
  const byRound = new Map<number, string[]>();
  for (const p of problems) if (p.line !== undefined) byRound.set(p.line, [...(byRound.get(p.line) ?? []), p.text]);
  const whole = problems.filter((p) => p.line === undefined);

  const show = (i: number) => setGoto({ i });
  const showRef = useRef(show);
  useLayoutEffect(() => {
    showRef.current = show;
  });

  const act = useMemo<Act>(() => {
    const edit = (next: QuizScript) => {
      setDeleting(null);
      live.current.onChange(next);
    };
    return {
      seek: (s) => live.current.seek(s),
      play: (from, to) => live.current.play(from, to),
      edit: (change) => edit(change(live.current.script)),
      ask: (i) => setDeleting(i),
      drop: (i) => edit(remove(live.current.script, i)),
    };
  }, []);
  const rowRef = useMemo(
    () => (i: number, el: HTMLDivElement | null) => {
      rows.current[i] = el;
    },
    [],
  );

  useEffect(() => {
    if (!goto) return;
    reveal(rows.current[goto.i], "center");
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
    if (playing.current && active >= 0) reveal(rows.current[active], "nearest");
  }, [active]);

  const pending = rounds.filter((r) => r.status === "guess").length;
  return (
    <div className="flex flex-col gap-3.5">
      {pending ? <p className="m-0 font-semibold text-destructive">Còn {pending} câu máy đoán, cần nghe lại và chỉnh giờ.</p> : null}
      {whole.length ? (
        <ul className="m-0 list-disc rounded-md bg-destructive-soft py-2 pr-3 pl-7 font-semibold text-destructive">
          {whole.map((p, k) => (
            <li key={k}>{p.text}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-2.5">
        {rounds.map((r, i) => (
          <Row
            key={i}
            r={r}
            i={i}
            end={roundEnd(script, i)}
            active={i === active}
            flash={flash === i}
            deleting={deleting === i}
            tag={marks.has(r) ? marked?.tag : undefined}
            problems={byRound.get(i) ?? NO_PROBLEMS}
            rowRef={rowRef}
            act={act}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-t border-border pt-3.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            act.edit(add);
            showRef.current(rounds.length);
          }}
        >
          Thêm câu
        </Button>
        <Field size="sm" className="cursor-auto" label="Lúc chào cuối">
          <TimeControls value={script.outroAt} label="Lúc chào cuối" what="lúc chào cuối" onSet={(s) => act.edit((x) => setOutroAt(x, s === "now" ? NOW.current : s))} />
        </Field>
      </div>
    </div>
  );
};
