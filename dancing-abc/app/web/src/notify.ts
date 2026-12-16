// What the page tells the person about what they did and what ended, in a box on the page (the kit's toast) that stays
// when another page is opened. While the page is not in front, what ended is also a browser notification: the browser
// asks for permission only after a click, so the page asks the first time a job is made.
import { toast } from "@/ui";

const supported = typeof window !== "undefined" && "Notification" in window;

// Call from the click that makes a job: asks once, does nothing after an answer.
export function askToNotify(): void {
  if (supported && Notification.permission === "default") void Notification.requestPermission();
}

// body: a second line; hash + label: a button that opens that page; id: a later one with the same id takes its place.
type More = { body?: string; hash?: string; label?: string; id?: string };

const options = ({ body, hash, label, id }: More) => ({
  ...(id ? { id } : {}),
  ...(body ? { description: body } : {}),
  ...(hash ? { action: { label: label ?? "Xem", onClick: () => void (location.hash = hash) } } : {}),
});

// An action that went well: every button whose result is not plain to see where it was pressed says so with this.
export function say(text: string, more: More = {}): void {
  toast.success(text, { ...options(more), duration: 5000 });
}

// A refusal, for a button that may be far from where the page shows the problem itself.
export function sayProblem(p: { what: string; next: string }): void {
  toast.error(p.what, { description: p.next, duration: 10_000 });
}

// Jobs that went into the queue, by their titles. old: the file there already, which stays until the new one is ready.
export function sayQueued(titles: string[], old = false): void {
  if (!titles.length) return;
  say(titles.length === 1 ? "Đã đưa vào hàng đợi" : `Đã đưa ${titles.length} việc vào hàng đợi`, {
    body: `${titles.length === 1 ? `${titles[0]}. ` : ""}${old ? "Bản cũ vẫn xem được tới khi bản mới làm xong." : "Xong sẽ báo ở đây."}`,
    hash: "#/queue",
    label: "Xem hàng đợi",
  });
}

// What ended while the person did something else. quiet: the browser notification makes no sound.
export function notify(title: string, body: string, hash?: string, { quiet = false, failed = false } = {}): void {
  const here = location.hash || "#/";
  (failed ? toast.error : toast.success)(title, { ...options({ body, hash: hash === here ? undefined : hash }), duration: failed ? 20_000 : 10_000 });
  if (document.visibilityState === "visible" && document.hasFocus()) return;
  if (!supported || Notification.permission !== "granted") return;
  const n = new Notification(title, { body, lang: "vi", silent: quiet });
  n.onclick = () => {
    window.focus();
    if (hash) location.hash = hash;
    n.close();
  };
}
