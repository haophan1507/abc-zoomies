// What the pages read about the shared book of videos (app/server/ledger.ts).
import { api } from "./api";
import { useLiveState } from "./live";

export type LedgerVideo = {
  key: string;
  title?: string;
  set?: string;
  format?: string;
  machines?: string;
  // a time in milliseconds, or whatever text someone wrote in the Sheet
  renderedAt?: number | string;
  length?: string;
  yt?: string;
  ytAt?: number | string;
  posted?: boolean;
  link?: string;
  note?: string;
  hidden?: boolean;
  // the 1080p file is on this machine; the video has a page here
  here: boolean;
  page: boolean;
};
export type LedgerRender = {
  id: string;
  at: number | string;
  kind: string;
  title: string;
  set: string;
  options: string;
  length: string;
  file: string;
  size: string;
  took: string;
  machine: string;
};
export type Ledger = {
  connected: boolean;
  name: string;
  sheetUrl: string | null;
  syncedAt: number | null;
  // the script in the Sheet is of an older version
  oldCode: boolean;
  problem: { what: string; next: string; detail?: string } | null;
  videos: LedgerVideo[];
  // newest first
  renders: LedgerRender[];
};

export const useLedger = () => useLiveState<Ledger>(() => api.get<Ledger>("/api/ledger"), { ledger: "reload", videos: "reload" });
