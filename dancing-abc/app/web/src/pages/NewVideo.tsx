// Làm video mới: three steps on one page, each opening once the one before is done: the script the project has
// (a new one is added on the page of scripts, scripts.tsx), the letter sets, then the drafts.
// Every word about the format (its scripts) comes from the format (data.ts Format).
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, asProblem } from "../api";
import { capital, clock, KIND, loadFormats, loadSets, useVideos, videoHash, videoPath } from "../data";
import type { FlagDef, Format, FormatWords, Job, ScriptChoice, SetChoice, VideoView } from "../data";
import { ListenButton, useListen } from "../Listen";
import { useTopic } from "../live";
import { askToNotify, say, sayQueued } from "../notify";
import { Page } from "../ui";
import { setWhere } from "../where";
import { Badge, Button, ChoiceTile, ChoiceTileHint, ChoiceTileTitle, cn, Problem, Segment, Segmented, TextLink } from "@/ui";
import { FormatOptions, hasShared, SharedSwitches, shownFlags, toggledIn, type FlagValues } from "../FormatOptions";
import { MIX, MixPicker, withMixDefaults } from "../MixPicker";
import { useSuggestion } from "../useSuggestion";

type Shown = { what: string; next: string; detail?: string };

const AUTO = "auto";

// The tiles of a step: as many side by side as fit.
const tilesClass = "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3";
const hintClass = "m-0 max-w-prose text-muted-foreground";

// The format's message names each letter whose picture is not the word sung ("— A: …; B: …"):
// those letters, few enough to read; any other message as it is.
function mismatchText(messages: string[]): string {
  const letters = [...new Set(messages.flatMap((m) => [...m.matchAll(/(?:—|;)\s*([A-Z]):/g)].map((x) => x[1])))];
  if (!letters.length) return messages.join(" ");
  const SHOWN = 8;
  return letters.length > SHOWN ? `${letters.slice(0, SHOWN).join(", ")} và ${letters.length - SHOWN} chữ khác` : letters.join(", ");
}

// badges = small counts beside the title (how many there are to choose from, how many are chosen)
function Step({ id, n, title, badges, open, done, children }: { id?: string; n: number; title: string; badges?: { text: string; strong?: boolean }[]; open: boolean; done: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-disabled={!open} className={cn("scroll-mt-20 rounded-lg border border-border px-6 py-5", open ? "bg-card" : "bg-transparent")}>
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
        {open
          ? badges?.map((b) => (
              <Badge key={b.text} variant={b.strong ? "default" : "muted"}>
                {b.text}
              </Badge>
            ))
          : null}
      </div>
      {open ? <div className="mt-4 flex flex-col gap-4 pl-11">{children}</div> : null}
    </section>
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
        Dự án chưa có {short} nào.
        {canAdd ? (
          <>
            {" "}
            <TextLink href="#/scripts">Thêm {words.script} mới</TextLink> để làm {short} đầu tiên.
          </>
        ) : null}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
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
      {canAdd ? (
        <p className={hintClass}>
          <TextLink href="#/scripts">Thêm {words.script} mới</TextLink>
        </p>
      ) : null}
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

// the sets' tiles are wider than the others': each carries a 16:9 picture
const setTilesClass = "grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3";

// The picture on top of a set's tile; a tile without one (the app's own choice, the mixed set) keeps a soft block of the
// same size when other tiles have pictures.
function SetPicture({ image }: { image?: string }) {
  const frame = "aspect-video w-full rounded-[6px] bg-muted object-cover";
  // a page, not a video: the browser's own image
  // eslint-disable-next-line @remotion/warn-native-media-tag
  return image ? <img src={`/${image}`} alt="" width={320} height={180} loading="lazy" className={frame} /> : <span aria-hidden className={frame} />;
}

function SetGrid({
  words,
  sets,
  chosen,
  made,
  onToggle,
  children,
}: {
  words: FormatWords;
  sets?: SetChoice[];
  chosen: Set<string>;
  // the sets that have a video of the script already, and the page of each: a link there, not to be chosen again
  made: Map<string, string>;
  onToggle: (id: string) => void;
  children?: ReactNode;
}) {
  if (!sets) return <p className={hintClass}>Đang đọc các bộ chữ…</p>;
  // the suggested set first, the sets that have a video already last
  const ordered = [...sets].sort((a, b) => Number(made.has(a.id)) - Number(made.has(b.id)) || Number(b.suggested) - Number(a.suggested));
  const suggestedMade = sets.some((s) => s.suggested && made.has(s.id));
  const pictures = sets.some((s) => s.image);
  return (
    <>
      <p className={hintClass}>
        Chọn một hay nhiều bộ: mỗi bộ thành một video.
        {made.size ? ` Bộ ghi "Đã có video" đã có video của ${words.short} này: bấm vào để mở video đó.` : ""}
      </p>
      <div className={setTilesClass}>
        <ChoiceTile className={cn("border-dashed", pictures && "gap-1.5 p-2")} pressed={chosen.has(AUTO)} disabled={suggestedMade} onClick={() => onToggle(AUTO)}>
          {pictures ? <SetPicture /> : null}
          <ChoiceTileTitle>Để ứng dụng chọn</ChoiceTileTitle>
          <ChoiceTileHint>{suggestedMade ? `bộ hợp với ${words.short} nhất đã có video` : `một bộ hợp với ${words.short} nhất`}</ChoiceTileHint>
        </ChoiceTile>
        {ordered.map((s) =>
          made.has(s.id) ? (
            <a
              key={s.id}
              href={made.get(s.id)}
              className={cn(
                "flex min-w-0 flex-col items-start gap-0.5 rounded-md border border-border bg-muted px-4 py-3 text-foreground no-underline outline-none hover:border-border-strong focus-visible:ring-3 focus-visible:ring-ring/35",
                pictures && "gap-1.5 p-2",
              )}
            >
              {pictures ? <SetPicture image={s.image} /> : null}
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <ChoiceTileTitle>{s.title}</ChoiceTileTitle>
                <Badge variant="muted">Đã có video</Badge>
              </span>
              <ChoiceTileHint>Mở video này →</ChoiceTileHint>
            </a>
          ) : (
            <ChoiceTile key={s.id} className={cn(pictures && "gap-1.5 p-2")} pressed={chosen.has(s.id)} onClick={() => onToggle(s.id)}>
              {pictures ? <SetPicture image={s.image} /> : null}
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
          ),
        )}
      </div>
      {children}
    </>
  );
}

export function NewVideo({ format: askedFormat, script: askedScript }: { format?: string; script?: string }) {
  const [formats, setFormats] = useState<Format[]>();
  const [formatId, setFormatId] = useState<string | null>(null);
  const [scripts, setScripts] = useState<ScriptChoice[]>();
  const [script, setScript] = useState<string | null>(askedScript ?? null);
  const [sets, setSets] = useState<SetChoice[]>();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  // the options chosen in the drafts' step (FormatOptions); absent = the format's own default
  const [picked, setPicked] = useState<FlagValues>({});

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
  const pickFormat = (id: string) => {
    if (id === formatId) return;
    setFormatId(id);
    setScript(null);
    setPicked({});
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
      // several sets: the drafts' step offers only its switches, and what else was chosen there before does not count
      if (picked[d.name] !== undefined && !(many && d.valued && offered.includes(d))) out[d.name] = picked[d.name];
      else delete out[d.name];
    }
    return out;
  };

  useEffect(() => {
    if (!formatId) return;
    setScripts(undefined);
    api.get<ScriptChoice[]>(`/api/scripts?format=${encodeURIComponent(formatId)}`).then(setScripts, (e: unknown) => setProblem(asProblem(e)));
  }, [formatId]);
  // a script renamed, added or deleted elsewhere: the list as it is now, without emptying it first
  useTopic("videos", () => {
    if (formatId) api.get<ScriptChoice[]>(`/api/scripts?format=${encodeURIComponent(formatId)}`).then(setScripts, () => {});
  });

  const pickedDone = Boolean(script);

  useEffect(() => {
    if (!formatId || !script) return;
    setSets(undefined);
    setChosen(new Set());
    loadSets(formatId, script).then(setSets, (e: unknown) => setProblem(asProblem(e)));
  }, [formatId, script]);

  // the sets that have a video of the script chosen (one video a script and a set): not made a second time from here
  const videos = useVideos();
  const madeKey = (videos.data ?? [])
    .filter((v) => v.format === formatId && v.script === script)
    .map((v) => v.set)
    .sort()
    .join(",");
  const made = useMemo(() => new Map(madeKey ? madeKey.split(",").map((set) => [set, videoHash(`${formatId}/${script}/${set}`)] as const) : []), [madeKey, formatId, script]);
  // a set chosen before its video was known (or made meanwhile) is let go
  useEffect(() => {
    const suggestedMade = (sets ?? []).some((s) => s.suggested && made.has(s.id));
    setChosen((c) => ([...c].some((id) => made.has(id) || (id === AUTO && suggestedMade)) ? new Set([...c].filter((id) => !made.has(id) && !(id === AUTO && suggestedMade))) : c));
  }, [made, sets]);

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
  // several sets: each video gets a look of its own, and the drafts' step offers only the switches, for all of them
  const many = !auto && count > 1;
  // what applies to the options left at their default: the same for every set chosen, or nothing said
  const appliedSets = (sets ?? []).filter((s) => (auto ? s.suggested : chosen.has(s.id)));
  const applied = Object.fromEntries(
    Object.entries(appliedSets[0]?.applied ?? {}).filter(([k, v]) => appliedSets.every((s) => s.applied?.[k] === v)),
  );
  // a look not yet used with the one set chosen (none with several), until the user chooses by hand
  const suggestion = useSuggestion(formatId, script, pickedDone && appliedSets.length === 1 ? appliedSets[0].id : null, setPicked);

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
    if (script) q.set("script", script);
    if (step !== "script" && chosenKey) q.set("set", chosenKey);
    // the options chosen in the drafts' step, as flag.<name>=<value>
    for (const [k, v] of JSON.parse(pickedKey) as [string, string][]) q.set(`flag.${k}`, v);
    setWhere(q.toString());
  }, [step, formatId, script, chosenKey, pickedKey]);
  useEffect(() => () => setWhere(""), []);

  // Several sets chosen: each video gets a look of its own. The options that can be shared out (FlagDef.spread) are, and
  // the drafts' step offers only the switches then, the same for every video (a video's page still offers all).
  const spreadDefs = offered.filter((d) => d.spread?.length);
  // and the parts of a parts option that are shared out (FlagPart.spread): each video takes that many of the part's choices
  // a part that is also a switch is not left to chance there: ticked, every video has it and the part is not shared out;
  // not ticked, no video gets it
  const spreadParts = offered.flatMap((d) =>
    (d.parts ?? [])
      .filter((p) => p.spread && !toggledIn(d, p, picked))
      .map((p) => ({ d, p: p.toggle ? { ...p, choices: p.choices.filter((c) => !p.toggle?.on.includes(c.value)) } : p })),
  );
  const fixedParts = offered.flatMap((d) => (d.parts ?? []).filter((p) => p.toggle && toggledIn(d, p, picked)).map((p) => ({ name: d.name, text: `${p.key}:${p.toggle?.on.join("+")}` })));
  const shuffled = (list: string[]) => {
    const vs = [...list];
    for (let i = vs.length - 1; i > 0; i--) {
      const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
      [vs[i], vs[j]] = [vs[j], vs[i]];
    }
    return vs;
  };
  // every list in an order drawn anew at every click: the videos take from them in turn, starting again when one runs out.
  // Returns what the nth video gets, by option name.
  const drawSpread = () => {
    const whole = spreadDefs.map((d) => ({ name: d.name, values: shuffled(d.spread ?? []) }));
    const parts = spreadParts.map(({ d, p }) => ({ name: d.name, key: p.key, take: Math.min(p.spread ?? 1, p.choices.length), values: shuffled(p.choices.map((c) => c.value)) }));
    return (nth: number): FlagValues => {
      const out: FlagValues = {};
      for (const w of whole) out[w.name] = w.values[nth % w.values.length];
      for (const name of new Set([...parts, ...fixedParts].map((x) => x.name))) {
        const drawn = parts.filter((x) => x.name === name).map((x) => `${x.key}:${Array.from({ length: x.take }, (_, k) => x.values[(nth * x.take + k) % x.values.length]).join("+")}`);
        out[name] = [...fixedParts.filter((x) => x.name === name).map((x) => x.text), ...drawn].join(",");
      }
      return out;
    };
  };

  // The videos of the script, then a draft of each.
  const makeOld = async () => {
    if (!format || !script || !sets) return;
    const chosenSets = auto ? [sets.find((s) => s.suggested)?.id ?? sets[0].id] : sets.filter((s) => chosen.has(s.id)).map((s) => s.id);
    const videos = await api.post<VideoView[]>("/api/videos", { format: format.id, script, sets: chosenSets, flags: withPicked({}) });
    const failed: Shown[] = [];
    const queued: string[] = [];
    const shared = many ? drawSpread() : null;
    let nth = 0;
    for (const v of videos) {
      if (v.job) continue;
      try {
        // a video that existed already keeps its options, but for the ones chosen here
        const flags = withPicked(v.flags);
        // and a value of its own for each option shared out
        if (shared) Object.assign(flags, shared(nth));
        nth++;
        const same = Object.keys(flags).length === Object.keys(v.flags).length && Object.entries(flags).every(([k, x]) => v.flags[k] === x);
        if (!same) await api.put(`${videoPath(v.id)}/flags`, { flags });
        queued.push((await api.post<Job>(`${videoPath(v.id)}/render`, { quality: "draft" })).title);
      } catch (e) {
        const p = asProblem(e);
        failed.push({ ...p, what: `Bộ ${sets.find((s) => s.id === v.set)?.title ?? v.set}: ${p.what}` });
      }
    }
    sayQueued(queued);
    if (!queued.length && !failed.length) say("Video này đang được làm rồi", { hash: "#/queue", label: "Xem hàng đợi" });
    if (failed.length) {
      setProblem({
        what: failed.map((f) => f.what).join(" "),
        next: queued.length ? `${failed[0].next} Các bộ khác đã vào hàng đợi.` : failed[0].next,
        detail: failed.map((f) => f.detail).filter(Boolean).join("\n") || undefined,
      });
      return;
    }
    location.hash = "#/";
  };

  const make = async () => {
    askToNotify();
    setBusy(true);
    setProblem(null);
    try {
      await makeOld();
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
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

        <Step n={1} title={capital(words?.script ?? "")} badges={scripts && words ? [{ text: `${scripts.length} ${words.short}` }] : undefined} open={Boolean(format)} done={pickedDone}>
          {words ? (
            <>
              <TrackList words={words} canAdd={Boolean(prepare)} scripts={scripts} chosen={script} onChoose={setScript} />
              {format && script ? <ScriptWay format={format} script={script} defs={scriptDefs} values={picked} onChange={setPicked} /> : null}
            </>
          ) : null}
        </Step>

        <Step
          n={2}
          title="Bộ chữ"
          badges={
            sets
              ? [
                  { text: `${sets.filter((s) => s.id !== MIX).length} bộ` },
                  ...(made.size ? [{ text: `${made.size} đã có video` }] : []),
                  ...(!auto && count > 0 ? [{ text: `đã chọn ${count}`, strong: true }] : []),
                ]
              : undefined
          }
          open={pickedDone}
          done={pickedDone && count > 0}
        >
          {words ? (
            <SetGrid words={words} sets={sets} chosen={chosen} made={made} onToggle={toggle}>
              {sets && chosen.has(MIX) ? <MixPicker sets={sets} values={picked} onChange={setPicked} /> : null}
            </SetGrid>
          ) : null}
        </Step>

        <Step id="new-video-draft" n={3} title="Bản nháp" open={pickedDone && count > 0} done={false}>
          {many ? (
            <>
              {hasShared(offered) ? (
                <div className="flex flex-col gap-1.5">
                  <h3 className="m-0 font-semibold">Chung cho cả {count} video</h3>
                  <SharedSwitches several defs={offered} values={picked} applied={applied} onChange={setPicked} />
                </div>
              ) : null}
              <p className="m-0">
                {hasShared(offered) ? "Phần còn lại máy" : "Máy"} tự chia cho mỗi video một kiểu riêng ở từng phần, để các video không giống nhau:{" "}
                {[...spreadParts.map(({ p }) => `${p.label} (${(p.spread ?? 1) > 1 ? `${p.spread} trong ${p.choices.length} kiểu` : `${p.choices.length} kiểu`})`), ...spreadDefs.map((d) => `${d.label} (${d.spread?.length} lựa chọn)`)].join(", ")}. Muốn tự chọn thì
                sửa ở trang từng video sau khi làm, hoặc chỉ chọn một bộ chữ.
              </p>
            </>
          ) : (
            <FormatOptions
              defs={offered}
              values={picked}
              applied={applied}
              switches={false}
              note={suggestion.why ?? undefined}
              onChange={(v) => {
                suggestion.byHand();
                setPicked(v);
              }}
            />
          )}
          <p className={hintClass}>
            Máy sẽ làm{" "}
            {auto ? "bản nháp với bộ chữ hợp nhất" : `${count} bản nháp`}. Mỗi bản nháp mất vài phút; bạn có thể đóng trang này, việc vẫn chạy.
          </p>
        </Step>

        {/* always in view: what is chosen so far, and the button that makes it (clear of the Claude bubble) */}
        <div className="sticky bottom-4 z-5 flex flex-col gap-3">
          {problem ? <Problem {...problem} /> : null}
          {words ? (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-5 py-3 shadow-dialog max-[1280px]:mr-14">
              <span className="min-w-0 flex-1" aria-live="polite">
                {!script ? (
                  <span className="text-muted-foreground">Chọn một {words.short} để bắt đầu.</span>
                ) : (
                  <>
                    <strong>{scripts?.find((s) => s.id === script)?.title ?? script}</strong>
                    <span className="text-muted-foreground"> · {count === 0 ? "chọn ít nhất một bộ chữ" : auto ? "bộ chữ hợp nhất" : many ? `${count} bộ chữ` : `bộ ${appliedSets[0]?.title ?? ""}`}</span>
                  </>
                )}
              </span>
              {step === "draft" && (many ? hasShared(offered) : offered.length > 0) ? (
                <Button variant="outline" onClick={() => document.getElementById("new-video-draft")?.scrollIntoView({ behavior: "smooth" })}>
                  Chỉnh kiểu video
                </Button>
              ) : null}
              <Button busy={busy} disabled={step !== "draft"} onClick={() => void make()}>
                {many ? `Làm ${count} bản nháp` : "Làm bản nháp"}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

    </Page>
  );
}
