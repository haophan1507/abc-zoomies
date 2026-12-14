// Hỏi Claude: questions about the project, answered in plain words as Claude writes them. Claude only reads (the
// server asks it in the queue's "claude" lane, one question at a time); nothing goes to it before the user sends.
// Left the chats, newest first; right the open one, or a new one with a few questions to start from.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ArrowDownIcon, Loader2Icon, MenuIcon, PencilIcon, Trash2Icon, XIcon } from "lucide-react";
import {
  Badge,
  Button as KitButton,
  Card,
  cn,
  Input,
  RichText,
  Skeleton,
  Textarea,
} from "@/ui";
import { api, ApiError, asProblem } from "../api";
import { chatHash, chatPath, isTurnActive, timeText, useChat, useChats, useClaude } from "../data";
import type { ChatAbout, ChatInfo, ChatMessage, ClaudeState } from "../data";
import { Button, ClaudeMissing, Confirm, Problem } from "../ui";

type Shown = { what: string; next: string; detail?: string };

// the server's limit of one question
const MAX_CHARS = 4000;
// the counter shows from here on
const COUNT_FROM = 3000;
// "Gửi" and "Dừng" take the same room, so the box beside them keeps its width
const SEND_WIDTH = "w-24";

const SUGGESTIONS = [
  "Bước tiếp theo của tôi là gì?",
  "Vì sao video này cần làm lại bản nháp?",
  "Bài nào còn chỗ cần sửa?",
  "Cách thêm một bài hát mới?",
  "Bộ chữ nào hợp với bài của tôi?",
];

// A 409 says why in its own words ({ problem }); anything else as every page says it.
function problemOf(e: unknown): Shown {
  const body = e instanceof ApiError ? (e.body as { problem?: unknown } | null) : null;
  if (body && typeof body.problem === "string") return { what: body.problem, next: "Đợi Claude trả lời xong rồi gửi tiếp." };
  return asProblem(e);
}

// "5 phút trước"
function ago(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return "vừa xong";
  if (min < 60) return `${min} phút trước`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d < 2) return "hôm qua";
  if (d < 7) return `${d} ngày trước`;
  return new Date(at).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric", year: "numeric" });
}

// What is being typed, per chat ("new" = the one not sent yet), and what goes along with it: kept while the tab lives.
type Draft = { text: string; about: ChatAbout | null };
const drafts = new Map<string, Draft>();
const draftOf = (key: string): Draft => drafts.get(key) ?? { text: "", about: null };

export function ChatPage({ id, about }: { id?: string; about?: ChatAbout }) {
  const claude = useClaude();
  const [listOpen, setListOpen] = useState(false);
  useEffect(() => {
    document.title = "Hỏi Claude · Xưởng video ABC";
  }, []);
  // a chat chosen from the list (narrow window) closes it
  useEffect(() => setListOpen(false), [id]);

  return (
    <main data-narrow className="mx-auto flex h-[calc(100dvh-65px)] min-h-[540px] max-w-[1160px] flex-col px-8 pt-7 pb-6 max-[900px]:px-5 max-[900px]:pt-5">
      <div className="mb-4 flex items-center gap-3">
        <h1 className="m-0 text-[30px] leading-tight font-bold tracking-[-0.3px]">Hỏi Claude</h1>
        <KitButton
          variant="outline"
          className="ml-auto min-[901px]:hidden"
          aria-expanded={listOpen}
          aria-controls="chat-list"
          onClick={() => setListOpen((o) => !o)}
        >
          <MenuIcon aria-hidden />
          Các cuộc trò chuyện
        </KitButton>
      </div>
      <div className="relative grid min-h-0 flex-1 grid-cols-[270px_minmax(0,1fr)] gap-5 max-[900px]:grid-cols-1">
        <ChatList open={id} shown={listOpen} onClose={() => setListOpen(false)} />
        <Card className="min-h-0 gap-0 overflow-hidden py-0">
          {id ? (
            <ChatView key={id} id={id} claude={claude} />
          ) : (
            <NewChat key={about ? `${about.kind}:${about.id}` : "new"} about={about} claude={claude} />
          )}
        </Card>
      </div>
    </main>
  );
}

// ---- the list

function ChatList({ open, shown, onClose }: { open?: string; shown: boolean; onClose: () => void }) {
  const { data, error } = useChats();
  // the times ("5 phút trước") move on by themselves
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => setNow(Date.now()), [data]);

  return (
    <nav
      id="chat-list"
      aria-label="Các cuộc trò chuyện"
      className={cn(
        "flex min-h-0 flex-col gap-3",
        // narrow: over the chat, behind its button
        "max-[900px]:absolute max-[900px]:inset-x-0 max-[900px]:top-0 max-[900px]:z-10 max-[900px]:max-h-[75%] max-[900px]:rounded-lg max-[900px]:border max-[900px]:border-border max-[900px]:bg-card max-[900px]:p-3 max-[900px]:shadow-dialog",
        !shown && "max-[900px]:hidden",
      )}
      onKeyDown={(e) => {
        if (e.key === "Escape" && shown) onClose();
      }}
    >
      <KitButton asChild variant={open ? "outline" : "default"} className="w-full">
        <a href="#/claude">Cuộc trò chuyện mới</a>
      </KitButton>
      {error && !data ? <Problem {...asProblem(error)} /> : null}
      {data ? (
        data.length ? (
          <ul className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1 overflow-y-auto p-0.5">
            {data.map((c) => (
              <ChatItem key={c.id} chat={c} current={c.id === open} now={now} />
            ))}
          </ul>
        ) : (
          <p className="m-0 px-2 text-[15px] text-muted-foreground">Chưa có cuộc trò chuyện nào.</p>
        )
      ) : error ? null : (
        <div className="flex flex-col gap-2" aria-hidden>
          <Skeleton className="h-14 rounded-md" />
          <Skeleton className="h-14 rounded-md" />
        </div>
      )}
    </nav>
  );
}

function ChatItem({ chat, current, now }: { chat: ChatInfo; current: boolean; now: number }) {
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  const [asking, setAsking] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const path = chatPath(chat.id);
  // the focus goes back to "Đổi tên" once the name box closes
  const editing = useRef(false);
  useEffect(() => {
    if (name === null && editing.current) menu.current?.focus();
    editing.current = name !== null;
  }, [name]);

  const save = async () => {
    if (name === null || busy) return;
    const title = name.trim();
    if (!title || title === chat.title) return setName(null);
    setBusy(true);
    try {
      await api.put(path, { title });
      setName(null);
      setProblem(null);
    } catch (e) {
      setProblem(asProblem(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setAsking(false);
    try {
      await api.del(path);
      if (current) location.hash = "#/claude";
    } catch (e) {
      setProblem(asProblem(e));
    }
  };

  return (
    <li className={cn("group flex flex-col rounded-md", current ? "bg-accent" : "hover:bg-muted")}>
      {name !== null ? (
        <form
          className="p-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Input
            className="h-10"
            aria-label="Tên cuộc trò chuyện"
            value={name}
            maxLength={60}
            autoFocus
            readOnly={busy}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => void save()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setName(null);
                setProblem(null);
              }
            }}
          />
        </form>
      ) : (
        <div className="flex items-center">
          <a
            href={chatHash(chat.id)}
            aria-current={current ? "page" : undefined}
            className="flex min-w-0 flex-1 flex-col rounded-md px-3 py-2 text-foreground no-underline outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
          >
            <span className="flex items-center gap-2">
              <span className={cn("truncate", current && "font-semibold")}>{chat.title || "Cuộc trò chuyện"}</span>
              {chat.busy ? (
                <span className="size-2 flex-none rounded-full bg-primary motion-safe:animate-pulse" role="img" aria-label="Claude đang trả lời" />
              ) : null}
            </span>
            <span className="text-[13px] text-muted-foreground">{ago(chat.updatedAt, now)}</span>
          </a>
          {/* shown on the open chat, and on another while the pointer or the focus is on it */}
          <span className={cn("mr-1 flex gap-0.5 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100", current && "opacity-100")}>
            <KitButton ref={menu} variant="ghost" size="icon-sm" aria-label={`Đổi tên “${chat.title}”`} title="Đổi tên" onClick={() => setName(chat.title)}>
              <PencilIcon aria-hidden />
            </KitButton>
            <KitButton variant="ghost" size="icon-sm" className="text-destructive hover:text-destructive" aria-label={`Xoá “${chat.title}”`} title="Xoá" onClick={() => setAsking(true)}>
              <Trash2Icon aria-hidden />
            </KitButton>
          </span>
        </div>
      )}
      {problem ? (
        <p className="m-0 px-3 pb-2 text-[13px] text-destructive" role="alert">
          {problem.what} {problem.next}
        </p>
      ) : null}
      <Confirm open={asking} title="Xoá cuộc trò chuyện này?" yes="Xoá" onYes={() => void remove()} onNo={() => setAsking(false)}>
        <p className="m-0">
          “{chat.title}” sẽ bị xoá khỏi máy, không lấy lại được.{chat.busy ? " Claude đang trả lời sẽ được dừng." : ""}
        </p>
      </Confirm>
    </li>
  );
}

// ---- a new chat

function NewChat({ about, claude }: { about?: ChatAbout; claude?: ClaudeState }) {
  const [fill, setFill] = useState<{ text: string; n: number } | null>(null);
  const send = async (text: string, a: ChatAbout | null) => {
    const { id } = await api.post<{ id: string }>("/api/chats", { text, ...(a && { about: a }) });
    drafts.delete("new");
    location.hash = chatHash(id);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-7 py-8 text-center">
        <div className="mb-3.5 grid size-16 place-items-center rounded-[20px] bg-accent text-[28px] font-bold text-primary" aria-hidden>
          ?
        </div>
        <h2 className="mb-1.5 text-xl font-bold">Hỏi Claude về dự án</h2>
        <p className="mx-auto mb-5 max-w-120 text-muted-foreground">
          Claude đọc các file của dự án để trả lời bằng lời thường. Claude chỉ đọc, không sửa gì và không chạy lệnh nào.
        </p>
        <ul className="m-0 flex max-w-150 list-none flex-wrap justify-center gap-2 p-0" aria-label="Câu hỏi gợi ý">
          {SUGGESTIONS.map((s) => (
            <li key={s}>
              <KitButton variant="outline" size="sm" className="h-auto min-h-9 rounded-full py-1.5 whitespace-normal" onClick={() => setFill((f) => ({ text: s, n: (f?.n ?? 0) + 1 }))}>
                {s}
              </KitButton>
            </li>
          ))}
        </ul>
      </div>
      <ComposerArea draftKey="new" startAbout={about} claude={claude} busy={false} fill={fill} onSend={send} />
    </div>
  );
}

// ---- an open chat

function ChatView({ id, claude }: { id: string; claude?: ClaudeState }) {
  const { data: chat, error, reload } = useChat(id);
  const [problem, setProblem] = useState<Shown | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLOListElement>(null);
  // the view follows the answer while it is at the bottom
  const stuck = useRef(true);
  // where the page last scrolled to itself: a scroll event that comes after more text grew the list is not the user's
  const placed = useRef(0);
  const [away, setAway] = useState(false);
  const [said, setSaid] = useState("");

  const toBottom = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    stuck.current = true;
    setAway(false);
    el.scrollTop = el.scrollHeight;
    placed.current = el.scrollTop;
  }, []);

  const hasData = Boolean(chat);
  useLayoutEffect(() => {
    const el = scroller.current;
    const list = content.current;
    if (!el || !list) return;
    const ro = new ResizeObserver(() => {
      if (!stuck.current) return;
      el.scrollTop = el.scrollHeight;
      placed.current = el.scrollTop;
    });
    ro.observe(list);
    el.scrollTop = el.scrollHeight;
    placed.current = el.scrollTop;
    return () => ro.disconnect();
  }, [hasData]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const at = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    // only a scroll up leaves the bottom
    if (!at && stuck.current && el.scrollTop >= placed.current - 1) return;
    stuck.current = at;
    setAway(!at);
  };

  // a stop or a question again: the message's own buttons call this
  const act = useCallback(
    async (what: "stop" | "retry") => {
      setProblem(null);
      try {
        await api.post(`${chatPath(id)}/${what}`);
        if (what === "retry") toBottom();
        reload();
      } catch (e) {
        setProblem(problemOf(e));
      }
    },
    [id, reload, toBottom],
  );

  // read out once a turn has ended, not every word as it comes
  const last = chat?.messages[chat.messages.length - 1];
  const lastState = last?.role === "claude" ? last.state : undefined;
  const was = useRef(lastState);
  useEffect(() => {
    const before = was.current;
    was.current = lastState;
    if (!before || !isTurnActive(before) || !last || last.role !== "claude" || isTurnActive(last.state)) return;
    // the marks of bold, code and tables are not read out
    setSaid(last.state === "done" ? `Claude đã trả lời: ${last.text.replace(/[*`#|>_~]+/g, " ")}` : last.state === "stopped" ? "Đã dừng." : `Lỗi: ${last.problem?.text ?? ""}`);
  }, [lastState, last]);

  const send = async (text: string, about: ChatAbout | null) => {
    await api.post(`${chatPath(id)}/messages`, { text, ...(about && { about }) });
    toBottom();
    reload();
  };

  if (!chat) {
    if (error) {
      const gone = error instanceof ApiError && error.status === 404;
      return (
        <div className="p-6">
          <Problem
            {...(gone ? { what: "Không tìm thấy cuộc trò chuyện này.", next: "Có thể nó vừa bị xoá. Mở một cuộc trò chuyện mới để hỏi." } : asProblem(error))}
            action={
              <KitButton asChild variant="outline">
                <a href="#/claude">Cuộc trò chuyện mới</a>
              </KitButton>
            }
          />
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-5 p-6" aria-busy>
        <Skeleton className="ml-auto h-12 w-2/5 rounded-[16px]" />
        <Skeleton className="h-32 w-4/5 rounded-md" />
      </div>
    );
  }

  const busy = chat.busy || (lastState !== undefined && isTurnActive(lastState));
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-12 items-center border-b border-border px-6 py-2">
        <h2 className="m-0 truncate text-[17px] font-bold">{chat.title}</h2>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={scroller} className="h-full overflow-y-auto px-6 py-5 max-[900px]:px-4" onScroll={onScroll}>
          <ol ref={content} className="m-0 flex list-none flex-col gap-5 p-0" aria-label="Các tin nhắn">
            {chat.messages.map((m, i) => (
              <MessageView key={`${m.role}-${m.at}-${i}`} m={m} last={i === chat.messages.length - 1} ready={claude?.ready !== false} act={act} />
            ))}
          </ol>
        </div>
        {away ? (
          <KitButton variant="outline" size="sm" className="absolute right-5 bottom-3 rounded-full shadow-card" onClick={toBottom}>
            <ArrowDownIcon aria-hidden />
            xuống cuối
          </KitButton>
        ) : null}
        <div className="sr-only" aria-live="polite">
          {said}
        </div>
      </div>
      {problem ? <Problem className="mx-5 mb-3" {...problem} /> : null}
      {chat.full ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-6 py-4">
          <span className="min-w-60 flex-1">Cuộc trò chuyện này đã dài. Mở cuộc trò chuyện mới để hỏi tiếp.</span>
          <KitButton asChild>
            <a href="#/claude">Cuộc trò chuyện mới</a>
          </KitButton>
        </div>
      ) : (
        <ComposerArea draftKey={id} claude={claude} busy={busy} onSend={send} onStop={() => act("stop")} />
      )}
    </div>
  );
}

// One message. Drawn again only when it changed itself: while Claude writes, only the last one is.
// ready = Claude Code can be asked (Hỏi lại)
const MessageView = memo(function MessageView({
  m,
  last,
  ready,
  act,
}: {
  m: ChatMessage;
  last: boolean;
  ready: boolean;
  act: (what: "stop" | "retry") => Promise<void>;
}) {
  if (m.role === "user") {
    return (
      <li className="flex flex-col items-end gap-1">
        <div className="max-w-[min(85%,640px)] rounded-[16px] rounded-br-[6px] bg-accent px-4 py-2.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</div>
        <div className="max-w-[min(85%,640px)] text-right text-[13px] text-muted-foreground">
          {timeText(m.at)}
          {m.sent?.length ? <> · Đã gửi kèm: {m.sent.join("; ")}</> : null}
        </div>
      </li>
    );
  }
  return <ClaudeMessage m={m} last={last} ready={ready} act={act} />;
});

function ClaudeMessage({
  m,
  last,
  ready,
  act,
}: {
  m: Extract<ChatMessage, { role: "claude" }>;
  last: boolean;
  ready: boolean;
  act: (what: "stop" | "retry") => Promise<void>;
}) {
  const [busy, setBusy] = useState<"stop" | "retry" | null>(null);
  const [showSteps, setShowSteps] = useState(false);
  const active = isTurnActive(m.state);
  const run = async (what: "stop" | "retry") => {
    setBusy(what);
    await act(what);
    setBusy(null);
  };
  const step = m.steps[m.steps.length - 1];
  const again = last && (m.state === "stopped" || m.state === "failed") ? (
    <Button busy={busy === "retry"} disabled={!ready} onClick={() => void run("retry")}>
      Hỏi lại
    </Button>
  ) : null;

  return (
    <li className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground">
        <Badge variant="accent" className="px-2 text-[13px]">
          Claude
        </Badge>
        <span>{timeText(m.at)}</span>
        {m.state === "stopped" ? <span className="font-semibold">đã dừng</span> : null}
        {!active && m.steps.length ? (
          <KitButton variant="link" size="inline" className="h-6 text-[13px]" aria-expanded={showSteps} onClick={() => setShowSteps((s) => !s)}>
            {showSteps ? "ẩn các bước" : `đã xem ${m.steps.length} chỗ trong dự án`}
          </KitButton>
        ) : null}
      </div>
      {showSteps && !active ? (
        <ul className="m-0 list-disc pl-5 text-[14px] text-muted-foreground">
          {m.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      ) : null}
      {active ? (
        // the step line keeps its height from waiting to writing, so the text under it does not move
        <div className="flex min-h-9 items-center gap-2.5 text-[15px] text-muted-foreground">
          <Loader2Icon className="size-4 flex-none motion-safe:animate-spin" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            {m.state === "waiting" ? "Đang chờ tới lượt…" : step ? `${step[0].toUpperCase()}${step.slice(1)}…` : "Đang bắt đầu…"}
          </span>
          {last ? (
            <Button kind="danger" className="h-9 px-3.5 text-sm" busy={busy === "stop"} onClick={() => void run("stop")}>
              Dừng
            </Button>
          ) : null}
        </div>
      ) : null}
      {m.text ? <RichText text={m.text} className="max-w-[760px]" /> : null}
      {m.state === "stopped" && again ? <div>{again}</div> : null}
      {m.state === "failed" ? (
        <Problem
          what={m.problem?.text ?? "Claude chưa trả lời được câu này."}
          next={m.problem?.fix ?? (last ? "Bấm Hỏi lại để thử lần nữa." : undefined)}
          action={again ?? undefined}
        />
      ) : null}
    </li>
  );
}

// ---- the box to ask in

function ComposerArea({
  draftKey,
  startAbout,
  claude,
  busy,
  fill,
  onSend,
  onStop,
}: {
  draftKey: string;
  // a new chat opened from a video, a script or a job
  startAbout?: ChatAbout;
  claude?: ClaudeState;
  // this chat's Claude is answering
  busy: boolean;
  // a suggestion put in the box (n changes with each click)
  fill?: { text: string; n: number } | null;
  onSend: (text: string, about: ChatAbout | null) => Promise<void>;
  // while Claude answers, "Dừng" stands where "Gửi" was (the one at the answer may have scrolled away)
  onStop?: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft>(() => {
    const d = draftOf(draftKey);
    return startAbout ? { ...d, about: startAbout } : d;
  });
  const [sending, setSending] = useState(false);
  const [stopping, setStopping] = useState(false);
  // what was to go along with the question is not there any more
  const [aboutGone, setAboutGone] = useState(false);
  const [problem, setProblem] = useState<Shown | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  // Vietnamese (Telex, VNI) is typed through the input method: Enter then picks a word, it does not send
  const composing = useRef(false);

  useEffect(() => {
    drafts.set(draftKey, draft);
  }, [draftKey, draft]);
  useEffect(() => {
    if (!fill) return;
    setDraft((d) => ({ ...d, text: fill.text }));
    box.current?.focus();
  }, [fill]);

  if (claude && !claude.ready) {
    return (
      <div className="border-t border-border px-6 py-4 text-muted-foreground" role="status">
        <ClaudeMissing claude={claude} />
      </div>
    );
  }

  const text = draft.text;
  const tooLong = text.length > MAX_CHARS;
  const canSend = !busy && !sending && claude?.ready === true && text.trim().length > 0 && !tooLong;
  const send = async () => {
    if (!canSend) return;
    setSending(true);
    setProblem(null);
    try {
      await onSend(text.trim(), draft.about);
      setDraft({ text: "", about: null });
    } catch (e) {
      setProblem(problemOf(e));
    } finally {
      setSending(false);
      box.current?.focus();
    }
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    // keyCode 229: Safari's Enter that ends a word of the input method
    if (composing.current || e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    void send();
  };

  return (
    <div className="border-t border-border bg-card px-5 pt-3 pb-2.5 max-[900px]:px-4">
      {draft.about ? (
        <AboutChip
          about={draft.about}
          onRemove={() => setDraft((d) => ({ ...d, about: null }))}
          onGone={() => {
            setDraft((d) => ({ ...d, about: null }));
            setAboutGone(true);
          }}
        />
      ) : null}
      {aboutGone ? (
        <div className="mb-2.5 flex items-center gap-3 rounded-md bg-muted px-3.5 py-2 text-[14px]" role="status">
          <span className="min-w-0 flex-1">Không còn thấy thứ định gửi kèm (có thể đã bị xoá). Câu hỏi sẽ gửi không kèm gì.</span>
          <KitButton variant="ghost" size="icon-xs" aria-label="Đóng" onClick={() => setAboutGone(false)}>
            <XIcon aria-hidden />
          </KitButton>
        </div>
      ) : null}
      <form
        className="flex items-end gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Textarea
          ref={box}
          rows={1}
          aria-label="Câu hỏi cho Claude"
          aria-describedby={`count-${draftKey}`}
          placeholder={busy ? "Claude đang trả lời…" : "Hỏi Claude về dự án…"}
          className="max-h-[226px] min-h-11 resize-none overflow-y-auto leading-[1.5]"
          value={text}
          disabled={busy}
          aria-invalid={tooLong || undefined}
          onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => {
            // the Enter that ended the word comes after this, in the same turn
            setTimeout(() => (composing.current = false), 0);
          }}
          onKeyDown={onKeyDown}
        />
        {busy && onStop ? (
          <Button
            kind="danger"
            className={SEND_WIDTH}
            busy={stopping}
            onClick={async () => {
              setStopping(true);
              await onStop();
              setStopping(false);
            }}
          >
            Dừng
          </Button>
        ) : (
          <Button kind="primary" type="submit" className={SEND_WIDTH} busy={sending} disabled={!canSend && !sending}>
            Gửi
          </Button>
        )}
      </form>
      <div className="mt-1.5 flex min-h-5 items-center gap-3 text-[13px] text-muted-foreground" id={`count-${draftKey}`}>
        <span className="min-w-0 flex-1 truncate">{busy ? "Claude đang trả lời…" : "Enter để gửi, Shift+Enter để xuống dòng."}</span>
        {text.length >= COUNT_FROM ? (
          <span className={cn("tabular-nums", tooLong && "font-semibold text-destructive")}>
            {text.length.toLocaleString("vi-VN")} / {MAX_CHARS.toLocaleString("vi-VN")} ký tự{tooLong ? " (quá dài)" : ""}
          </span>
        ) : null}
      </div>
      {problem ? <Problem className="mt-2" {...problem} /> : null}
    </div>
  );
}

// What goes along with the question: its name, the lines the server says it sends, and a way to take it off.
// gone = it is not there any more (a deleted video): nothing goes along with the question then.
function AboutChip({ about, onRemove, onGone }: { about: ChatAbout; onRemove: () => void; onGone: () => void }) {
  const [info, setInfo] = useState<{ label: string; sent: string[] } | null>(null);
  const [open, setOpen] = useState(false);
  const gone = useRef(onGone);
  useLayoutEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    let live = true;
    api.get<{ label: string; sent: string[] }>(`/api/chats/about?kind=${encodeURIComponent(about.kind)}&id=${encodeURIComponent(about.id)}`).then(
      (i) => live && setInfo(i),
      () => live && gone.current(),
    );
    return () => {
      live = false;
    };
  }, [about.kind, about.id]);

  return (
    <div className="mb-2.5 rounded-md border border-[#f7cfb4] bg-accent px-3.5 py-2 text-[14px]">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate">
          <span className="font-semibold">Gửi kèm:</span> {info ? info.label : "…"}
        </span>
        {info?.sent.length ? (
          <KitButton variant="link" size="inline" className="h-7 text-[13px]" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? "ẩn" : "gửi những gì?"}
          </KitButton>
        ) : null}
        <KitButton variant="ghost" size="icon-xs" aria-label="Không gửi kèm" onClick={onRemove}>
          <XIcon aria-hidden />
        </KitButton>
      </div>
      {open && info ? (
        <ul className="m-0 mt-1 list-disc pl-5 text-muted-foreground">
          {info.sent.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
