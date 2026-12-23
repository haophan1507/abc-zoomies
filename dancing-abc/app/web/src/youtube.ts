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

// --- the channel's videos (app/server/youtubeChannel.ts) ---

export type ChannelVideo = {
  id: string;
  title: string;
  tags: string[];
  uploadedAt: number;
  thumb?: string;
  views: number;
  state: "processing" | "failed" | "private" | "scheduled" | "unlisted" | "public" | "gone";
  publishAt?: number;
  failure?: string;
};
export type YoutubeView = {
  connection: YoutubeConnection;
  fetchedAt?: number;
  refreshing: boolean;
  error?: { what: string; next: string };
  // a video's key (its id, ghep/<…> for a compilation, short/<…> for a Short) -> its uploads, newest first
  byKey: Record<string, { videos: ChannelVideo[]; remade: boolean; job?: string }>;
  elsewhere: ChannelVideo[];
  untagged: ChannelVideo[];
  // the videos waiting to go up, or going up
  uploading: { key: string; title: string }[];
};

export function useYoutube(): { data?: YoutubeView; error?: unknown; reload: () => void } {
  const [state, setState] = useState<{ data?: YoutubeView; error?: unknown }>({});
  const asked = useRef(0);
  const load = useCallback(() => {
    const n = ++asked.current;
    api.get<YoutubeView>("/api/youtube").then(
      (data) => n === asked.current && setState({ data }),
      (error: unknown) => n === asked.current && setState((s) => ({ ...s, error })),
    );
  }, []);
  useEffect(load, [load]);
  useTopic("youtube", load);
  useTopic("jobs", load);
  useReconnect(load);
  return { ...state, reload: load };
}

// A compilation's key, as the server makes it (compilations.ts keyOf).
export const compilationKey = (id: string) => `ghep/${id.slice(0, 8)}`;
export const publishHash = (key: string) => `#/publish/${key.split("/").map(encodeURIComponent).join("/")}`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
export const studioUrl = (id: string) => `https://studio.youtube.com/video/${encodeURIComponent(id)}/edit`;

// "thứ Sáu, 19/12/2026, 19:00"
export const fullTime = (at: number) =>
  new Date(at).toLocaleString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
// "19:00, 19/12"
const shortTime = (at: number) => {
  const d = new Date(at);
  return `${d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}, ${d.getDate()}/${d.getMonth() + 1}`;
};

/** where a video is on the channel, in a few words */
export function stateText(v: ChannelVideo): string {
  switch (v.state) {
    case "processing":
      return "YouTube đang xử lý";
    case "failed":
      return "YouTube không nhận video này";
    case "private":
      return "Riêng tư, chưa hẹn giờ";
    case "scheduled":
      return `Công khai lúc ${shortTime(v.publishAt ?? 0)}`;
    case "unlisted":
      return "Không công khai (ai có đường dẫn mới xem được)";
    case "public":
      return `Đã công khai · ${v.views.toLocaleString("vi-VN")} lượt xem`;
    case "gone":
      return "Đã gỡ khỏi kênh";
  }
}
