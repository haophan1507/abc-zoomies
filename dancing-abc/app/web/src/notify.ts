// Browser notifications for jobs that end while the person looks at something else. The browser
// asks for permission only after a click, so the page asks the first time a job is made.

const supported = typeof window !== "undefined" && "Notification" in window;

// Call from the click that makes a job: asks once, does nothing after an answer.
export function askToNotify(): void {
  if (supported && Notification.permission === "default") void Notification.requestPermission();
}

// Shown only once the person has allowed it; a click brings the page forward at `hash`.
export function notify(title: string, body: string, hash?: string): void {
  if (!supported || Notification.permission !== "granted") return;
  const n = new Notification(title, { body, lang: "vi" });
  n.onclick = () => {
    window.focus();
    if (hash) location.hash = hash;
    n.close();
  };
}
