// Types for ledger.mjs, so the app server (TypeScript) can import it.
/** a row of the tab "Video"; dates in milliseconds, or whatever text someone wrote there */
export type VideoRow = {
  key: string;
  title?: string;
  set?: string;
  format?: string;
  machines?: string;
  renderedAt?: number | string;
  length?: string;
  yt?: string;
  ytAt?: number | string;
  posted?: boolean;
  link?: string;
  note?: string;
  hidden?: boolean;
};
export type RenderRow = {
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
/** what the person fills in */
export type Edit = Partial<Pick<VideoRow, "posted" | "link" | "note" | "hidden">>;
/** fill = only into an empty cell; have = whether this machine has the 1080p file */
export type Patch = { key: string; values?: Partial<VideoRow>; fill?: Edit; have?: boolean };
export type Ask = {
  machine: { name: string; was?: string };
  tz?: string;
  videos?: Patch[];
  renders?: RenderRow[];
  edits?: { key: string; values: Edit }[];
};
export declare const CODE_VERSION: number;
export declare class LedgerError extends Error {
  constructor(reason: string, detail?: string);
  reason: string;
  what: string;
  next: string;
  detail: string;
}
export declare const sheetIdOf: (link: string) => string | null;
export declare const isWebApp: (url: string, local?: boolean) => boolean;
export declare const codeFor: (sheetId: string) => string;
export declare function exchange(url: string, body: Ask, ms?: number): Promise<{ version: number; sheetUrl: string; videos: VideoRow[]; renders: RenderRow[] }>;
