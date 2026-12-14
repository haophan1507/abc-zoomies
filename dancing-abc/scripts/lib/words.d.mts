// Types for words.mjs, so the app server (TypeScript) can import it.
export type WordIndex = Record<string, string>;
export declare function writeWordIndex(): { index: WordIndex; skipped: { file: string; why: string }[]; changed: boolean };
