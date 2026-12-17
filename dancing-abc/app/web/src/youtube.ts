// What the pages read about the YouTube channel this machine is connected to (app/server/youtube.ts).
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useReconnect, useTopic } from "./live";

export type YoutubeChannel = { id: string; title: string; thumb?: string };
export type YoutubeConnection = {
  // none = no key file yet, client = nobody signed in, expired = the sign-in is no longer good
  state: "none" | "client" | "connected" | "expired";
  channel?: YoutubeChannel;
  login?: { url: string };
  confirm?: { channel: YoutubeChannel; replaces?: string };
  problem?: { what: string; next: string; detail?: string };
};

export function useYoutubeConnection(): { data?: YoutubeConnection; error?: unknown } {
  const [state, setState] = useState<{ data?: YoutubeConnection; error?: unknown }>({});
  // the answer to the last question asked counts
  const asked = useRef(0);
  const load = useCallback(() => {
    const n = ++asked.current;
    api.get<YoutubeConnection>("/api/youtube/connection").then(
      (data) => n === asked.current && setState({ data }),
      (error: unknown) => n === asked.current && setState((s) => ({ ...s, error })),
    );
  }, []);
  useEffect(load, [load]);
  useTopic("youtube", load);
  useReconnect(load);
  return state;
}
