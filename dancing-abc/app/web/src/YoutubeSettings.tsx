// The YouTube part of Cài đặt: the Google key file, then the sign-in of the channel's owner, then which channel this
// machine is connected to. What is going on comes from the server (useYoutubeConnection), so it is the same in every tab.
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Note, Section, Skeleton } from "@/ui";
import { api, asProblem } from "./api";
import { say } from "./notify";
import { Button, Confirm, Problem } from "./ui";
import { useYoutubeConnection } from "./youtube";
import type { YoutubeChannel } from "./youtube";

type Shown = { what: string; next: string; detail?: string };

// a key file is a few hundred bytes
const MAX_KEY = 100_000;

function Channel({ channel, children }: { channel: YoutubeChannel; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {/* a page, not a video: the browser's own image */}
      {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
      {channel.thumb ? <img src={channel.thumb} alt="" width={44} height={44} referrerPolicy="no-referrer" className="size-11 flex-none rounded-full bg-muted" /> : null}
      <div className="min-w-0">
        <div className="font-semibold [overflow-wrap:anywhere]">{channel.title}</div>
        {children ? <div className="text-sm text-muted-foreground">{children}</div> : null}
      </div>
    </div>
  );
}

export function YoutubeSettings() {
  const { data, error } = useYoutubeConnection();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [leaving, setLeaving] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  // every action's result comes back through the connection
  const act = async (name: string, call: () => Promise<unknown>) => {
    setBusy(name);
    setProblem(null);
    try {
      await call();
      return true;
    } catch (e) {
      setProblem(asProblem(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const ok = await act("client", async () => api.put("/api/youtube/client", { text: file.size > MAX_KEY ? "" : await file.text() }));
    if (ok) say("Đã lưu file khoá Google");
  };
  const login = (browser: boolean) => act(browser ? "browser" : "login", () => api.post("/api/youtube/login", { browser }));
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      say("Đã chép đường dẫn", { body: "Dán vào cửa sổ ẩn danh.", id: "youtube-link" });
    } catch {
      setProblem({ what: "Trình duyệt không cho chép.", next: "Bấm \"Mở ngay trong trình duyệt này\"." });
    }
  };
  const answer = (id: string, yes: boolean) =>
    act(yes ? "yes" : "no", async () => {
      await api.post("/api/youtube/confirm", { id, yes });
      if (yes) say("Đã nối kênh YouTube");
    });
  const disconnect = async () => {
    setLeaving(false);
    await act("disconnect", async () => {
      const r = await api.post<{ revoked: boolean }>("/api/youtube/disconnect");
      if (r.revoked) say("Đã ngắt kết nối với kênh");
      else setProblem({ what: "Máy này đã ngắt, nhưng chưa báo được cho Google.", next: "Chủ kênh có thể tự gỡ quyền ở trang Tài khoản Google, mục kết nối với bên thứ ba." });
    });
  };

  const pick = (label: string) => (
    <Button busy={busy === "client"} onClick={() => picker.current?.click()}>
      {label}
    </Button>
  );
  const signIn = (label: string, primary = true) => (
    <Button kind={primary ? "primary" : "plain"} busy={busy === "login"} onClick={() => void login(false)}>
      {label}
    </Button>
  );

  return (
    <Section title="YouTube">
      <p className="m-0 max-w-prose text-muted-foreground">
        Nối với kênh để đăng video từ ứng dụng. Phải là <strong>chủ kênh</strong> đăng nhập, một lần trên mỗi máy: người được mời quản lý kênh không nối được.
      </p>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="File khoá Google"
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          // the same file can be chosen again
          e.target.value = "";
        }}
      />
      {problem ? <Problem {...problem} /> : null}
      {data?.problem && !data.login && !problem ? <Problem {...data.problem} /> : null}
      {!data ? (
        error ? <Problem {...asProblem(error)} /> : <Skeleton className="h-11 w-56" />
      ) : data.confirm ? (
        <div className="flex flex-col gap-3 rounded-md bg-muted px-4 py-3.5">
          <div className="font-semibold">Đăng video vào kênh này?</div>
          <Channel channel={data.confirm.channel}>{data.confirm.replaces ? `Thay cho kênh đang nối: ${data.confirm.replaces}` : null}</Channel>
          <div className="flex flex-wrap gap-2.5">
            <Button kind="primary" busy={busy === "yes"} disabled={busy === "no"} onClick={() => void answer(data.confirm!.channel.id, true)}>
              Đúng kênh này
            </Button>
            <Button busy={busy === "no"} disabled={busy === "yes"} onClick={() => void answer(data.confirm!.channel.id, false)}>
              Không phải
            </Button>
          </div>
        </div>
      ) : data.login ? (
        <div className="flex flex-col gap-3 rounded-md bg-muted px-4 py-3.5">
          <div className="font-semibold">Đang chờ chủ kênh đăng nhập…</div>
          <ol className="m-0 list-decimal pl-5">
            <li>Mở một cửa sổ ẩn danh trên máy này, để tài khoản của chủ kênh không ở lại trong trình duyệt.</li>
            <li>Bấm Chép đường dẫn rồi dán vào cửa sổ đó.</li>
            <li>Chủ kênh tự đăng nhập, chọn đúng kênh và bấm đồng ý.</li>
          </ol>
          <div className="flex flex-wrap gap-2.5">
            <Button kind="primary" onClick={() => void copy(data.login!.url)}>
              Chép đường dẫn
            </Button>
            <Button busy={busy === "browser"} onClick={() => void login(true)}>
              Mở ngay trong trình duyệt này
            </Button>
            <Button busy={busy === "cancel"} onClick={() => void act("cancel", () => api.post("/api/youtube/login/cancel"))}>
              Thôi
            </Button>
          </div>
        </div>
      ) : data.state === "none" ? (
        <div className="flex flex-col items-start gap-2.5">
          {pick("Chọn file khoá Google")}
          <Note>Cách tạo file này: mục "Nối YouTube" trong dancing-abc/HUONG-DAN.md. File chỉ nằm trên máy này.</Note>
        </div>
      ) : data.state === "client" ? (
        <div className="flex flex-col items-start gap-2.5">
          <div className="flex flex-wrap gap-2.5">
            {signIn("Đăng nhập Google")}
            {pick("Chọn file khoá khác")}
          </div>
          <Note>Đã có file khoá. Còn chủ kênh đăng nhập là xong.</Note>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {data.state === "expired" ? <Problem what="Cần chủ kênh đăng nhập lại YouTube trên máy này." next="Những việc khác trong ứng dụng vẫn làm được bình thường." /> : null}
          {data.channel ? <Channel channel={data.channel}>{data.state === "connected" ? "Đã nối. Phần đăng video sẽ có ở bản sau." : "Lần đăng nhập trước đã hết hiệu lực"}</Channel> : null}
          <div className="flex flex-wrap gap-2.5">
            {signIn("Đăng nhập lại", data.state === "expired")}
            <Button kind="danger" busy={busy === "disconnect"} onClick={() => setLeaving(true)}>
              Ngắt kết nối
            </Button>
          </div>
        </div>
      )}
      <Confirm open={leaving} title="Ngắt kết nối với kênh YouTube?" yes="Ngắt kết nối" onYes={() => void disconnect()} onNo={() => setLeaving(false)}>
        <p className="m-0">Video trên kênh không bị đụng tới. Muốn nối lại thì chủ kênh phải đăng nhập lại trên máy này.</p>
      </Confirm>
    </Section>
  );
}
