// Types for renderlog.mjs, so the app server (TypeScript) can import it.
import type { FormatCli } from "../../src/formats/cliTypes.ts";

/** a readable chip of one option: key = the option (or flag), name = its label, value = the raw value as text, text = what the page shows */
export type OptionChip = {
  key: string;
  name: string;
  value: string;
  text: string;
};
/** one successful render; fields beyond these may come from newer versions */
export type RenderEntry = {
  at: string;
  kind: "draft" | "final" | "compilation";
  format?: string;
  formatTitle?: string;
  script?: string;
  set?: string;
  setTitle?: string;
  options?: Record<string, unknown>;
  flags?: Record<string, string | boolean>;
  readable?: OptionChip[];
  file: string;
  seconds?: number;
  frames?: number;
  fps?: number;
  width?: number;
  height?: number;
  bytes?: number;
  renderSeconds?: number;
  commit?: string | null;
  [key: string]: unknown;
};

export declare const LOG_VERSION: number;
export declare const logFile: () => string;
export declare const LOG_NAME: string;
export declare const readLog: () => {
  entries: RenderEntry[];
};
export declare const shareLog: (what?: string) => string | null;
export declare const removeRenders: (gone: (e: RenderEntry, line: string) => boolean) => string[];
export declare const codeCommit: () => string | null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any format's contract
export declare const readableOptions: (
  cli: FormatCli<any> | undefined,
  options: Record<string, unknown>,
  typed?: Record<string, string | boolean>,
) => OptionChip[];
export declare const appendRender: (
  entry: Omit<RenderEntry, "at">,
) => string | null;
