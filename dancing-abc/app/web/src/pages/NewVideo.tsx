// Làm video mới: three steps on one page, each opening once the one before is done: the track
// (a new one from a music file, or one the project has), the letter sets, then the drafts.
import { useEffect, useRef, useState } from "react";
import type { DragEvent, ReactNode, RefObject } from "react";
import { api, ApiError, asProblem } from "../api";
import { KIND, loadFormats, loadSets, videoPath } from "../data";
import type { Format, ScriptChoice, SetChoice, VideoView } from "../data";
import { askToNotify } from "../notify";
import { Button, Confirm, Page, Problem } from "../ui";
import { ChoiceField } from "./VideoPage";

type Shown = { what: string; next: string; detail?: string };

const MUSIC = [".mp3", ".wav", ".m4a"];
const AUTO = "auto";

const extOf = (name: string) => (name.match(/\.[^.]*$/)?.[0] ?? "").toLowerCase();
const baseOf = (name: string) => name.replace(/\.[^.]*$/, "");
// A track's name is kept in latin letters: "Bài mới của tôi" -> "Bai moi cua toi".
const latin = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim();
// "my-format" -> "My Format": only shown when the project has several kinds of video
const nameOf = (id: string) => id.replace(/(^|-)(\w)/g, (_, dash: string, c: string) => (dash ? " " : "") + c.toUpperCase());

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
    <section className={`card step ${open ? "" : "step-closed"}`} aria-disabled={!open}>
      <div className="step-head">
        <span className={`step-n ${done ? "step-n-done" : ""}`} aria-hidden>
          {done ? "✓" : n}
        </span>
        <h2>{title}</h2>
      </div>
      {open ? <div className="step-body">{children}</div> : null}
    </section>
  );
}

type Upload = { file: File; path?: string; busy: boolean };

function NewTrack({
  upload,
  onFile,
  name,
  onName,
  lyrics,
  onLyrics,
  nameRef,
  problem,
}: {
  problem: Shown | null;
  upload: Upload | null;
  onFile: (f: File) => void;
  name: string;
  onName: (s: string) => void;
  lyrics: string;
  onLyrics: (s: string) => void;
  nameRef: RefObject<HTMLInputElement | null>;
}) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files[0];
    if (f) onFile(f);
  };
  return (
    <div className="new-track">
      <div
        className={`drop ${over ? "drop-over" : ""} ${upload?.path ? "drop-done" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        {upload ? (
          <div className="drop-file">
            <span className="drop-icon" aria-hidden>
              ♪
            </span>
            <div>
              <div className="drop-name">{upload.file.name}</div>
              <div className="hint">{upload.busy ? "Đang đưa file vào ứng dụng…" : `${sizeText(upload.file.size)}, đã nhận`}</div>
            </div>
            <Button className="drop-again" disabled={upload.busy} onClick={() => input.current?.click()}>
              Chọn file khác
            </Button>
          </div>
        ) : (
          <>
            <div className="drop-title">Kéo file nhạc thả vào đây</div>
            <div className="hint">hoặc</div>
            <Button kind="primary" onClick={() => input.current?.click()}>
              Chọn file nhạc
            </Button>
            <div className="hint drop-types">File .mp3, .wav hoặc .m4a</div>
          </>
        )}
        <input
          ref={input}
          type="file"
          accept={`${MUSIC.join(",")},audio/*`}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
      </div>
      {problem ? <Problem {...problem} /> : null}

      <label className="field">
        <span className="field-label">Tên bài</span>
        <input ref={nameRef} className="text" value={name} onChange={(e) => onName(e.target.value)} placeholder="Ví dụ: Bai hat ABC" />
        <span className="field-hint">Tên hiện trên bảng video. Dấu tiếng Việt sẽ được bỏ đi.</span>
      </label>

      <label className="field">
        <span className="field-label">Lời bài hát</span>
        <textarea className="text lyrics" value={lyrics} onChange={(e) => onLyrics(e.target.value)} rows={8} placeholder="Dán lời bài hát vào đây, mỗi câu một dòng." />
        <span className="field-hint">Có lời thì máy nghe đúng hơn. Lần đầu thêm bài, máy phải tải bộ nghe khoảng 590 MB nên sẽ lâu hơn.</span>
      </label>
    </div>
  );
}

function TrackList({ scripts, chosen, onChoose }: { scripts?: ScriptChoice[]; chosen: string | null; onChoose: (id: string) => void }) {
  if (!scripts) return <p className="hint">Đang đọc danh sách bài…</p>;
  if (!scripts.length) return <p className="hint">Dự án chưa có bài nào. Chọn "Bài mới" để thêm bài đầu tiên.</p>;
  return (
    <div className="tiles">
      {scripts.map((s) => (
        <button key={s.id} type="button" className="choice tile" aria-pressed={chosen === s.id} onClick={() => onChoose(s.id)}>
          <span className="choice-name">{s.title}</span>
        </button>
      ))}
    </div>
  );
}

function SetGrid({
  sets,
  chosen,
  onToggle,
  fresh,
}: {
  sets?: SetChoice[];
  chosen: Set<string>;
  onToggle: (id: string) => void;
  fresh: boolean;
}) {
  if (!sets) return <p className="hint">Đang đọc các bộ chữ…</p>;
  const ordered = [...sets].sort((a, b) => Number(b.suggested) - Number(a.suggested));
  return (
    <>
      <p className="hint">
        Chọn một hay nhiều bộ: mỗi bộ thành một video.
        {fresh ? " Bộ hợp với bài mới sẽ biết được sau khi máy nghe xong bài." : ""}
      </p>
      <div className="tiles">
        <button type="button" className="choice tile tile-auto" aria-pressed={chosen.has(AUTO)} onClick={() => onToggle(AUTO)}>
          <span className="choice-name">Để ứng dụng chọn</span>
          <span className="choice-sub">một bộ hợp với bài nhất</span>
        </button>
        {ordered.map((s) => (
          <button key={s.id} type="button" className="choice tile" aria-pressed={chosen.has(s.id)} onClick={() => onToggle(s.id)}>
            <span className="tile-top">
              <span className="choice-name">{s.title}</span>
              {s.suggested ? <span className="tag tag-good">hợp với bài</span> : null}
            </span>
            <span className="choice-sub">{KIND[s.kind] ?? ""}</span>
            {s.mismatches.length ? (
              <span className="tile-warn" title={s.mismatches.join("\n")}>
                hình khác lời ở: {mismatchText(s.mismatches)}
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
  const [lyrics, setLyrics] = useState("");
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
    if (!MUSIC.includes(extOf(file.name))) {
      setFileProblem({ what: `"${file.name}" không phải file nhạc.`, next: "Ứng dụng nhận file nhạc .mp3, .wav, .m4a." });
      return;
    }
    setUpload({ file, busy: true });
    setName(baseOf(file.name));
    try {
      const r = await api.upload<{ path: string }>(`/api/sources?name=${encodeURIComponent(file.name)}`, file);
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
        text: lyrics.trim() ? lyrics : undefined,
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

  return (
    <Page title="Làm video mới">
      {formats && formats.length > 1 ? (
        <div className="segmented format-pick" role="group" aria-label="Kiểu video">
          {formats.map((f) => (
            <button key={f.id} type="button" aria-pressed={f.id === formatId} onClick={() => setFormatId(f.id)}>
              {nameOf(f.id)}
            </button>
          ))}
        </div>
      ) : null}

      <Step n={1} title="Bài hát" open={Boolean(format)} done={pickedDone}>
        <div className="segmented" role="group" aria-label="Bài hát">
          {format?.prepare ? (
            <button type="button" aria-pressed={mode === "new"} onClick={() => setMode("new")}>
              Bài mới
            </button>
          ) : null}
          <button type="button" aria-pressed={mode === "old"} onClick={() => setMode("old")}>
            Bài đã có
          </button>
        </div>
        {mode === null ? <p className="hint step-ask">Thêm một bài hát mới từ file nhạc, hay làm thêm video cho một bài đã có?</p> : null}
        {mode === "new" ? (
          <NewTrack upload={upload} onFile={chooseFile} name={name} onName={setName} lyrics={lyrics} onLyrics={setLyrics} nameRef={nameRef} problem={fileProblem} />
        ) : null}
        {mode === "old" ? <TrackList scripts={scripts} chosen={script} onChoose={setScript} /> : null}
      </Step>

      <Step n={2} title="Bộ chữ" open={pickedDone} done={pickedDone && count > 0}>
        <SetGrid sets={sets} chosen={chosen} onToggle={toggle} fresh={mode === "new"} />
      </Step>

      <Step n={3} title="Bản nháp" open={pickedDone && count > 0} done={false}>
        {choiceDefs.map((d) => (
          <ChoiceField key={d.name} def={d} value={picked[d.name] ?? ""} onChange={(v) => setPicked((p) => ({ ...p, [d.name]: v }))} />
        ))}
        <p className="hint">
          {mode === "new" ? "Máy sẽ nghe bài, dò nhịp rồi làm " : "Máy sẽ làm "}
          {auto ? "bản nháp với bộ chữ hợp nhất" : `${count} bản nháp`}. Mỗi bản nháp mất vài phút; bạn có thể đóng trang này, việc vẫn chạy.
        </p>
        <Button kind="primary" busy={busy} onClick={() => make()}>
          Làm bản nháp
        </Button>
      </Step>

      {problem ? <Problem {...problem} /> : null}

      <Confirm open={exists} title={`Bài '${name.trim()}' đã có.`} yes="Nhập lại từ đầu" no="Đặt tên khác" onYes={() => make(true)} onNo={otherName}>
        <p style={{ margin: 0 }}>Nhập lại từ đầu (mất những gì đã sửa) hay đặt tên khác?</p>
      </Confirm>
    </Page>
  );
}
