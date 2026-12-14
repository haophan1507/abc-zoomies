// The live connection: one EventSource on /api/events shared by the whole page. It reconnects by
// itself; after a reconnect every useLive loads its state again, since messages sent while the
// page was cut off are lost.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

type Listener = (data: unknown) => void;

const topics = new Map<string, Set<Listener>>();
const reloads = new Set<() => void>();
const watchers = new Set<() => void>();

let source: EventSource | null = null;
// Optimistic until the first failure, so the page does not flash "stopped" while it opens.
let connected = true;
let opened = false;
let retry: ReturnType<typeof setTimeout> | null = null;
// The server restarts itself after Claude changed its code: it says so first ("restarting"), and a stream that drops
// soon after a Claude turn ended is taken for the same. Over once the stream is back.
let restarting = false;
let turnEnded = 0;
const RESTART_AFTER_TURN = 30_000;

function setConnected(v: boolean) {
  if (connected === v) return;
  connected = v;
  for (const w of watchers) w();
}

function setRestarting(v: boolean) {
  if (restarting === v) return;
  restarting = v;
  for (const w of watchers) w();
}

// a chat turn that ended (the server may restart right after it)
function onChat(e: MessageEvent<string>) {
  try {
    const d = JSON.parse(e.data) as { state?: string } | null;
    if (d?.state && d.state !== "waiting" && d.state !== "writing") turnEnded = Date.now();
  } catch {
    // not one of the server's messages
  }
}

function dispatch(e: MessageEvent<string>) {
  let data: unknown = null;
  try {
    data = JSON.parse(e.data);
  } catch {
    return;
  }
  for (const l of topics.get(e.type) ?? []) l(data);
}

function connect() {
  if (source) return;
  const s = new EventSource("/api/events");
  source = s;
  for (const t of topics.keys()) s.addEventListener(t, dispatch);
  s.addEventListener("restarting", () => setRestarting(true));
  s.addEventListener("chat", onChat);
  s.onopen = () => {
    const again = opened;
    opened = true;
    setConnected(true);
    setRestarting(false);
    if (again) for (const r of reloads) r();
  };
  s.onerror = () => {
    if (Date.now() - turnEnded < RESTART_AFTER_TURN) setRestarting(true);
    setConnected(false);
    // The browser retries a dropped stream by itself; a refused one (CLOSED) it gives up on.
    if (s.readyState === EventSource.CLOSED) {
      s.close();
      source = null;
      retry ??= setTimeout(() => {
        retry = null;
        connect();
      }, 2000);
    }
  };
}

function subscribe(topic: string, l: Listener, reload: () => void): () => void {
  connect();
  let set = topics.get(topic);
  if (!set) {
    set = new Set();
    topics.set(topic, set);
    source?.addEventListener(topic, dispatch);
  }
  set.add(l);
  reloads.add(reload);
  return () => {
    set.delete(l);
    reloads.delete(reload);
  };
}

// Whether the page can hear the server right now.
export function useConnected(): boolean {
  return useSyncExternalStore(
    (cb) => {
      connect();
      watchers.add(cb);
      return () => watchers.delete(cb);
    },
    () => connected,
  );
}

// Whether the server is restarting itself (after Claude changed it): the page waits for it, then reads everything again.
export function useRestarting(): boolean {
  return useSyncExternalStore(
    (cb) => {
      connect();
      watchers.add(cb);
      return () => watchers.delete(cb);
    },
    () => restarting,
  );
}

// Calls `fn` with every message on `topic` while the component is shown.
export function useTopic(topic: string, fn: (data: unknown) => void): void {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  useEffect(() => subscribe(topic, (data) => ref.current(data), () => {}), [topic]);
}

// Calls `fn` each time the connection comes back after it was lost (messages sent meanwhile are lost: load again).
export function useReconnect(fn: () => void): void {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    connect();
    const r = () => ref.current();
    reloads.add(r);
    return () => {
      reloads.delete(r);
    };
  }, []);
}

// What a topic's message does to the state: changes it (`merge`), or only says it changed, so the
// whole state is loaded again ("reload").
export type OnMessage<T> = ((state: T, data: unknown) => T) | "reload";

// Like useLive, for several topics, and with the error of the last load: state from `initial()`,
// changed by each topic's message as `on` says. Loads asked for while one runs come as one more load.
export function useLiveState<T>(initial: () => Promise<T>, on: Record<string, OnMessage<T>>): { data?: T; error?: unknown } {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({});
  const fns = useRef({ initial, on });
  useLayoutEffect(() => {
    fns.current = { initial, on };
  });
  const key = Object.keys(on).sort().join(",");

  useEffect(() => {
    let alive = true;
    let loading = false;
    let again = false;
    let pending: [string, unknown][] = [];
    const apply = (s: T, topic: string, data: unknown): T => {
      const m = fns.current.on[topic];
      return typeof m === "function" ? m(s, data) : s;
    };

    const load = () => {
      if (loading) {
        again = true;
        return;
      }
      loading = true;
      again = false;
      pending = [];
      const done = () => {
        loading = false;
        if (again) load();
        return !again;
      };
      fns.current.initial().then(
        (v) => {
          if (!alive || !done()) return;
          const queued = pending;
          pending = [];
          setState({ data: queued.reduce<T>((s, [t, d]) => apply(s, t, d), v) });
        },
        (error: unknown) => {
          if (alive && done()) setState((s) => ({ data: s.data, error }));
        },
      );
    };

    const offs = key
      .split(",")
      .filter(Boolean)
      .map((topic) =>
        subscribe(
          topic,
          (data) => {
            if (fns.current.on[topic] === "reload") load();
            else if (loading) pending.push([topic, data]);
            else setState((s) => (s.data === undefined ? s : { ...s, data: apply(s.data, topic, data) }));
          },
          load,
        ),
      );
    load();
    return () => {
      alive = false;
      for (const off of offs) off();
    };
  }, [key]);

  return state;
}

// State that starts from `initial()` and changes with every message on `topic`. Messages that
// come while `initial()` is still loading are applied once it has.
export function useLive<T>(topic: string, initial: () => Promise<T>, merge: (state: T, data: unknown) => T): T | undefined {
  const [state, setState] = useState<T>();
  // The latest functions, without subscribing again each time the caller passes new ones.
  const fns = useRef({ initial, merge });
  useLayoutEffect(() => {
    fns.current = { initial, merge };
  });

  useEffect(() => {
    let alive = true;
    let loading = 0;
    let pending: unknown[] = [];

    const load = () => {
      const n = ++loading;
      pending = [];
      fns.current.initial().then(
        (v) => {
          if (!alive || n !== loading) return;
          const queued = pending;
          pending = [];
          loading = 0;
          setState(queued.reduce<T>((s, d) => fns.current.merge(s, d), v));
        },
        (err: unknown) => {
          if (alive && n === loading) loading = 0;
          console.error(err);
        },
      );
    };

    const off = subscribe(
      topic,
      (data) => {
        if (loading) pending.push(data);
        else setState((s) => (s === undefined ? s : fns.current.merge(s, data)));
      },
      load,
    );
    load();
    return () => {
      alive = false;
      off();
    };
  }, [topic]);

  return state;
}
