// Types for claude.mjs, so the app server (TypeScript) can import it.
export type ClaudeTools = "none" | "read";
export type ClaudeFailure = { ok: false; reason: "missing" | "login" | "limit" | "failed"; detail: string };
export declare const CLAUDE_PROBLEMS: Record<"missing" | "login" | "limit", { text: string; fix: string }>;
export declare function claudeCommand(): { file: string; pre: string[] } | null;
export declare function claudeEnv(): NodeJS.ProcessEnv;
export declare function claudeArgs(tools: ClaudeTools): string[];
export declare function askClaude(opts: {
  prompt: string;
  tools: ClaudeTools;
  signal?: AbortSignal;
  onText?: (t: string) => void;
  onTool?: (t: { name: string; input: Record<string, unknown> }) => void;
}): Promise<{ ok: true; text: string } | ClaudeFailure>;
export declare function claudeStatus(): Promise<{ ready: boolean; reason?: "missing" | "login"; version?: string }>;
