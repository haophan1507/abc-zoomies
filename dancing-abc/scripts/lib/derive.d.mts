// Types for derive.mjs, so the app server (TypeScript) can import it.
import type { Flags, FormatCli } from "../../src/formats/cliTypes.ts";

export declare const VARIANTS: string;
export declare const derive: (
  cli: FormatCli<unknown>,
  scriptId: string,
  script: unknown,
  flags: Flags,
  onTemp?: (path: string) => void,
) => Promise<null | { problem: string; detail?: string } | { script: unknown; file: string; seconds: number; made: boolean }>;
