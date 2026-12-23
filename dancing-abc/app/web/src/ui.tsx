// The small pieces every page is built from: the kit's components (src/ui) under the names and props the pages
// have always used.
import { askInBubble } from "./ClaudeBubble";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button as KitButton,
  cn,
  Input,
  Progress as KitProgress,
  Skeleton,
  TextLink,
} from "@/ui";
import { asProblem } from "./api";
import { askAboutHash, useClaude } from "./data";
import type { ChatAbout, ClaudeState } from "./data";
import { say } from "./notify";

export { Details, Problem } from "@/ui";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: "primary" | "plain" | "danger";
  // Shows a spinner and blocks clicks while an action runs.
  busy?: boolean;
};

const VARIANT = { primary: "default", plain: "outline", danger: "destructive-outline" } as const;

export function Button({ kind = "plain", ...rest }: ButtonProps) {
  return <KitButton variant={VARIANT[kind]} {...rest} />;
}

// pct is 0..1; without it the bar runs with no figure.
export function Progress({ pct, label }: { pct?: number; label?: string }) {
  const known = typeof pct === "number" && Number.isFinite(pct);
  return <KitProgress value={known ? Math.min(1, Math.max(0, pct)) * 100 : null} aria-label={label} />;
}

// rename = the title can be changed in place: label = the box's name ("Tên bài"), name = what is
// changed (the title may say more: the letter set), save = sends the new one; same = asked as the
// box opens: what says why a name is red (one already used), without refusing it
// (a refusal is shown under the box, in the server's words).
export type Rename = { label: string; name: string; same?: () => Promise<(name: string) => string | undefined>; save: (name: string) => Promise<unknown> };

// Every page's frame: the title (actions on the right), sub = a line under it (whose video, how much is left), then
// the content. stickyHead = the head (title, actions, Lưu, and the line under them) stays in view under the top bar
// (61px) while the window scrolls; --page-top is then where it ends, for what sticks or scrolls under it. The room under the content keeps the Claude bubble (bottom right, 80px high) off its last buttons.
export function Page({
  title,
  actions,
  rename,
  sub,
  stickyHead = false,
  children,
}: {
  title: string;
  actions?: ReactNode;
  rename?: Rename;
  sub?: ReactNode;
  stickyHead?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} · Xưởng video ABC`;
  }, [title]);
  const main = useRef<HTMLElement>(null);
  const head = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = head.current;
    if (!stickyHead || !el) return;
    const measure = () => main.current?.style.setProperty("--page-top", `${61 + el.offsetHeight}px`);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [stickyHead]);
  const titleRow = (
    <div className={cn("flex items-center gap-4", !stickyHead && "mb-6")}>
      {rename ? <TitleEdit title={title} rename={rename} /> : <PageTitle>{title}</PageTitle>}
      {actions ? <div className="ml-auto flex gap-2.5">{actions}</div> : null}
    </div>
  );
  const subClass = "flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground";
  return (
    <main ref={main} className={cn("mx-auto max-w-[1160px] px-8 pb-28", stickyHead ? "pt-4" : "pt-8")}>
      {stickyHead ? (
        <div ref={head} className="sticky top-[61px] z-5 -mx-8 mb-2 bg-background px-8 py-2">
          {titleRow}
          {sub ? <div className={subClass}>{sub}</div> : null}
        </div>
      ) : (
        <>
          {titleRow}
          {sub ? <div className={cn("-mt-4 mb-5", subClass)}>{sub}</div> : null}
        </>
      )}
      {children}
    </main>
  );
}

// While a page's data loads, before its title is known: grey blocks where the title, the main column and the side
// column will be.
export function PageLoading() {
  return (
    <main className="mx-auto max-w-[1160px] px-8 pt-9 pb-28" aria-busy>
      <Skeleton className="mb-3 h-9 w-72" />
      <Skeleton className="mb-6 h-6 w-48" />
      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6">
        <Skeleton className="aspect-video w-full rounded-lg" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      </div>
    </main>
  );
}

function PageTitle({ children }: { children: string }) {
  return <h1 className="m-0 text-2xl leading-tight font-semibold">{children}</h1>;
}

// The title with "Đổi tên" beside it; Enter or Lưu sends the new name, Esc or Huỷ leaves it as it was.
const NAME_CHARS = 60;
function TitleEdit({ title, rename }: { title: string; rename: Rename }) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [same, setSame] = useState<((name: string) => string | undefined) | null>(null);
  const open = () => {
    setText(rename.name);
    rename.same?.().then((f) => setSame(() => f), () => {});
  };
  const used = text === null ? undefined : same?.(text);
  const edit = useRef<HTMLButtonElement>(null);
  // the focus goes back to "Đổi tên" once the box closes
  const editing = useRef(false);
  useEffect(() => {
    if (text === null && editing.current) edit.current?.focus();
    editing.current = text !== null;
  }, [text]);
  const close = () => {
    setText(null);
    setRefused(null);
  };
  const save = async () => {
    if (text === null || busy) return;
    const name = text.trim();
    if (name === rename.name) return close();
    setBusy(true);
    try {
      await rename.save(name);
      say(`Đã đổi tên thành “${name}”`);
      close();
    } catch (e) {
      const p = asProblem(e);
      setRefused(`${p.what} ${p.next}`);
    } finally {
      setBusy(false);
    }
  };
  if (text === null) {
    return (
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <PageTitle>{title}</PageTitle>
        <KitButton ref={edit} variant="link" size="inline" onClick={open}>
          Đổi tên
        </KitButton>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input
          className="h-auto min-h-11 py-2.5"
          aria-label={rename.label}
          value={text}
          maxLength={NAME_CHARS + 20}
          autoFocus
          // read only while the name is sent: the focus stays in the box, for a refusal to be fixed there
          readOnly={busy}
          aria-busy={busy || undefined}
          aria-invalid={used ? true : undefined}
          onChange={(e) => {
            setText(e.target.value);
            setRefused(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
        />
        <Button kind="primary" type="submit" busy={busy}>
          Lưu
        </Button>
        <Button disabled={busy} onClick={close}>
          Huỷ
        </Button>
      </form>
      {(refused ?? used) ? (
        <p className="m-0 basis-full text-sm text-destructive" role="alert">
          {refused ?? used}
        </p>
      ) : null}
    </div>
  );
}

// Asks once more before something that cannot be undone. Shown while `open` is true; Esc or `no` = onNo. The focus
// starts on `no` and goes back, after, to where it was before the question (unless the answer has put it somewhere
// else, as "Đặt tên khác" does). One answer per question: once yes or no is given, the rest (a double click, a held
// Enter) is ignored until the question is asked again.
export function Confirm({
  open,
  title,
  children,
  yes,
  no = "Thôi",
  onYes,
  onNo,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  yes: string;
  no?: string;
  onYes: () => void;
  onNo: () => void;
}) {
  const back = useRef<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const answered = useRef(false);
  useLayoutEffect(() => {
    if (open) answered.current = false;
  }, [open]);
  const answer = (then: () => void) => {
    if (answered.current || !open) return;
    answered.current = true;
    then();
  };
  return (
    <AlertDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) answer(onNo);
      }}
    >
      <AlertDialogContent
        // as wide as its text (up to 480px), as the question always was
        className="w-auto"
        // without a text under the title there is nothing to describe the question by
        {...(children ? {} : { "aria-describedby": undefined })}
        onOpenAutoFocus={() => {
          back.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        ref={box}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          const now = document.activeElement;
          if (!now || now === document.body || box.current?.contains(now)) back.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {children ? (
            <AlertDialogDescription asChild>
              <div className="flex flex-col items-start gap-3">{children}</div>
            </AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{no}</AlertDialogCancel>
          <KitButton variant="destructive" onClick={() => answer(onYes)}>
            {yes}
          </KitButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Why a Claude button is greyed out, and where to fix it: "Máy này chưa có Claude Code: xem cách sửa ở Cài đặt."
export function ClaudeMissing({ claude }: { claude: ClaudeState }) {
  return (
    <>
      {claude.reason === "login" ? "Claude Code trên máy này chưa đăng nhập" : "Máy này chưa có Claude Code"}: xem cách sửa ở{" "}
      <TextLink href="#/settings">Cài đặt</TextLink>.
    </>
  );
}

// "Hỏi Claude về …": opens the bubble's panel on a new chat with what it is about set (nothing is sent yet; the Claude
// page itself, which has no bubble, opens it as a page); greyed out, with where to fix it,
// while Claude Code is missing or not logged in.
export function AskClaude({ about, label, className }: { about: ChatAbout; label: string; className?: string }) {
  const claude = useClaude();
  const ready = claude?.ready === true;
  return (
    <span className={cn("flex flex-col gap-1", className)}>
      <KitButton variant="ghost" className="w-full" disabled={!ready} onClick={() => {
          if (!askInBubble(about)) location.hash = askAboutHash(about);
        }}>
        {label}
      </KitButton>
      {claude && !ready ? (
        <span className="text-sm text-muted-foreground">
          <ClaudeMissing claude={claude} />
        </span>
      ) : null}
    </span>
  );
}
