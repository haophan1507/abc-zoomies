// Cài đặt → "Sổ các lần render": every successful render of every machine (da-render.jsonl, in git, app/server/renderlog.ts),
// newest first, as a table: when, kind, song, set, the options as chips in the format's own words, length, file.
// Filtered by song and by set; the file itself can be downloaded or shown in its folder. Only a record: nothing compared.
import { useMemo, useState } from "react";
import { Badge, buttonVariants, NativeSelect, Note, Section } from "@/ui";
import { api, asProblem } from "../api";
import { timeText } from "../data";
import { useLiveState } from "../live";
import { say } from "../notify";
import { Button, Problem } from "../ui";

type Chip = { key: string; name: string; value: string; text: string };
type Entry = {
  at: string;
  kind: "draft" | "final" | "compilation" | string;
  format?: string;
  script?: string;
  scriptTitle?: string;
  set?: string;
  setTitle?: string;
  options?: Record<string, unknown>;
  readable?: Chip[];
  file: string;
  seconds?: number;
  width?: number;
  height?: number;
  bytes?: number | null;
  renderSeconds?: number;
  commit?: string | null;
  exists: boolean;
};
type Log = { path: string; entries: Entry[]; keptAside: string | null };
type Shown = { what: string; next: string; detail?: string };

const PAGE = 100;
const KIND: Record<string, { text: string; variant: "secondary" | "success" | "accent" }> = {
  draft: { text: "Nháp", variant: "secondary" },
  final: { text: "Hoàn chỉnh", variant: "success" },
  compilation: { text: "Ghép", variant: "accent" },
};

const length = (s?: number) => (s === undefined ? "—" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
const mb = (n?: number | null) => (n ? `${(n / 1024 / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB` : null);
const baseName = (f: string) => f.split(/[\\/]/).pop() ?? f;

// the options as chips: the readable ones written with the entry, else the raw values
function chipsOf(e: Entry): string[] {
  if (e.readable?.length) return e.readable.map((c) => c.text);
  return Object.entries(e.options ?? {}).map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
}

export function RenderLog() {
  const { data, error } = useLiveState<Log>(() => api.get<Log>("/api/render-log"), { videos: "reload" });
  const [script, setScript] = useState("");
  const [set, setSet] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);

  const entries = useMemo(() => [...(data?.entries ?? [])].reverse(), [data]);
  const scripts = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of entries) if (e.script) m.set(e.script, e.scriptTitle || e.script);
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [entries]);
  const sets = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of entries) if (e.set) m.set(e.set, e.setTitle || e.set);
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [entries]);
  const picked = useMemo(() => entries.filter((e) => (!script || e.script === script) && (!set || e.set === set)), [entries, script, set]);

  const open = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await api.post("/api/render-log/reveal");
      say("Đã mở thư mục chứa sổ", { id: "reveal" });
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };

  const has = Boolean(data?.entries.length);
  return (
    <Section title="Sổ các lần render">
      <p className="m-0 text-muted-foreground">
        Mỗi lần render xong (bản nháp, bản hoàn chỉnh) máy ghi lại ở đây: bài, bộ chữ và mọi lựa chọn đã dùng, để xem lại mà không phải mở từng video. Sổ dùng chung cho mọi máy: render xong là tự gửi lên, máy khác bấm "Cập nhật ứng dụng" là thấy. Xoá một video thì các dòng của nó trong sổ cũng mất.
      </p>
      {error && !data ? <Problem {...asProblem(error)} /> : null}
      {data ? (
        <div className="flex flex-col gap-1">
          <div className="text-sm text-muted-foreground">File sổ trên máy:</div>
          <code className="rounded bg-muted px-2 py-1 text-sm break-all">{data.path}</code>
          <div className="mt-2 flex flex-wrap gap-3">
            {has ? (
              <a className={buttonVariants({ variant: "outline" })} href="/api/render-log/download" download="da-render.jsonl">
                Tải file sổ
              </a>
            ) : null}
            {has ? (
              <Button busy={busy} onClick={open}>
                Mở thư mục chứa file
              </Button>
            ) : null}
          </div>
          {data.keptAside ? <Note>Sổ cũ đọc không được nên đã được giữ lại thành file {data.keptAside} cạnh sổ mới.</Note> : null}
        </div>
      ) : null}
      {problem ? <Problem {...problem} /> : null}
      {data && !has ? <Note>Chưa có lần render nào được ghi. Sổ có mục đầu tiên khi một video render xong.</Note> : null}
      {has ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <NativeSelect
              aria-label="Lọc theo bài"
              value={script}
              onChange={(e) => {
                setScript(e.target.value);
                setShown(PAGE);
              }}
            >
              <option value="">Mọi bài</option>
              {scripts.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label="Lọc theo bộ chữ"
              value={set}
              onChange={(e) => {
                setSet(e.target.value);
                setShown(PAGE);
              }}
            >
              <option value="">Mọi bộ chữ</option>
              {sets.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </NativeSelect>
            <span className="text-sm text-muted-foreground">{picked.length} lần render</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Lúc</th>
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Loại</th>
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Bài</th>
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Bộ chữ</th>
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Lựa chọn</th>
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Độ dài</th>
                  <th className="py-2 font-semibold">File</th>
                </tr>
              </thead>
              <tbody>
                {picked.slice(0, shown).map((e, i) => {
                  const kind = KIND[e.kind] ?? { text: e.kind, variant: "secondary" as const };
                  const at = Date.parse(e.at);
                  return (
                    <tr key={`${e.at}-${i}`} className="border-b align-top last:border-b-0">
                      <td className="py-2 pr-3 whitespace-nowrap" title={e.at}>
                        {Number.isFinite(at) ? timeText(at).replace(/^lúc /, "") : e.at}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge variant={kind.variant}>{kind.text}</Badge>
                      </td>
                      <td className="py-2 pr-3">{e.scriptTitle || e.script || "—"}</td>
                      <td className="py-2 pr-3">{e.setTitle || e.set || "—"}</td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {chipsOf(e).map((c) => (
                            <span key={c} className="rounded-md bg-muted px-2 py-0.5 text-xs">
                              {c}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{length(e.seconds)}</td>
                      <td className="py-2">
                        <div className="break-all">{baseName(e.file)}</div>
                        <div className="text-xs text-muted-foreground">
                          {e.exists ? [e.width && e.height ? `${e.width}×${e.height}` : null, mb(e.bytes), e.renderSeconds !== undefined ? `render ${length(e.renderSeconds)}` : null].filter(Boolean).join(" · ") : "file không còn"}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {picked.length > shown ? (
            <div>
              <Button onClick={() => setShown((n) => n + PAGE)}>Xem thêm {Math.min(PAGE, picked.length - shown)} lần cũ hơn</Button>
            </div>
          ) : null}
        </>
      ) : null}
    </Section>
  );
}
