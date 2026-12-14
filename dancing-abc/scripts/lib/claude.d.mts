// Types for claude.mjs, so the app server (TypeScript) can import it.
export type ClaudeTools = "none" | "read" | "edit";
export type ClaudeSession = { id: string; resume: boolean };
export type ClaudeToolUse = { name: string; input: Record<string, unknown> };
export type ClaudeFailure = { ok: false; reason: "missing" | "login" | "limit" | "nosession" | "failed"; detail: string; stopped?: "turns" | "time"; denied?: ClaudeToolUse[] };
export declare const CLAUDE_PROBLEMS: Record<"missing" | "login" | "limit", { text: string; fix: string }>;
export declare function claudeCommand(): { file: string; pre: string[] } | null;
export declare function claudeEnv(): NodeJS.ProcessEnv;
export declare const FORBIDDEN: string[];
export declare function forbiddenRe(pattern: string): RegExp;
export declare const EDIT_TURNS: number;
export declare function claudeArgs(tools: ClaudeTools, session?: ClaudeSession): string[];
export declare function askClaude(opts: {
  prompt: string;
  tools: ClaudeTools;
  session?: ClaudeSession;
  signal?: AbortSignal;
  onText?: (t: string) => void;
  onTool?: (t: ClaudeToolUse) => void;
}): Promise<{ ok: true; text: string; denied?: ClaudeToolUse[] } | ClaudeFailure>;
export declare function claudeStatus(): Promise<{ ready: boolean; reason?: "missing" | "login"; version?: string }>;
