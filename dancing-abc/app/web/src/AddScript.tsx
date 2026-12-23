// "Thêm bài hát mới" and "Nhập lại từ đầu": the file the format's prepare step takes, the script's name and the pasted
// text that goes along, sent as an import that makes the script and no video (POST /api/prepare with sets "none").
// Every word about the format (its file, its text box) comes from the format (data.ts Format).
import { useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent } from "react";
import { api, ApiError, asProblem } from "./api";
import { capital, orList, otherScripts } from "./data";
import type { Format, Job } from "./data";
import { ListenButton, useListen } from "./Listen";
import { askToNotify, sayQueued } from "./notify";
import { usedProblem } from "./sameName";
import { Confirm } from "./ui";
import { Button, cn, Field, Input, Problem, Textarea } from "@/ui";

type Shown = { what: string; next: string; detail?: string };
type Upload = { file: File; path?: string; busy: boolean };

const hintClass = "m-0 max-w-prose text-muted-foreground";

const extOf = (name: string) => (name.match(/\.[^.]*$/)?.[0] ?? "").toLowerCase();
const baseOf = (name: string) => name.replace(/\.[^.]*$/, "");
// A script's name is kept in latin letters: "Đàn gà của tôi" -> "Dan ga cua toi".
const latin = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim();

const sizeText = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB`;

// The form: a file to drop or choose, the name, the pasted text. `fixed` = the script is made again under its own id:
// its name is shown and cannot change.
export function AddScript({
  format,
  fixed,
  onDone,
  onCancel,
}: {
  format: Format;
  fixed?: { id: string; title: string };
  onDone: () => void;
  onCancel: () => void;
}) {
  const { words, prepare } = format;
  const [over, setOver] = useState(false);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [name, setName] = useState(fixed?.title ?? "");
  const [text, setText] = useState("");
  const [fileProblem, setFileProblem] = useState<Shown | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [exists, setExists] = useState(false);
  // the names already used turn the name red; the same id is asked about when it is sent
  const [others, setOthers] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    if (!fixed) otherScripts(format.id).then((names) => live && setOthers(names), () => {});
    return () => {
      live = false;
    };
  }, [format.id, fixed]);
  const input = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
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
  if (!prepare) return null;

  const chooseFile = async (f: File) => {
    setFileProblem(null);
    if (!prepare.source.accept.includes(extOf(f.name))) {
      setFileProblem({ what: `"${f.name}" không phải ${prepare.source.label}.`, next: `Ứng dụng nhận ${prepare.source.label} ${prepare.source.accept.join(", ")}.` });
      return;
    }
    setUpload({ file: f, busy: true });
    if (!fixed) setName(baseOf(f.name));
    try {
      const r = await api.upload<{ path: string }>(`/api/sources?format=${encodeURIComponent(format.id)}&name=${encodeURIComponent(f.name)}`, f);
      setUpload({ file: f, path: r.path, busy: false });
    } catch (e) {
      setUpload(null);
      setFileProblem(asProblem(e));
    }
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files[0];
    if (f) void chooseFile(f);
  };

  const send = async (force: boolean) => {
    if (!upload?.path) return;
    askToNotify();
    setExists(false);
    setBusy(true);
    setProblem(null);
    try {
      const { job } = await api.post<{ job: Job }>("/api/prepare", {
        format: format.id,
        source: upload.path,
        text: prepare.text && text.trim() ? text : undefined,
        id: fixed ? fixed.id : latin(name),
        force: force || Boolean(fixed),
        sets: "none",
        flags: {},
      });
      sayQueued([job.title]);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && (e.body as { exists?: unknown } | null)?.exists) setExists(true);
      else setProblem(asProblem(e));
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

  const ready = Boolean(upload?.path && name.trim());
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
            if (f) void chooseFile(f);
            e.target.value = "";
          }}
        />
        {listen.player}
      </div>
      {fileProblem ? <Problem {...fileProblem} /> : null}

      <Field label={`Tên ${words.short}`} hint={fixed ? `Tên ${words.short} giữ nguyên khi nhập lại.` : "Tên hiện trên bảng video. Dấu tiếng Việt sẽ được bỏ đi."} error={fixed ? undefined : usedProblem(others, latin(name), words.short)}>
        <Input
          ref={nameRef}
          value={name}
          disabled={Boolean(fixed)}
          onChange={(e) => setName(e.target.value)}
          placeholder={`Ví dụ: ${latin(capital(words.script))} ABC`}
        />
      </Field>

      {prepare.text ? (
        <Field label={prepare.text.label} hint={prepare.text.hint || undefined}>
          <Textarea className="field-sizing-fixed resize-y leading-[1.45]" value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder={prepare.text.placeholder} />
        </Field>
      ) : null}

      {problem ? <Problem {...problem} /> : null}
      <p className={hintClass}>
        Máy sẽ {prepare.steps}. Việc này mất vài phút; bạn có thể đóng trang này, việc vẫn chạy. Chưa có video nào được làm: khi xong, chọn {words.short} này ở trang "Làm video mới".
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Button busy={busy} disabled={!ready || upload?.busy} onClick={() => void send(false)}>
          {fixed ? `Nhập lại ${words.short}` : `Thêm ${words.short}`}
        </Button>
        <Button variant="outline" disabled={busy} onClick={onCancel}>
          Thôi
        </Button>
      </div>

      <Confirm open={exists} title={`${capital(words.short)} '${name.trim()}' đã có.`} yes="Nhập lại từ đầu" no="Đặt tên khác" onYes={() => void send(true)} onNo={otherName}>
        <p className="m-0">Nhập lại từ đầu sẽ mất những gì bạn đã sửa tay trong {words.short} này. Hay đặt tên khác?</p>
      </Confirm>
    </div>
  );
}
