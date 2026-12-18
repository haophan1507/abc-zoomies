// Types for youtube.mjs, so the app server (TypeScript) can import it.
export type Hosts = { auth: string; token: string; revoke: string; api: string; upload: string };
export declare const GOOGLE: Hosts;
export declare class YoutubeError extends Error {
  constructor(reason: string, message?: string, status?: number);
  reason: string;
  status: number;
  what: string;
  next: string;
}
export type Client = { clientId: string; clientSecret?: string };
export type Channel = { id: string; title: string; thumb?: string; uploads: string };
export declare function readClient(json: string): Client;
export declare function authUrl(a: { client: Client; redirect: string; state: string; challenge: string }, hosts?: Hosts): string;
export declare function exchange(a: { client: Client; code: string; verifier: string; redirect: string }, hosts?: Hosts): Promise<{ refreshToken: string; accessToken: string }>;
export declare function revoke(refreshToken: string, hosts?: Hosts): Promise<void>;
export type Login = { url: string; done: Promise<{ refreshToken: string; channel: Channel }>; cancel: () => void };
export declare function startLogin(client: Client, o?: { hosts?: Hosts; timeoutMs?: number }): Promise<Login>;
export type Api = {
  hosts: Hosts;
  raw: (url: string, init?: RequestInit, signal?: AbortSignal, ms?: number) => Promise<Response>;
  call: <T>(method: string, path: string, query?: Record<string, string>, body?: unknown) => Promise<T>;
};
export declare function connect(client: Client, refreshToken: string, hosts?: Hosts): Api;
export declare function myChannel(api: Api): Promise<Channel | null>;
export declare function uploadVideo(api: Api, a: { file: string; snippet: object; status: object; onProgress?: (pct: number) => void; signal?: AbortSignal; waitMs?: number[] }): Promise<string>;
export declare function setCover(api: Api, id: string, jpeg: Uint8Array): Promise<void>;
export declare const MIN_AHEAD_MS: number;
export declare function setPublishAt(api: Api, id: string, at: number | null, now?: number): Promise<void>;
export declare function tagOf(key: string): string;
export declare function tagsLength(tags: string[]): number;
export declare function textProblems(t: { title: string; description: string; tags: string[] }): string[];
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
export declare function listChannel(api: Api, uploads: string, known?: string[], o?: { pages?: number; now?: number }): Promise<ChannelVideo[]>;
export declare function addTag(api: Api, id: string, tag: string): Promise<void>;
export type Playlist = { id: string; title: string; count: number; privacy: "public" | "unlisted" | "private" };
export declare function listPlaylists(api: Api): Promise<Playlist[]>;
export declare function addToPlaylist(api: Api, playlistId: string, videoId: string): Promise<void>;
