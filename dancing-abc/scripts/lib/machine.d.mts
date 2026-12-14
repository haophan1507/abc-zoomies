// Types for machine.mjs, so the app server (TypeScript) can import it.
export declare const dataDir: string;
export declare function originalFile(formatId: string, scriptId: string): string;
export declare function defaultConcurrency(): number;
export declare function readMachine(): { concurrency: number; port: number };
export declare function writeMachine(patch: { concurrency?: number; port?: number }): void;
