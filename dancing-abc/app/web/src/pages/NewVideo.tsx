// Làm video mới: three steps on one page, each opening once the one before is done: the track
// (a new one from the format's source file, or one the project has), the letter sets, then the drafts.
// Every word about the format (its scripts, its file, its text box) comes from the format (data.ts Format).
import { cloneElement, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { DragEvent, ReactElement, ReactNode, RefObject } from "react";
import { api, ApiError, asProblem } from "../api";
import { capital, KIND, loadFormats, loadSets, orList, videoPath } from "../data";
import type { Format, FormatWords, ScriptChoice, SetChoice, VideoView } from "../data";
import { useTopic } from "../live";
import { askToNotify } from "../notify";
import { Confirm, Page } from "../ui";
import { Badge, Button, cn, Input, Label, Problem, Textarea } from "@/ui";
import { ChoiceField } from "./VideoPage";

type Shown = { what: string; next: string; detail?: string };

const AUTO = "auto";

const extOf = (name: string) => (name.match(/\.[^.]*$/)?.[0] ?? "").toLowerCase();
const baseOf = (name: string) => name.replace(/\.[^.]*$/, "");
// A track's name is kept in latin letters: "Đàn gà của tôi" -> "Dan ga cua toi".
const latin = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim();

// 95.4 -> "1:35"
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

// One sound at a time, heard before choosing: `player` is its element, `playing` the key of what plays.
// It stops when the component that holds it goes away (another branch, another format, another page).
function useListen() {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const stop = useCallback(() => {
    ref.current?.pause();
    setPlaying(null);
  }, []);
  useEffect(() => {
    const a = ref.current;
    return () => a?.pause();
  }, []);
  const toggle = (key: string, src: string) => {
    const a = ref.current;
    if (!a) return;
    if (playing === key) {
      stop();
      return;
    }
    a.src = src;
    setPlaying(key);
    // a sound that cannot play leaves the button as it was (unless another one was asked for since)
    a.play().catch(() => setPlaying((p) => (p === key && a.paused ? null : p)));
  };
  // a page of the app, not a video: the plain element is what plays here
  // eslint-disable-next-line @remotion/warn-native-media-tag
  const player = <audio ref={ref} preload="none" hidden onEnded={() => setPlaying(null)} />;
  return { player, playing, toggle, stop };
}

// The sound's play/stop beside a choice: a small pill, pressed while it plays.
function ListenButton({ on, name, onClick, className }: { on: boolean; name: string; onClick: () => void; className?: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("rounded-full font-medium aria-pressed:border-primary aria-pressed:bg-accent hover:border-primary", className)}
      aria-pressed={on}
      aria-label={`${on ? "Dừng" : "Nghe thử"}: ${name}`}
      onClick={onClick}
    >
      <span aria-hidden>{on ? "■" : "▶"}</span> {on ? "Dừng" : "Nghe thử"}
    </Button>
  );
}

// A few buttons side by side, one of them pressed (the kind of script, the format).
// Should move to src/ui: the board and the video page have the same group.
function Segmented({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex w-fit gap-1 rounded-[12px] bg-muted p-1", className)}>
      {children}
    </div>
  );
}

function SegmentedButton({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="min-h-10 cursor-pointer rounded-[9px] px-4.5 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/35 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-[0_1px_3px_rgba(42,40,51,0.12)]"
    >
      {children}
    </button>
  );
}

// One choice among tiles (a script, a letter set): pressed = chosen. Should move to src/ui: Settings has the same box.
const tileClass =
  "flex min-h-16 min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-md border-2 border-border bg-card px-4 py-3 text-left text-foreground outline-none hover:border-[#d8cfc2] focus-visible:ring-3 focus-visible:ring-ring/35 aria-pressed:border-primary aria-pressed:bg-accent";
const tileName = "font-bold";
const tileSub = "text-[15px] text-muted-foreground";
const tilesClass = "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3";
const hintClass = "m-0 text-muted-foreground";

// The kit's Field, with the hint as a line of text rather than a paragraph (the page's text stays as it was).
// Should move to src/ui: Field could take this as an option.
function TextField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, { id, "aria-describedby": hint ? `${id}-hint` : undefined })}
      {hint ? (
        <span id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

const sizeText = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB`;

// The format's message names each letter whose picture is not the word sung ("— A: …; B: …"):
// those letters, few enough to read; any other message as it is.
function mismatchText(messages: string[]): string {
  const letters = [...new Set(messages.flatMap((m) => [...m.matchAll(/(?:—|;)\s*([A-Z]):/g)].map((x) => x[1])))];
  if (!letters.length) return messages.join(" ");
  const SHOWN = 8;
  return letters.length > SHOWN ? `${letters.slice(0, SHOWN).join(", ")} và ${letters.length - SHOWN} chữ khác` : letters.join(", ");
}

function Step({ n, title, open, done, children }: { n: number; title: string; open: boolean; done: boolean; children: ReactNode }) {
  return (
    <section aria-disabled={!open} className={cn("rounded-lg border border-border px-7 py-6", open ? "bg-card shadow-card" : "bg-transparent")}>
      <div className="flex items-center gap-3.5">
        <span
          className={cn(
            "grid size-[34px] flex-none place-items-center rounded-full font-bold",
            !open ? "bg-muted text-muted-foreground" : done ? "bg-success text-white" : "bg-primary text-primary-foreground",
          )}
          aria-hidden
        >
          {done ? "✓" : n}
        </span>
        <h2 className={cn("m-0 text-[21px] leading-tight font-bold", open ? "" : "text-muted-foreground")}>{title}</h2>
      </div>
      {open ? <div className="mt-4.5 flex flex-col gap-4 pl-12">{children}</div> : null}
    </section>
  );
}

type Upload = { file: File; path?: string; busy: boolean };
type Prepare = NonNullable<Format["prepare"]>;

function NewTrack({
  words,
  prepare,
  upload,
  onFile,
  name,
  onName,
  text,
  onText,
  nameRef,
  problem,
}: {
  words: FormatWords;
  prepare: Prepare;
  problem: Shown | null;
  upload: Upload | null;
  onFile: (f: File) => void;
  name: string;
  onName: (s: string) => void;
  text: string;
  onText: (s: string) => void;
  nameRef: RefObject<HTMLInputElement | null>;
}) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listen = useListen();
  // the chosen file, heard from this computer before it is sent (a file that is not a sound has no button)
  const file = upload?.file;
  const local = useMemo(() => (file?.type.startsWith("audio/") ? URL.createObjectURL(file) : null), [file]);
  const { stop } = listen;
  useEffect(
    () => () => {
      stop();
      if (local) URL.revokeObjectURL(local);
    },
    [local, stop],
  );
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files[0];
    if (f) onFile(f);
  };
  return (
    <div className="flex flex-col gap-5">
      <div
        className={cn(
          "flex flex-col items-center gap-2 rounded-lg border-2 text-center",
          upload?.path ? "border-solid border-border bg-card px-5 py-4" : "border-dashed border-[#d8cfc2] bg-muted px-6 py-8",
          over && "border-dashed border-primary bg-accent",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        {upload ? (
          <div className="flex w-full flex-wrap items-center gap-3.5 text-left">
            <span className="grid size-11 flex-none place-items-center rounded-[12px] bg-accent text-[22px] text-primary" aria-hidden>
              ♪
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-bold [overflow-wrap:anywhere]">{upload.file.name}</div>
              <div className={hintClass} aria-live="polite">
                {upload.busy ? "Đang đưa file vào ứng dụng…" : `${sizeText(upload.file.size)}, đã nhận`}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              {local ? <ListenButton on={listen.playing === local} name={upload.file.name} onClick={() => listen.toggle(local, local)} /> : null}
              <Button variant="outline" disabled={upload.busy} onClick={() => input.current?.click()}>
                Chọn file khác
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="text-[19px] font-bold">Kéo {prepare.source.label} thả vào đây</div>
            <div className={hintClass}>hoặc</div>
            <Button onClick={() => input.current?.click()}>Chọn {prepare.source.label}</Button>
            <div className={cn(hintClass, "text-sm")}>File {orList(prepare.source.accept)}</div>
          </>
        )}
        <input
          ref={input}
          type="file"
          accept={prepare.source.accept.join(",")}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
        {listen.player}
      </div>
      {problem ? <Problem {...problem} /> : null}

      <TextField label={`Tên ${words.short}`} hint="Tên hiện trên bảng video. Dấu tiếng Việt sẽ được bỏ đi.">
        <Input ref={nameRef} value={name} onChange={(e) => onName(e.target.value)} placeholder={`Ví dụ: ${latin(capital(words.script))} ABC`} />
      </TextField>

      {prepare.text ? (
        <TextField label={prepare.text.label} hint={prepare.text.hint || undefined}>
          <Textarea
            className="field-sizing-fixed resize-y leading-[1.45]"
            value={text}
            onChange={(e) => onText(e.target.value)}
            rows={8}
            placeholder={prepare.text.placeholder}
          />
        </TextField>
      ) : null}
    </div>
  );
}

function TrackList({
  words,
  canAdd,
  scripts,
  chosen,
  onChoose,
}: {
  words: FormatWords;
  canAdd: boolean;
  scripts?: ScriptChoice[];
  chosen: string | null;
  onChoose: (id: string) => void;
}) {
  const { short } = words;
  const listen = useListen();
  if (!scripts) return <p className={hintClass}>Đang đọc danh sách {short}…</p>;
  if (!scripts.length) {
    return (
      <p className={hintClass}>
        Dự án chưa có {short} nào.{canAdd ? ` Chọn "${capital(short)} mới" để thêm ${short} đầu tiên.` : ""}
      </p>
    );
  }
  return (
    <div className={tilesClass}>
      {scripts.map((s) => (
        // a choice with a sound to hear before choosing it: the play button sits in the tile's corner
        <div key={s.id} className="relative grid min-w-0">
          <button type="button" className={cn(tileClass, s.listen && "pb-14")} aria-pressed={chosen === s.id} onClick={() => onChoose(s.id)}>
            <span className={tileName}>{s.title}</span>
            {s.seconds ? <span className={tileSub}>{clock(s.seconds)}</span> : null}
          </button>
          {s.listen ? (
            <ListenButton
              className="absolute right-2.5 bottom-2.5"
              on={listen.playing === s.id}
              name={s.title}
              onClick={() => s.listen && listen.toggle(s.id, s.listen)}
            />
          ) : null}
        </div>
      ))}
      {listen.player}
    </div>
  );
}

function SetGrid({
  words,
  sets,
  chosen,
  onToggle,
  fresh,
}: {
  words: FormatWords;
  sets?: SetChoice[];
  chosen: Set<string>;
  onToggle: (id: string) => void;
  fresh: boolean;
}) {
  if (!sets) return <p className={hintClass}>Đang đọc các bộ chữ…</p>;
  const ordered = [...sets].sort((a, b) => Number(b.suggested) - Number(a.suggested));
  return (
    <>
      <p className={hintClass}>
        Chọn một hay nhiều bộ: mỗi bộ thành một video.
        {fresh ? ` Bộ hợp với ${words.short} mới sẽ biết được sau khi ${words.machine} xong ${words.short}.` : ""}
      </p>
      <div className={tilesClass}>
        <button type="button" className={cn(tileClass, "border-dashed")} aria-pressed={chosen.has(AUTO)} onClick={() => onToggle(AUTO)}>
          <span className={tileName}>Để ứng dụng chọn</span>
          <span className={tileSub}>một bộ hợp với {words.short} nhất</span>
        </button>
        {ordered.map((s) => (
          <button key={s.id} type="button" className={tileClass} aria-pressed={chosen.has(s.id)} onClick={() => onToggle(s.id)}>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={tileName}>{s.title}</span>
              {s.suggested ? <Badge variant="success">hợp với {words.short}</Badge> : null}
            </span>
            <span className={tileSub}>{KIND[s.kind] ?? ""}</span>
            {s.mismatches.length ? (
              <span className="mt-1 line-clamp-3 text-[13px] leading-[1.35] text-destructive" title={s.mismatches.join("\n")}>
                hình khác {words.content} ở: {mismatchText(s.mismatches)}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </>
  );
}

export function NewVideo({ format: askedFormat, script: askedScript }: { format?: string; script?: string }) {
  const [formats, setFormats] = useState<Format[]>();
  const [formatId, setFormatId] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "old" | null>(askedScript ? "old" : null);
  const [scripts, setScripts] = useState<ScriptChoice[]>();
  const [script, setScript] = useState<string | null>(askedScript ?? null);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [sets, setSets] = useState<SetChoice[]>();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<Shown | null>(null);
  const [fileProblem, setFileProblem] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [exists, setExists] = useState(false);
  // the value chosen for each valued option with choices; "" or absent = the format's own default
  const [picked, setPicked] = useState<Record<string, string>>({});
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadFormats().then(
      (list) => {
        setFormats(list);
        setFormatId((list.find((f) => f.id === askedFormat) ?? list[0])?.id ?? null);
      },
      (e: unknown) => setProblem(asProblem(e)),
    );
  }, [askedFormat]);
  const format = formats?.find((f) => f.id === formatId);
  // a format with no prepare step only offers the scripts it has
  useEffect(() => {
    if (format && !format.prepare) setMode("old");
  }, [format]);
  const pickFormat = (id: string) => {
    if (id === formatId) return;
    setFormatId(id);
    setMode(null);
    setScript(null);
    setUpload(null);
    setName("");
    setText("");
    setPicked({});
    setFileProblem(null);
    setProblem(null);
  };
  const choiceDefs = format?.flags.filter((f) => f.valued && f.choices?.length) ?? [];
  // the options sent with the videos: the values chosen, over `base` (the options a video has already)
  const withPicked = (base: Record<string, string | boolean>) => {
    const out = { ...base };
    for (const d of choiceDefs) {
      if (picked[d.name]) out[d.name] = picked[d.name];
      else delete out[d.name];
    }
    return out;
  };

  useEffect(() => {
    if (!formatId) return;
    setScripts(undefined);
    api.get<ScriptChoice[]>(`/api/scripts?format=${encodeURIComponent(formatId)}`).then(setScripts, (e: unknown) => setProblem(asProblem(e)));
  }, [formatId]);
  // a script renamed or added elsewhere: the list as it is now, without emptying it first
  useTopic("videos", () => {
    if (formatId) api.get<ScriptChoice[]>(`/api/scripts?format=${encodeURIComponent(formatId)}`).then(setScripts, () => {});
  });

  const pickedDone = mode === "old" ? Boolean(script) : mode === "new" ? Boolean(upload?.path && name.trim()) : false;
  const setsFor = mode === "old" ? script : mode === "new" ? "" : null;

  useEffect(() => {
    if (!formatId || setsFor === null || (mode === "old" && !setsFor)) return;
    setSets(undefined);
    setChosen(new Set());
    loadSets(formatId, setsFor || undefined).then(setSets, (e: unknown) => setProblem(asProblem(e)));
  }, [formatId, mode, setsFor]);

  const chooseFile = async (file: File) => {
    setFileProblem(null);
    const source = format?.prepare?.source;
    if (!format || !source) return;
    if (!source.accept.includes(extOf(file.name))) {
      setFileProblem({ what: `"${file.name}" không phải ${source.label}.`, next: `Ứng dụng nhận ${source.label} ${source.accept.join(", ")}.` });
      return;
    }
    setUpload({ file, busy: true });
    setName(baseOf(file.name));
    try {
      const r = await api.upload<{ path: string }>(`/api/sources?format=${encodeURIComponent(format.id)}&name=${encodeURIComponent(file.name)}`, file);
      setUpload({ file, path: r.path, busy: false });
    } catch (e) {
      setUpload(null);
      setFileProblem(asProblem(e));
    }
  };

  const toggle = (id: string) => {
    setChosen((c) => {
      if (id === AUTO) return c.has(AUTO) ? new Set() : new Set([AUTO]);
      const n = new Set(c);
      n.delete(AUTO);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };
  const auto = chosen.has(AUTO);
  const count = auto ? 1 : chosen.size;

  // A track the project has: the videos, then a draft of each.
  const makeOld = async () => {
    if (!format || !script || !sets) return;
    const chosenSets = auto ? [sets.find((s) => s.suggested)?.id ?? sets[0].id] : sets.filter((s) => chosen.has(s.id)).map((s) => s.id);
    const videos = await api.post<VideoView[]>("/api/videos", { format: format.id, script, sets: chosenSets, flags: withPicked({}) });
    const failed: Shown[] = [];
    for (const v of videos) {
      if (v.job) continue;
      try {
        // a video that existed already keeps its options, but for the ones chosen here
        const flags = withPicked(v.flags);
        const same = Object.keys(flags).length === Object.keys(v.flags).length && Object.entries(flags).every(([k, x]) => v.flags[k] === x);
        if (!same) await api.put(`${videoPath(v.id)}/flags`, { flags });
        await api.post(`${videoPath(v.id)}/render`, { quality: "draft" });
      } catch (e) {
        const p = asProblem(e);
        failed.push({ ...p, what: `Bộ ${sets.find((s) => s.id === v.set)?.title ?? v.set}: ${p.what}` });
      }
    }
    if (failed.length) {
      setProblem({
        what: failed.map((f) => f.what).join(" "),
        next: `${failed[0].next} Các bộ khác đã vào hàng đợi.`,
        detail: failed.map((f) => f.detail).filter(Boolean).join("\n") || undefined,
      });
      return;
    }
    location.hash = "#/";
  };

  // A new track: the prepare step makes it and then the drafts, as one job.
  const makeNew = async (force: boolean) => {
    if (!format || !upload?.path) return;
    try {
      await api.post("/api/prepare", {
        format: format.id,
        source: upload.path,
        text: format.prepare?.text && text.trim() ? text : undefined,
        id: latin(name),
        force,
        sets: auto ? "auto" : sets?.filter((s) => chosen.has(s.id)).map((s) => s.id),
        flags: withPicked({}),
      });
      location.hash = "#/";
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && (e.body as { exists?: unknown } | null)?.exists) {
        setExists(true);
        return;
      }
      throw e;
    }
  };

  const make = async (force = false) => {
    askToNotify();
    setExists(false);
    setBusy(true);
    setProblem(null);
    try {
      await (mode === "new" ? makeNew(force) : makeOld());
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };

  const otherName = () => {
    setExists(false);
    // after the dialog has closed and given the focus back to the button that opened it
    setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 50);
  };

  const words = format?.words;
  const prepare = format?.prepare;
  return (
    <Page title="Làm video mới">
      <div data-ui className="flex flex-col gap-5">
        {formats && formats.length > 1 ? (
          <Segmented label="Dạng video">
            {formats.map((f) => (
              <SegmentedButton key={f.id} on={f.id === formatId} onClick={() => pickFormat(f.id)}>
                {f.title}
              </SegmentedButton>
            ))}
          </Segmented>
        ) : null}

        <Step n={1} title={capital(words?.script ?? "")} open={Boolean(format)} done={pickedDone}>
          {words ? (
            <>
              {/* a format with no prepare step has only the scripts it has: nothing to choose between */}
              {prepare ? (
                <Segmented label={capital(words.script)}>
                  <SegmentedButton on={mode === "new"} onClick={() => setMode("new")}>
                    {capital(words.short)} mới
                  </SegmentedButton>
                  <SegmentedButton on={mode === "old"} onClick={() => setMode("old")}>
                    {capital(words.short)} đã có
                  </SegmentedButton>
                </Segmented>
              ) : null}
              {mode === null && prepare ? (
                <p className={hintClass}>
                  Thêm một {words.script} mới từ {prepare.source.label}, hay làm thêm video cho một {words.short} đã có?
                </p>
              ) : null}
              {mode === "new" && prepare ? (
                <NewTrack
                  words={words}
                  prepare={prepare}
                  upload={upload}
                  onFile={chooseFile}
                  name={name}
                  onName={setName}
                  text={text}
                  onText={setText}
                  nameRef={nameRef}
                  problem={fileProblem}
                />
              ) : null}
              {mode === "old" ? <TrackList words={words} canAdd={Boolean(prepare)} scripts={scripts} chosen={script} onChoose={setScript} /> : null}
            </>
          ) : null}
        </Step>

        <Step n={2} title="Bộ chữ" open={pickedDone} done={pickedDone && count > 0}>
          {words ? <SetGrid words={words} sets={sets} chosen={chosen} onToggle={toggle} fresh={mode === "new"} /> : null}
        </Step>

        <Step n={3} title="Bản nháp" open={pickedDone && count > 0} done={false}>
          {choiceDefs.map((d) => (
            <ChoiceField
              key={d.name}
              def={d}
              short={words?.short ?? ""}
              value={picked[d.name] ?? ""}
              onChange={(v) => setPicked((p) => ({ ...p, [d.name]: v }))}
            />
          ))}
          <p className={hintClass}>
            {mode === "new" && prepare ? `Máy sẽ ${prepare.steps} rồi làm ` : "Máy sẽ làm "}
            {auto ? "bản nháp với bộ chữ hợp nhất" : `${count} bản nháp`}. Mỗi bản nháp mất vài phút; bạn có thể đóng trang này, việc vẫn chạy.
          </p>
          <Button className="self-start" busy={busy} onClick={() => make()}>
            Làm bản nháp
          </Button>
        </Step>

        {problem ? <Problem {...problem} /> : null}
      </div>

      <Confirm open={exists} title={`${capital(words?.short ?? "")} '${name.trim()}' đã có.`} yes="Nhập lại từ đầu" no="Đặt tên khác" onYes={() => make(true)} onNo={otherName}>
        <p className="m-0">Nhập lại từ đầu (mất những gì đã sửa) hay đặt tên khác?</p>
      </Confirm>
    </Page>
  );
}
