// Types for disk.mjs, so the app server (TypeScript) can import it.
export declare const sizeText: (bytes: number) => string;
export declare const freeBytes: (dir: string) => number | null;
export declare const spaceProblem: (dir: string, need: number) => string | null;
