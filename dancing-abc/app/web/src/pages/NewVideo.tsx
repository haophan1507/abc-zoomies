// Làm video mới: three steps on one page, each opening once the one before is done: the track
// (a new one from the format's source file, or one the project has), the letter sets, then the drafts.
// Every word about the format (its scripts, its file, its text box) comes from the format (data.ts Format).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent, ReactNode, RefObject } from "react";
import { api, ApiError, asProblem } from "../api";
import { capital, clock, KIND, loadFormats, loadSets, orList, videoPath } from "../data";
import type { FlagDef, Format, FormatWords, ScriptChoice, SetChoice, VideoView } from "../data";
import { useTopic } from "../live";
import { askToNotify } from "../notify";
import { Confirm, Page } from "../ui";
import { setWhere } from "../where";
import { Badge, Button, Checkbox, ChoiceTile, ChoiceTileHint, ChoiceTileTitle, cn, Field, Input, Problem, Segment, Segmented, Textarea } from "@/ui";
import { FormatOptions, onePerVideo, sharedParts, shownFlags, type FlagValues } from "../FormatOptions";
import { MIX, MixPicker, withMixDefaults } from "../MixPicker";
import { useSuggestion } from "../useSuggestion";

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

// The sound's play/stop beside a choice: a small button, pressed while it plays.
function ListenButton({ on, name, onClick, className }: { on: boolean; name: string; onClick: () => void; className?: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("font-medium aria-pressed:border-primary aria-pressed:bg-accent", className)}
      aria-pressed={on}
      aria-label={`${on ? "Dừng" : "Nghe thử"}: ${name}`}
      onClick={onClick}
    >
      <span aria-hidden>{on ? "■" : "▶"}</span> {on ? "Dừng" : "Nghe thử"}
    </Button>
  );
}

// The tiles of a step: as many side by side as fit.
const tilesClass = "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3";
const hintClass = "m-0 max-w-prose text-muted-foreground";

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
    <section aria-disabled={!open} className={cn("rounded-lg border border-border px-6 py-5", open ? "bg-card" : "bg-transparent")}>
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "grid size-8 flex-none place-items-center rounded-md font-semibold",
            !open ? "bg-muted text-muted-foreground" : done ? "bg-success-soft text-success" : "bg-secondary text-foreground",
          )}
          aria-hidden
        >
          {done ? "✓" : n}
        </span>
        <h2 className={cn("m-0 text-lg leading-tight font-semibold", open ? "" : "text-muted-foreground")}>{title}</h2>
      </div>
      {open ? <div className="mt-4 flex flex-col gap-4 pl-11">{children}</div> : null}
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
          "flex flex-col items-center gap-2 rounded-lg border text-center",
          upload?.path ? "border-solid border-border bg-card px-5 py-4" : "border-dashed border-border-strong bg-muted px-6 py-8",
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
          <div className="flex w-full flex-wrap items-center gap-3 text-left">
            <span className="grid size-10 flex-none place-items-center rounded-md bg-secondary text-lg text-muted-foreground" aria-hidden>
              ♪
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold [overflow-wrap:anywhere]">{upload.file.name}</div>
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
            <div className="text-lg font-semibold">Kéo {prepare.source.label} thả vào đây</div>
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

      <Field label={`Tên ${words.short}`} hint="Tên hiện trên bảng video. Dấu tiếng Việt sẽ được bỏ đi.">
        <Input ref={nameRef} value={name} onChange={(e) => onName(e.target.value)} placeholder={`Ví dụ: ${latin(capital(words.script))} ABC`} />
      </Field>

      {prepare.text ? (
        <Field label={prepare.text.label} hint={prepare.text.hint || undefined}>
          <Textarea
            className="field-sizing-fixed resize-y leading-[1.45]"
            value={text}
            onChange={(e) => onText(e.target.value)}
            rows={8}
            placeholder={prepare.text.placeholder}
          />
        </Field>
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
          <ChoiceTile className={cn(s.listen && "pb-14")} pressed={chosen === s.id} onClick={() => onChoose(s.id)}>
            <ChoiceTileTitle>{s.title}</ChoiceTileTitle>
            {s.seconds ? <ChoiceTileHint>{clock(s.seconds)}</ChoiceTileHint> : null}
          </ChoiceTile>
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

// How the chosen script is made into a video (the format's options offered with it, FlagDef.at "script": a song's speed,
// singing it twice), how long its video lasts so, and that version to hear (made by the server the first time).
function ScriptWay({
  format,
  script,
  defs,
  values,
  onChange,
}: {
  format: Format;
  script: string | null;
  defs: FlagDef[];
  values: FlagValues;
  onChange: (next: FlagValues) => void;
}) {
  const listen = useListen();
  const [seconds, setSeconds] = useState<number | null>(null);
  const [making, setMaking] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  // only the options of this step change the script
  const own = Object.fromEntries(Object.entries(values).filter(([k]) => defs.some((d) => d.name === k)));
  const ownKey = JSON.stringify(own);
  const url = script ? `/api/scripts/${encodeURIComponent(format.id)}/${encodeURIComponent(script)}/variant` : null;
  const { stop } = listen;
  useEffect(() => {
    stop();
    setProblem(null);
    setSeconds(null);
    if (!url || ownKey === "{}") return;
    let live = true;
    api.post<{ seconds?: number }>(url, { flags: JSON.parse(ownKey), make: false }).then(
      (r) => live && setSeconds(r.seconds ?? null),
      (e: unknown) => live && setProblem(asProblem(e)),
    );
    return () => {
      live = false;
    };
  }, [url, ownKey, stop]);
  const hear = async () => {
    if (!url) return;
    if (listen.playing) return listen.stop();
    setMaking(true);
    setProblem(null);
    try {
      const r = await api.post<{ listen?: string; seconds?: number }>(url, { flags: own, make: true });
      if (r.listen) listen.toggle(ownKey, r.listen);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setMaking(false);
    }
  };
  if (!defs.length) return null;
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <FormatOptions defs={defs} values={values} onChange={onChange} />
      {script && ownKey !== "{}" ? (
        <div className="flex flex-wrap items-center gap-3">
          <ListenButton on={listen.playing === ownKey} name={`${format.words.short} theo lựa chọn này`} onClick={() => void hear()} />
          <span className={hintClass} aria-live="polite">
            {making ? "Đang làm bản nghe thử…" : seconds ? `Video dài khoảng ${clock(seconds)}.` : ""}
          </span>
        </div>
      ) : null}
      {problem ? <Problem {...problem} /> : null}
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
  children,
}: {
  words: FormatWords;
  sets?: SetChoice[];
  chosen: Set<string>;
  onToggle: (id: string) => void;
  fresh: boolean;
  children?: ReactNode;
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
        <ChoiceTile className="border-dashed" pressed={chosen.has(AUTO)} onClick={() => onToggle(AUTO)}>
          <ChoiceTileTitle>Để ứng dụng chọn</ChoiceTileTitle>
          <ChoiceTileHint>một bộ hợp với {words.short} nhất</ChoiceTileHint>
        </ChoiceTile>
        {ordered.map((s) => (
          <ChoiceTile key={s.id} pressed={chosen.has(s.id)} onClick={() => onToggle(s.id)}>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <ChoiceTileTitle>{s.title}</ChoiceTileTitle>
              {s.suggested ? <Badge variant="success">hợp với {words.short}</Badge> : null}
            </span>
            <ChoiceTileHint>{KIND[s.kind] ?? ""}</ChoiceTileHint>
            {s.mismatches.length ? (
              <span className="mt-1 line-clamp-3 text-xs leading-[1.35] text-destructive" title={s.mismatches.join("\n")}>
                hình khác {words.content} ở: {mismatchText(s.mismatches)}
              </span>
            ) : null}
          </ChoiceTile>
        ))}
      </div>
      {children}
    </>
  );
}

export function NewVideo({ format: askedFormat, script: askedScript }: { format?: string; script?: string }) {
  const [formats, setFormats] = useState<Format[]>();
  const [formatId, setFormatId] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "old" | null>("old");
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
  const [spread, setSpread] = useState(false);
  const [exists, setExists] = useState(false);
  // the options chosen in the drafts' step (FormatOptions); absent = the format's own default
  const [picked, setPicked] = useState<FlagValues>({});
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
  // the step opens on the songs there are; with none yet, on adding one
  useEffect(() => {
    if (scripts && scripts.length === 0 && format?.prepare) setMode((m) => (m === "old" ? "new" : m));
  }, [scripts, format]);
  const pickFormat = (id: string) => {
    if (id === formatId) return;
    setFormatId(id);
    setMode("old");
    setScript(null);
    setUpload(null);
    setName("");
    setText("");
    setPicked({});
    setFileProblem(null);
    setProblem(null);
  };
  // the options the drafts' step offers: the choices, and everything under "Tuỳ chỉnh" (not the other switches)
  const offered = shownFlags(format?.flags ?? []).filter((f) => !f.at && (f.valued || f.more));
  // the options offered with the script (how it is made into a video)
  const scriptDefs = shownFlags(format?.flags ?? []).filter((f) => f.at === "script");
  // the options offered with the sets: the mixed set's (MixPicker); the server keeps them only on a video of that set
  const setDefs = (format?.flags ?? []).filter((f) => f.at === "set");
  // the options sent with the videos: the values chosen, over `base` (the options a video has already)
  const withPicked = (base: FlagValues) => {
    const out = { ...base };
    for (const d of [...scriptDefs, ...setDefs, ...offered]) {
      if (picked[d.name] !== undefined) out[d.name] = picked[d.name];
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
    // the mixed set chosen: every set it can mix and a seed of its own, until changed
    if (id === MIX && !chosen.has(MIX) && sets) setPicked((p) => withMixDefaults(p, sets));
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
  // what applies to the options left at their default: the same for every set chosen, or nothing said
  const appliedSets = (sets ?? []).filter((s) => (auto ? s.suggested : chosen.has(s.id)));
  const applied = Object.fromEntries(
    Object.entries(appliedSets[0]?.applied ?? {}).filter(([k, v]) => appliedSets.every((s) => s.applied?.[k] === v)),
  );
  // a look not yet used with the one set chosen (none with several), until the user chooses by hand
  const suggestion = useSuggestion(formatId, mode === "old" ? script : null, pickedDone && appliedSets.length === 1 ? appliedSets[0].id : null, setPicked);
  // sets that disagree: "Tuỳ chỉnh" starts from the first set's default, and a quiet line says so
  const differ = Object.keys(appliedSets[0]?.applied ?? {}).filter((k) => !(k in applied));
  Object.assign(applied, differ.length ? appliedSets[0].applied : {});
  const differNote = differ.length
    ? `Các bộ chữ đã chọn không cùng mặc định ở: ${differ.map((k) => offered.find((f) => f.name === k)?.label ?? k).join(", ")}. "Tuỳ chỉnh" bắt đầu từ mặc định của bộ ${appliedSets[0].title}.`
    : "";

  // the step that is open and what is chosen so far, for a question asked from the Claude bubble (the hash has none)
  const step = !pickedDone ? "script" : count === 0 ? "set" : "draft";
  const chosenKey = [...chosen].sort().join(",");
  // a switch as what it does: "tắt" for one that turns something off, else "bật"
  const pickedKey = JSON.stringify(
    Object.entries(picked)
      .filter(([, v]) => v)
      .map(([k, v]) => [k, v === true ? (offered.find((d) => d.name === k)?.negated ? "tắt" : "bật") : v])
      .sort(),
  );
  useEffect(() => {
    const q = new URLSearchParams({ step });
    if (formatId) q.set("format", formatId);
    if (mode) q.set("mode", mode);
    if (mode === "old" && script) q.set("script", script);
    if (step !== "script" && chosenKey) q.set("set", chosenKey);
    // the options chosen in the drafts' step, as flag.<name>=<value>
    for (const [k, v] of JSON.parse(pickedKey) as [string, string][]) q.set(`flag.${k}`, v);
    setWhere(q.toString());
  }, [step, formatId, mode, script, chosenKey, pickedKey]);
  useEffect(() => () => setWhere(""), []);

  // "Mỗi video một kiểu khác nhau": the options that can be shared out (FlagDef.spread) and that the user left alone
  // here (parts chosen under "Tuỳ chỉnh" stay as chosen in every video, over the preset each video gets). Only for a track the project has: a new track's
  // drafts are one job with one list of options.
  const spreadDefs = offered.filter((d) => d.spread?.length && picked[d.name] === undefined);
  // the parts options whose `single` parts can hold several choices then, one a video (onePerVideo)
  const partDefs = offered.filter((d) => d.parts?.some((p) => p.single));
  const canSpread = mode === "old" && !auto && count > 1 && (spreadDefs.length > 0 || partDefs.length > 0);
  const sharing = canSpread && spread;
  // the options of the nth video: every part that takes one choice a video holds one
  const forVideo = (flags: FlagValues, nth: number) => {
    const out = { ...flags };
    for (const d of partDefs) if (typeof out[d.name] === "string") out[d.name] = onePerVideo(d, out[d.name] as string, sharing ? nth : 0);
    return out;
  };
  const sharedNow = partDefs.flatMap((d) => (typeof picked[d.name] === "string" ? sharedParts(d, picked[d.name] as string) : []));
  const spreadList = [...spreadDefs.map((d) => `${d.label} (${d.spread?.length} lựa chọn)`), ...(spread ? sharedNow.map((x) => `${x.label} (${x.count} kiểu đã chọn)`) : [])];
  // each option's values in an order drawn anew at every click: the videos take them in turn
  const drawSpread = () =>
    spreadDefs.map((d) => {
      const vs = [...(d.spread ?? [])];
      for (let i = vs.length - 1; i > 0; i--) {
        const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
        [vs[i], vs[j]] = [vs[j], vs[i]];
      }
      return { name: d.name, values: vs };
    });

  // A track the project has: the videos, then a draft of each.
  const makeOld = async () => {
    if (!format || !script || !sets) return;
    const chosenSets = auto ? [sets.find((s) => s.suggested)?.id ?? sets[0].id] : sets.filter((s) => chosen.has(s.id)).map((s) => s.id);
    const videos = await api.post<VideoView[]>("/api/videos", { format: format.id, script, sets: chosenSets, flags: forVideo(withPicked({}), 0) });
    const failed: Shown[] = [];
    const shared = sharing ? drawSpread() : [];
    let nth = 0;
    for (const v of videos) {
      if (v.job) continue;
      try {
        // a video that existed already keeps its options, but for the ones chosen here
        const flags = forVideo(withPicked(v.flags), nth);
        // and a value of its own for each option shared out
        for (const s of shared) flags[s.name] = s.values[nth % s.values.length];
        nth++;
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
      <div className="flex flex-col gap-5">
        {formats && formats.length > 1 ? (
          <Segmented label="Dạng video">
            {formats.map((f) => (
              <Segment key={f.id} pressed={f.id === formatId} onClick={() => pickFormat(f.id)}>
                {f.title}
              </Segment>
            ))}
          </Segmented>
        ) : null}

        <Step n={1} title={capital(words?.script ?? "")} open={Boolean(format)} done={pickedDone}>
          {words ? (
            <>
              {/* a format with no prepare step has only the scripts it has: nothing to choose between */}
              {prepare ? (
                <Segmented label={capital(words.script)}>
                  <Segment pressed={mode === "new"} onClick={() => setMode("new")}>
                    {capital(words.short)} mới
                  </Segment>
                  <Segment pressed={mode === "old"} onClick={() => setMode("old")}>
                    {capital(words.short)} đã có
                  </Segment>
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
              {format && (mode === "new" || (mode === "old" && script)) ? (
                <ScriptWay format={format} script={mode === "old" ? script : null} defs={scriptDefs} values={picked} onChange={setPicked} />
              ) : null}
            </>
          ) : null}
        </Step>

        <Step n={2} title="Bộ chữ" open={pickedDone} done={pickedDone && count > 0}>
          {words ? (
            <SetGrid words={words} sets={sets} chosen={chosen} onToggle={toggle} fresh={mode === "new"}>
              {sets && chosen.has(MIX) ? <MixPicker sets={sets} values={picked} onChange={setPicked} /> : null}
            </SetGrid>
          ) : null}
        </Step>

        <Step n={3} title="Bản nháp" open={pickedDone && count > 0} done={false}>
          <FormatOptions
            defs={offered}
            values={picked}
            applied={applied}
            switches={false}
            share={sharing}
            note={suggestion.why ?? undefined}
            onChange={(v) => {
              suggestion.byHand();
              setPicked(v);
            }}
          />
          {differNote ? <p className={hintClass}>{differNote}</p> : null}
          {canSpread ? (
            <div className="flex flex-col gap-1">
              <label className="flex cursor-pointer items-center gap-2 self-start">
                <Checkbox
                  checked={spread}
                  onCheckedChange={(c) => {
                    setSpread(c === true);
                    // unticked: a part that takes one choice a video goes back to one
                    if (c !== true) setPicked((p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "string" && partDefs.some((d) => d.name === k) ? onePerVideo(partDefs.find((d) => d.name === k)!, v, 0) : v])));
                  }}
                />
                <span className="font-semibold">Mỗi video một kiểu khác nhau</span>
              </label>
              <p className={hintClass}>
                {spreadList.length ? `Máy chia cho mỗi video một lựa chọn riêng ở: ${spreadList.join(", ")}. ` : ""}
                {partDefs.length ? `Tích ô này thì trong "Tuỳ chỉnh", ${partDefs.flatMap((d) => (d.parts ?? []).filter((p) => p.single).map((p) => p.label)).join(" và ")} chọn được nhiều kiểu, mỗi video lấy một kiểu. ` : ""}
                Nhiều video hơn số lựa chọn thì dùng lại từ đầu. Mục nào bạn
                tự chọn ở trên thì mọi video theo bạn chọn. Sau đó vẫn sửa được ở trang từng video.
              </p>
            </div>
          ) : null}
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
