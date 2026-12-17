// Types for files.mjs, so the app server (TypeScript) can import it.
export declare const isHeld: (err: unknown) => boolean;
export declare const retryHeld: <T>(fn: () => T) => T;
export declare const writeAtomic: (file: string, data: string | Uint8Array, mode?: number) => void;
