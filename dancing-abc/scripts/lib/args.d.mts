// Types for the parts of args.mjs the app server (TypeScript) imports.
import type { FormatCli, SetInfo } from "../../src/formats/cliTypes.ts";

export declare const root: string;
export declare function setIds(): string[];
export declare function expandSets(arg: string, ids: string[]): string[];
export declare function setInfos(): Promise<SetInfo[]>;
export declare const MIX_ID: string;
export declare const mixInfo: SetInfo;
export declare function completeIds(infos: SetInfo[]): string[];
export declare function withMix<F extends { opt(name: string): string | undefined; flag(name: string): boolean }>(flags: F, set: string, infos: SetInfo[]): F;
export declare function setInfoOf(infos: SetInfo[], id: string): SetInfo | undefined;
export declare function flagsOf(argv: string[], valued: string[]): { opt(name: string): string | undefined; flag(name: string): boolean; rest: string[] };
export declare function resolveScript(cli: FormatCli<unknown>, name: string): { scriptId: string; script: unknown };
