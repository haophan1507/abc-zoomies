// Types for run.mjs, so the app server (TypeScript) can import it.
import type { SpawnSyncOptions, SpawnSyncReturns } from "node:child_process";
export declare const remotionBin: () => string;
export declare const runRemotion: (args: string[], opts?: SpawnSyncOptions) => SpawnSyncReturns<Buffer | string>;
