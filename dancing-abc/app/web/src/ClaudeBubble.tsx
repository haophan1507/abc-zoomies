// The Claude bubble, bottom right of every page but the Claude page: it opens a panel with the same conversation as
// that page (Conversation.tsx), the last one used or a new one. A question asked here says where it was asked from
// (where.ts), and an empty chat offers the hints of that page. A dot while Claude works, a mark while a change waits
// for a decision. Whether the panel is open, its chat and the drafts outlive a reload of the page (the app restarting
// after Claude changed it).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Maximize2Icon, MessageCircleIcon, PlusIcon, XIcon } from "lucide-react";
import { Button as KitButton, cn } from "@/ui";
import { Conversation } from "./Conversation";
import type { ChatNav } from "./Conversation";
import { chatHash, useChats, usePendingChange } from "./data";
import type { ChatAbout } from "./data";
import { setPanelChat, useWhere } from "./where";

// chat: the one shown ("new" = a new one; none = the newest there is)
// about: what a new chat opened by "Hỏi Claude về … này" is about
type State = { open: boolean; chat?: string; about?: ChatAbout };

/** "Hỏi Claude về video này": the panel opens here, on a new chat about it (false on the Claude page, which has no bubble) */
const ASK = "abc:ask-claude";
export const askInBubble = (about: ChatAbout): boolean => !window.dispatchEvent(new CustomEvent(ASK, { detail: about, cancelable: true }));

const KEY = "abc.bubble";

function load(): State {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as State | null;
    return s && typeof s.open === "boolean" ? s : { open: false };
  } catch {
    return { open: false };
  }
}

export function ClaudeBubble() {
  const [state, setState] = useState<State>(load);
  const { data: chats } = useChats();
  const { data: pending } = usePendingChange();
  const where = useWhere();
  const bubble = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // the focus moves only when the person opened or closed the panel, not when the page loads with it open
  const moved = useRef(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // kept while the page lives
    }
  }, [state]);

  const chatId = state.chat === "new" ? undefined : (state.chat ?? chats?.[0]?.id);
  // until the list is read, the newest chat is not known
  const ready = state.chat !== undefined || chats !== undefined;
  useEffect(() => {
    setPanelChat(state.open && chatId ? chatId : null);
    return () => setPanelChat(null);
  }, [state.open, chatId]);

  useLayoutEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    if (state.open) {
      const box = panel.current?.querySelector<HTMLTextAreaElement>("textarea:not(:disabled)");
      (box ?? panel.current)?.focus();
    } else bubble.current?.focus();
  }, [state.open, ready]);

  useEffect(() => {
    const onAsk = (e: Event) => {
      e.preventDefault();
      moved.current = true;
      setState({ open: true, chat: "new", about: (e as CustomEvent<ChatAbout>).detail });
    };
    window.addEventListener(ASK, onAsk);
    return () => window.removeEventListener(ASK, onAsk);
  }, []);

  const toggle = (open: boolean) => {
    moved.current = true;
    setState((s) => ({ ...s, open }));
  };
  const nav: ChatNav = useMemo(
    () => ({
      open: (id) => setState((s) => ({ open: s.open, chat: id })),
      fresh: () => setState((s) => ({ open: s.open, chat: "new" })),
    }),
    [],
  );
  const close = () => toggle(false);

  // Esc closes the open panel wherever the focus is, unless a dialog or a menu of the page is open (it closes first)
  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const others = document.querySelectorAll('[role="dialog"], [role="alertdialog"], [data-radix-popper-content-wrapper]');
      if ([...others].some((el) => el !== panel.current)) return;
      e.preventDefault();
      moved.current = true;
      setState((s) => ({ ...s, open: false }));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [state.open]);

  const busy = chats?.some((c) => c.busy) ?? false;
  const label = ["Claude", busy ? "đang làm việc" : "", pending ? "có thay đổi chờ bạn quyết" : ""].filter(Boolean).join(", ");

  if (!state.open) {
    return (
      <KitButton
        ref={bubble}
        className="fixed right-6 bottom-6 z-40 size-14 rounded-full p-0 shadow-dialog [&_svg:not([class*='size-'])]:size-6.5"
        aria-label={label}
        title="Hỏi hoặc nhờ Claude"
        onClick={() => toggle(true)}
      >
        <MessageCircleIcon aria-hidden />
        {busy ? (
          <span className="absolute top-1 left-1 size-3 rounded-full border-2 border-white bg-success motion-safe:animate-pulse" aria-hidden />
        ) : null}
        {pending ? (
          <span
            className="absolute -top-1 -right-1 grid size-5.5 place-items-center rounded-full border-2 border-white bg-destructive text-xs leading-none font-semibold text-white"
            aria-hidden
          >
            1
          </span>
        ) : null}
      </KitButton>
    );
  }

  return (
    <div
      ref={panel}
      role="dialog"
      aria-labelledby="claude-panel-title"
      tabIndex={-1}
      className={cn(
        "fixed z-40 flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-dialog outline-none",
        "right-6 bottom-6 h-[min(640px,calc(100dvh-104px))] w-[420px]",
        "max-[900px]:inset-3 max-[900px]:h-auto max-[900px]:w-auto",
      )}
    >
      <div className="flex min-h-13 flex-none items-center gap-1 border-b border-border bg-background py-1.5 pr-2 pl-4">
        <span id="claude-panel-title" className="mr-auto text-base font-semibold">
          Claude
        </span>
        <KitButton variant="ghost" size="sm" disabled={state.chat === "new"} onClick={nav.fresh}>
          <PlusIcon aria-hidden />
          Cuộc trò chuyện mới
        </KitButton>
        <KitButton asChild variant="ghost" size="icon-sm" aria-label="Mở trang Claude đầy đủ" title="Mở trang Claude đầy đủ">
          <a href={chatId ? chatHash(chatId) : "#/claude"} onClick={() => setState((s) => ({ ...s, open: false }))}>
            <Maximize2Icon aria-hidden />
          </a>
        </KitButton>
        <KitButton variant="ghost" size="icon-sm" aria-label="Đóng" title="Đóng (Esc)" onClick={close}>
          <XIcon aria-hidden />
        </KitButton>
      </div>
      <div className="min-h-0 flex-1">{ready ? <Conversation id={chatId} about={chatId ? undefined : state.about} where={where} nav={nav} compact /> : null}</div>
    </div>
  );
}
