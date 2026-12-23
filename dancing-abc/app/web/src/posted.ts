// What was published or is about to be (app/server/posted.ts), and how near in days a letter set was used.
import { api } from "./api";
import { useLiveState } from "./live";
import type { ChannelVideo } from "./youtube";

export type Post = {
  id: string;
  kind: "video" | "short" | "compilation" | "other";
  key?: string;
  script?: string;
  set?: string;
  title: string;
  setTitle?: string;
  state: ChannelVideo["state"] | "queued";
  // when it went or goes public; 0 = no such time, or not known
  at: number;
  views?: number;
  videoId?: string;
  link?: string;
};
export type Posted = {
  // read from the channel; false = from the shared book
  fromChannel: boolean;
  connected: boolean;
  refreshing: boolean;
  error?: { what: string; next: string };
  scripts: { id: string; title: string; format: string }[];
  sets: { id: string; title: string; image?: string }[];
  // the latest first, those without a time last
  posts: Post[];
  made: Record<string, { here: boolean; machines: string }>;
  unknown: ChannelVideo[];
};

export const usePosted = () => useLiveState<Posted>(() => api.get<Posted>("/api/posted"), { youtube: "reload", ledger: "reload", videos: "reload", jobs: "reload" });

/** a set used this many days before or after a day is near it */
export const NEAR_DAYS = 3;

// The day of a time on this machine's calendar, as a number: days are counted, not hours.
export function dayOf(at: number): number {
  const d = new Date(at);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
}

/** whether viewers see it, or will at a time that is set: what makes its letter set "used" that day */
export const counts = (p: Post) => p.kind === "video" && p.at > 0 && (p.state === "public" || p.state === "scheduled" || p.state === "queued");

/** the days from `day` to a post: below 0 = before */
export const gapOf = (p: Post, day: number) => dayOf(p.at) - day;

/** "22/12", with the year when it is another one */
export function dateText(at: number): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}${d.getFullYear() === new Date().getFullYear() ? "" : `/${d.getFullYear()}`}`;
}

/** how far a post is from the day chosen; today = that day is today */
export function gapText(gap: number, today: boolean): string {
  if (gap === 0) return today ? "hôm nay" : "cùng ngày";
  if (today && gap === -1) return "hôm qua";
  if (today && gap === 1) return "ngày mai";
  return today ? (gap < 0 ? `${-gap} ngày trước` : `${gap} ngày nữa`) : gap < 0 ? `trước đó ${-gap} ngày` : `sau đó ${gap} ngày`;
}
