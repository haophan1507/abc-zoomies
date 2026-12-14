// Where the person is, for a question asked from the Claude bubble: the page's #/… and what the page adds that its
// hash does not hold (the step of "Làm video mới" and what is chosen there, e.g. "#/new?step=set&format=abc&script=x").
// The server turns it into a few lines of facts for Claude, and into the hints of an empty chat.
import { useSyncExternalStore } from "react";

// what the page at `hash` adds: only while that page is the one open
let extra = { hash: "", query: "" };
const watchers = new Set<() => void>();

// The page's own part (a query without "?"; "" = none), set again as its state changes and cleared as it closes.
export function setWhere(query: string): void {
  const hash = location.hash || "#/";
  if (query === extra.query && hash === extra.hash) return;
  extra = { hash, query };
  for (const w of watchers) w();
}

const subscribe = (cb: () => void) => {
  watchers.add(cb);
  window.addEventListener("hashchange", cb);
  return () => {
    watchers.delete(cb);
    window.removeEventListener("hashchange", cb);
  };
};

const current = () => {
  const hash = location.hash || "#/";
  if (!extra.query || extra.hash !== hash) return hash;
  return `${hash}${hash.includes("?") ? "&" : "?"}${extra.query}`;
};

export function useWhere(): string {
  return useSyncExternalStore(subscribe, current);
}

// The chat the bubble's panel shows while it is open: a notice of its answer is then not needed (App.tsx).
let panelChat: string | null = null;
export const setPanelChat = (id: string | null) => void (panelChat = id);
export const shownInPanel = () => panelChat;
