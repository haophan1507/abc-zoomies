// Hỏi Claude: questions about the project, answered in plain words as Claude writes them, and changes to the app when
// Claude is asked for one (shown first, sent to everyone only once kept). The server asks Claude in the queue's
// "claude" lane, one question at a time; nothing goes to it before the user sends.
// Left the chats, newest first; right the open one (Conversation.tsx, as in the bubble's panel), or a new one.
import { useEffect, useRef, useState } from "react";
import { MenuIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { Button as KitButton, Card, cn, Input, Skeleton } from "@/ui";
import { api, asProblem } from "../api";
import { Conversation } from "../Conversation";
import type { ChatNav, Shown } from "../Conversation";
import { chatHash, chatPath, useChats } from "../data";
import type { ChatAbout, ChatInfo } from "../data";
import { say } from "../notify";
import { Confirm, Problem } from "../ui";

const pageNav: ChatNav = {
  open: (id) => (location.hash = chatHash(id)),
  fresh: () => (location.hash = "#/claude"),
};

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

export function ChatPage({ id, about }: { id?: string; about?: ChatAbout }) {
  const [listOpen, setListOpen] = useState(false);
  useEffect(() => {
    document.title = "Hỏi Claude · Xưởng video ABC";
  }, []);
  // a chat chosen from the list (narrow window) closes it
  useEffect(() => setListOpen(false), [id]);

  return (
    <main data-narrow className="mx-auto flex h-[calc(100dvh-65px)] min-h-[540px] max-w-[1160px] flex-col px-8 pt-7 pb-6 max-[900px]:px-5 max-[900px]:pt-5">
      <div className="mb-4 flex items-center gap-3">
        <h1 className="m-0 text-2xl leading-tight font-semibold">Hỏi Claude</h1>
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
          <Conversation id={id} about={about} nav={pageNav} />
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
          <p className="m-0 px-2 text-sm text-muted-foreground">Chưa có cuộc trò chuyện nào.</p>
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
      say(`Đã đổi tên thành “${title}”`);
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
      say(`Đã xoá cuộc trò chuyện: ${chat.title}`);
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
            <span className="text-xs text-muted-foreground">{ago(chat.updatedAt, now)}</span>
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
        <p className="m-0 px-3 pb-2 text-xs text-destructive" role="alert">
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
