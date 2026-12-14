// One conversation with Claude, as the Claude page and the bubble's panel both show it: a chat's messages (Claude's
// answer as it is written, the card of what it changed in the app) and the box to ask in, or a new chat with questions
// to start from. Claude answers and, when asked to make, change or add something, changes the app; nothing goes to it
// before the user sends.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ArrowDownIcon, Loader2Icon, XIcon } from "lucide-react";
import { Badge, Button as KitButton, cn, RichText, Skeleton, Textarea } from "@/ui";
import { api, ApiError, asProblem } from "./api";
import { chatPath, isTurnActive, timeText, useChat, useClaude, useHints, usePendingChange } from "./data";
import type { Change, ChatAbout, ChatMessage, ClaudeState } from "./data";
import { ChangeCard } from "./ChangeCard";
import { Button, ClaudeMissing, Problem } from "./ui";

export type Shown = { what: string; next: string; detail?: string };

// How a conversation moves to another chat: the page changes its hash, the panel its own state.
export type ChatNav = { open: (id: string) => void; fresh: () => void };

// the server's limit of one question
const MAX_CHARS = 4000;
// the counter shows from here on
const COUNT_FROM = 3000;
// "Gửi" and "Dừng" take the same room, so the box beside them keeps its width
const SEND_WIDTH = "w-24";

// The Claude page's questions to start from (the bubble asks the server for the ones of the page it is on).
const SUGGESTIONS = [
  "Bước tiếp theo của tôi là gì?",
  "Vì sao video này cần làm lại bản nháp?",
  "Bài nào còn chỗ cần sửa?",
  "Cách thêm một bài hát mới?",
  "Bộ chữ nào hợp với bài của tôi?",
];

const LOCKED = "Còn một thay đổi của Claude chưa quyết. Mở cuộc đó để giữ hoặc bỏ.";

// A refusal in the server's words. A 409 names the other chat that holds Claude (its turn runs, or its change waits):
// chatId, for a link to it.
type Refused = Shown & { chatId?: string };
function problemOf(e: unknown): Refused {
  const body = e instanceof ApiError ? (e.body as { problem?: unknown; chatId?: unknown; error?: unknown } | null) : null;
  const chatId = body && typeof body.chatId === "string" ? body.chatId : undefined;
  if (body && !body.error && typeof body.problem === "string") return { what: body.problem, next: "Đợi Claude trả lời xong rồi gửi tiếp.", chatId };
  return { ...asProblem(e), chatId };
}

// What is being typed, per chat ("new" = the one not sent yet), and what goes along with it: kept while the tab lives,
// also when the page loads again (the app restarting after Claude changed it).
type Draft = { text: string; about: ChatAbout | null };
const DRAFTS = "abc.chat.drafts";
const drafts = new Map<string, Draft>(
  (() => {
    try {
      return Object.entries(JSON.parse(sessionStorage.getItem(DRAFTS) ?? "{}") as Record<string, Draft>);
    } catch {
      return [];
    }
  })(),
);
const draftOf = (key: string): Draft => drafts.get(key) ?? { text: "", about: null };
function saveDraft(key: string, d: Draft | null) {
  if (d && (d.text || d.about)) drafts.set(key, d);
  else drafts.delete(key);
  try {
    sessionStorage.setItem(DRAFTS, JSON.stringify(Object.fromEntries(drafts)));
  } catch {
    // a full or blocked storage: the draft is kept while the page lives
  }
}

// compact = in the bubble's panel (less room around); where = the page it is asked from (only the bubble sends it).
export function Conversation({
  id,
  about,
  where,
  nav,
  compact = false,
}: {
  id?: string;
  about?: ChatAbout;
  where?: string;
  nav: ChatNav;
  compact?: boolean;
}) {
  const claude = useClaude();
  const { data: pending } = usePendingChange();
  return id ? (
    <ChatView key={id} id={id} claude={claude} pending={pending ?? null} where={where} nav={nav} compact={compact} />
  ) : (
    <NewChat key={about ? `${about.kind}:${about.id}` : "new"} about={about} claude={claude} pending={pending ?? null} where={where} nav={nav} compact={compact} />
  );
}

// ---- a new chat

function NewChat({
  about,
  claude,
  pending,
  where,
  nav,
  compact,
}: {
  about?: ChatAbout;
  claude?: ClaudeState;
  pending: Change | null;
  where?: string;
  nav: ChatNav;
  compact: boolean;
}) {
  const [fill, setFill] = useState<{ text: string; n: number } | null>(null);
  const hints = useHints(where);
  const send = async (text: string, a: ChatAbout | null) => {
    const { id } = await api.post<{ id: string }>("/api/chats", { text, ...(a && { about: a }), ...(where && { where }) });
    saveDraft("new", null);
    nav.open(id);
  };
  const shown = where === undefined ? SUGGESTIONS : (hints?.hints ?? []);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("flex min-h-0 flex-1 flex-col items-center overflow-y-auto text-center", compact ? "px-5 py-5" : "justify-center px-7 py-8")}>
        <div
          className={cn("mb-3.5 grid flex-none place-items-center bg-accent font-bold text-primary", compact ? "size-12 rounded-[16px] text-[22px]" : "size-16 rounded-[20px] text-[28px]")}
          aria-hidden
        >
          ?
        </div>
        <h2 className={cn("mb-1.5 font-bold", compact ? "text-lg" : "text-xl")}>Hỏi hoặc nhờ Claude</h2>
        <p className={cn("mx-auto max-w-120 text-muted-foreground", compact ? "mb-4 text-[15px]" : "mb-5")}>
          Claude đọc dự án để trả lời bằng lời thường, và sửa được ứng dụng khi bạn nhờ làm, đổi hay thêm điều gì. Thay đổi hiện ra
          trước để bạn xem; chỉ khi bạn bấm “Giữ và gửi lên” nó mới được gửi tới mọi người. Hoàn tác được trong Cài đặt.
        </p>
        {/* the page's name and its hints take their room before they come, so nothing moves when they do */}
        {where !== undefined ? (
          <p className="m-0 mb-2 min-h-6 text-[14px] font-semibold text-muted-foreground">{hints?.label ? `Bạn đang ở: ${hints.label}` : ""}</p>
        ) : null}
        <ul className={cn("m-0 flex max-w-150 list-none flex-wrap justify-center gap-2 p-0", where !== undefined && "min-h-20")} aria-label="Câu hỏi gợi ý">
          {shown.map((s) => (
            <li key={s}>
              <KitButton variant="outline" size="sm" className="h-auto min-h-9 rounded-full py-1.5 whitespace-normal" onClick={() => setFill((f) => ({ text: s, n: (f?.n ?? 0) + 1 }))}>
                {s}
              </KitButton>
            </li>
          ))}
        </ul>
      </div>
      <ComposerArea draftKey="new" startAbout={about} claude={claude} busy={false} fill={fill} locked={pending} nav={nav} compact={compact} onSend={send} />
    </div>
  );
}

// ---- an open chat

function ChatView({
  id,
  claude,
  pending,
  where,
  nav,
  compact,
}: {
  id: string;
  claude?: ClaudeState;
  pending: Change | null;
  where?: string;
  nav: ChatNav;
  compact: boolean;
}) {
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

  const send = useCallback(
    async (text: string, about: ChatAbout | null) => {
      await api.post(`${chatPath(id)}/messages`, { text, ...(about && { about }), ...(where && { where }) });
      toBottom();
      reload();
    },
    [id, where, toBottom, reload],
  );
  // a question the change card sends ("Nhờ Claude sửa cho qua kiểm tra"); a refusal shows under the messages
  const ask = useCallback(
    async (text: string) => {
      setProblem(null);
      try {
        await send(text, null);
      } catch (e) {
        setProblem(problemOf(e));
      }
    },
    [send],
  );

  const pad = compact ? "px-4" : "px-6 max-[900px]:px-4";
  if (!chat) {
    if (error) {
      const gone = error instanceof ApiError && error.status === 404;
      return (
        <div className={cn("py-6", pad)}>
          <Problem
            {...(gone ? { what: "Không tìm thấy cuộc trò chuyện này.", next: "Có thể nó vừa bị xoá. Mở một cuộc trò chuyện mới để hỏi." } : asProblem(error))}
            action={
              <KitButton variant="outline" onClick={nav.fresh}>
                Cuộc trò chuyện mới
              </KitButton>
            }
          />
        </div>
      );
    }
    return (
      <div className={cn("flex flex-col gap-5 py-6", pad)} aria-busy>
        <Skeleton className="ml-auto h-12 w-2/5 rounded-[16px]" />
        <Skeleton className="h-32 w-4/5 rounded-md" />
      </div>
    );
  }

  const busy = chat.busy || (lastState !== undefined && isTurnActive(lastState));
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("flex items-center border-b border-border py-2", compact ? "min-h-10 px-4" : "min-h-12 px-6")}>
        <h2 className={cn("m-0 truncate font-bold", compact ? "text-[15px]" : "text-[17px]")}>{chat.title}</h2>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={scroller} className={cn("h-full overflow-y-auto py-5", pad)} onScroll={onScroll}>
          <ol ref={content} className="m-0 flex list-none flex-col gap-5 p-0" aria-label="Các tin nhắn">
            {chat.messages.map((m, i) => (
              <MessageView key={`${m.role}-${m.at}-${i}`} m={m} last={i === chat.messages.length - 1} ready={claude?.ready !== false} act={act} ask={ask} />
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
        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border py-4", pad)}>
          <span className="min-w-60 flex-1">Cuộc trò chuyện này đã dài. Mở cuộc trò chuyện mới để hỏi tiếp.</span>
          <KitButton onClick={nav.fresh}>Cuộc trò chuyện mới</KitButton>
        </div>
      ) : (
        <ComposerArea draftKey={id} claude={claude} busy={busy} locked={pending?.chatId === id ? null : pending} nav={nav} compact={compact} onSend={send} onStop={() => act("stop")} />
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
  ask,
}: {
  m: ChatMessage;
  last: boolean;
  ready: boolean;
  act: (what: "stop" | "retry") => Promise<void>;
  ask: (text: string) => Promise<void>;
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
  return <ClaudeMessage m={m} last={last} ready={ready} act={act} ask={ask} />;
});

// Claude's last line "TÓM TẮT: …" is for the app (the change's card shows it): not shown in the answer.
const SUMMARY_LINE = /(?:^|\n)[ \t*_]*TÓM TẮT[ \t*_]*:[^\n]*\s*$/i;
const withoutSummary = (text: string) => text.replace(SUMMARY_LINE, "").trimEnd();

function ClaudeMessage({
  m,
  last,
  ready,
  act,
  ask,
}: {
  m: Extract<ChatMessage, { role: "claude" }>;
  last: boolean;
  ready: boolean;
  act: (what: "stop" | "retry") => Promise<void>;
  ask: (text: string) => Promise<void>;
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
  const text = withoutSummary(m.text);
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
            {showSteps ? "ẩn các bước" : `đã làm ${m.steps.length} bước trong dự án`}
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
      {m.note ? <p className="m-0 text-[14px] text-muted-foreground">{m.note}</p> : null}
      {text ? <RichText text={text} className="max-w-[760px]" /> : null}
      {m.state === "stopped" && again ? <div>{again}</div> : null}
      {m.state === "failed" ? (
        <Problem
          what={m.problem?.text ?? "Claude chưa trả lời được câu này."}
          next={m.problem?.fix ?? (last ? "Bấm Hỏi lại để thử lần nữa." : undefined)}
          action={again ?? undefined}
        />
      ) : null}
      {m.change && !active ? <ChangeCard change={m.change} ready={ready} ask={ask} /> : null}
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
  locked,
  nav,
  compact,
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
  // a change of another chat waits for a decision: nothing can be sent from here until then
  locked: Change | null;
  nav: ChatNav;
  compact: boolean;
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
  const [problem, setProblem] = useState<Refused | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  // Vietnamese (Telex, VNI) is typed through the input method: Enter then picks a word, it does not send
  const composing = useRef(false);

  useEffect(() => {
    saveDraft(draftKey, draft);
  }, [draftKey, draft]);
  useEffect(() => {
    if (!fill) return;
    setDraft((d) => ({ ...d, text: fill.text }));
    box.current?.focus();
  }, [fill]);

  const pad = compact ? "px-4" : "px-5 max-[900px]:px-4";
  if (claude && !claude.ready) {
    return (
      <div className={cn("border-t border-border py-4 text-muted-foreground", pad)} role="status">
        <ClaudeMissing claude={claude} />
      </div>
    );
  }

  const text = draft.text;
  const tooLong = text.length > MAX_CHARS;
  const canSend = !busy && !sending && !locked && claude?.ready === true && text.trim().length > 0 && !tooLong;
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
    <div className={cn("border-t border-border bg-card pt-3 pb-2.5", pad)}>
      {locked ? (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md bg-muted px-3.5 py-2 text-[14px]" role="status">
          <span className="min-w-0 flex-1">{LOCKED}</span>
          <KitButton variant="link" size="inline" className="h-7 text-[14px]" onClick={() => nav.open(locked.chatId)}>
            Mở cuộc đó
          </KitButton>
        </div>
      ) : null}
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
          placeholder={busy ? "Claude đang trả lời…" : "Hỏi hoặc nhờ Claude…"}
          className="max-h-[226px] min-h-11 resize-none overflow-y-auto leading-[1.5]"
          value={text}
          disabled={busy || Boolean(locked)}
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
      {problem ? (
        <Problem
          className="mt-2"
          what={problem.what}
          next={problem.next}
          detail={problem.detail}
          action={
            problem.chatId ? (
              <KitButton variant="outline" onClick={() => problem.chatId && nav.open(problem.chatId)}>
                Mở cuộc đó
              </KitButton>
            ) : undefined
          }
        />
      ) : null}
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
