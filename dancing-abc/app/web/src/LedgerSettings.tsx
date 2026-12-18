// Cài đặt → "Sổ video chung": this machine's name in the book, and the Google Sheet it is connected to. The first machine
// makes the script for the Sheet (copied here, pasted in Apps Script); every machine then takes the web app's address.
import { useState } from "react";
import { buttonVariants, Field, Input, Note, Section, Skeleton, TextLink } from "@/ui";
import { api, asProblem } from "./api";
import { timeText } from "./data";
import { useLedger } from "./ledger";
import { say } from "./notify";
import { Button, Confirm, Problem } from "./ui";

type Shown = { what: string; next: string; detail?: string };

export function LedgerSettings() {
  const { data, error } = useLedger();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [sheet, setSheet] = useState("");
  const [url, setUrl] = useState("");
  const [leaving, setLeaving] = useState(false);

  const act = async (what: string, call: () => Promise<void>) => {
    setBusy(what);
    setProblem(null);
    try {
      await call();
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(null);
    }
  };
  const copy = () =>
    act("copy", async () => {
      const { code } = await api.post<{ code: string }>("/api/ledger/code", { sheet: sheet.trim() || data?.sheetUrl });
      await navigator.clipboard.writeText(code);
      say("Đã chép đoạn mã", { body: "Dán vào trang Apps Script." });
    });
  const connect = () =>
    act("connect", async () => {
      await api.post("/api/ledger/connect", { url });
      setUrl("");
      say("Đã nối với sổ chung", { hash: "#/ledger", label: "Mở sổ" });
    });

  // how the script is put in place: the first time, and again when the app has a newer one
  const script = (
    <ol className="m-0 flex list-decimal flex-col gap-2 pl-5">
      <li>
        {data?.sheetUrl ? null : (
          <Field label="Link Google Sheet" hint="Sheet đã chia sẻ: Bất kỳ ai có đường liên kết, Người chỉnh sửa." className="mb-2 max-w-xl">
            <Input value={sheet} onChange={(e) => setSheet(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" />
          </Field>
        )}
        <Button busy={busy === "copy"} disabled={!sheet.trim() && !data?.sheetUrl} onClick={() => void copy()}>
          Chép đoạn mã
        </Button>
      </li>
      <li>
        Mở{" "}
        <TextLink href="https://script.new" target="_blank" rel="noreferrer">
          script.new
        </TextLink>
        , xoá hết chữ có sẵn, dán đoạn mã vào rồi bấm lưu.
      </li>
      <li>
        Bấm <strong>Triển khai</strong> (Deploy) → <strong>Tuỳ chọn triển khai mới</strong> (New deployment), chọn loại <strong>Ứng dụng web</strong> (Web app).
      </li>
      <li>
        Ô <strong>Thực thi bằng</strong> (Execute as) chọn <strong>Tôi</strong> (Me); ô <strong>Người có quyền truy cập</strong> (Who has access) chọn <strong>Bất kỳ ai</strong> (Anyone). Bấm Triển khai và cho phép khi Google hỏi.
      </li>
      <li>Chép đường dẫn ứng dụng web (kết thúc bằng /exec), dán vào ô bên dưới.</li>
    </ol>
  );
  const address = (
    <form
      className="flex max-w-xl flex-col items-start gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        void connect();
      }}
    >
      <Field label="Đường dẫn ứng dụng web" hint="Ai có đường dẫn này cũng ghi được vào sổ: chỉ dán vào các máy làm video." className="w-full">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" autoComplete="off" />
      </Field>
      <Button kind="primary" type="submit" busy={busy === "connect"} disabled={!url.trim()}>
        Nối với sổ chung
      </Button>
    </form>
  );

  return (
    <Section title="Sổ video chung">
      <p className="m-0 max-w-prose text-muted-foreground">
        Mọi máy ghi vào cùng một Google Sheet: video nào đã làm, file ở máy nào, đã đăng YouTube chưa. File video vẫn ở từng máy. Không máy nào phải đăng nhập Google.
      </p>
      {problem ? <Problem {...problem} /> : data?.problem ? <Problem {...data.problem} /> : null}
      {!data ? (
        error ? <Problem {...asProblem(error)} /> : <Skeleton className="h-11 w-56" />
      ) : (
        <>
          <form
            className="flex flex-wrap items-end gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              void act("name", async () => {
                await api.put("/api/ledger/name", { name });
                setName(null);
                say("Đã lưu tên máy");
              });
            }}
          >
            <Field label="Tên máy này trong sổ">
              <Input value={name ?? data.name} maxLength={30} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Button type="submit" busy={busy === "name"} disabled={name === null || name.trim() === data.name}>
              Lưu tên
            </Button>
          </form>
          {data.connected ? (
            <>
              <div className="flex flex-wrap gap-2.5">
                {data.sheetUrl ? (
                  <a className={buttonVariants({ variant: "outline" })} href={data.sheetUrl} target="_blank" rel="noreferrer">
                    Mở Google Sheet
                  </a>
                ) : null}
                <Button kind="danger" onClick={() => setLeaving(true)}>
                  Ngắt khỏi sổ chung
                </Button>
              </div>
              {data.syncedAt ? <Note>Đồng bộ lần cuối {timeText(data.syncedAt)}.</Note> : null}
              {data.oldCode ? (
                <div className="flex flex-col gap-3 rounded-md bg-muted px-4 py-3.5">
                  <div className="font-semibold">Đoạn mã của sổ đã cũ, cần thay bằng bản mới</div>
                  {script}
                  {address}
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="font-semibold">Máy thứ hai trở đi: chỉ cần dán đường dẫn</div>
              {address}
              <div className="mt-2 font-semibold">Máy đầu tiên: tạo đường dẫn đó, làm một lần</div>
              {script}
            </>
          )}
        </>
      )}
      <Confirm
        open={leaving}
        title="Ngắt máy này khỏi sổ chung?"
        yes="Ngắt"
        onYes={() => {
          setLeaving(false);
          void act("leave", async () => void (await api.del("/api/ledger")));
        }}
        onNo={() => setLeaving(false)}
      >
        <p className="m-0">Sổ trên Google Sheet và các máy khác không bị đụng tới. Muốn nối lại thì dán lại đường dẫn ứng dụng web.</p>
      </Confirm>
    </Section>
  );
}
