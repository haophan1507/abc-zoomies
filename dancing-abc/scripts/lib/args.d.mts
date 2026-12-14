// Types for the parts of args.mjs the app server (TypeScript) imports.
import type { FormatCli, SetInfo } from "../../src/formats/cliTypes.ts";

export declare const root: string;
export declare function setIds(): string[];
export declare function expandSets(arg: string, ids: string[]): string[];
export declare function setInfos(): Promise<SetInfo[]>;
export declare function flagsOf(argv: string[], valued: string[]): { opt(name: string): string | undefined; flag(name: string): boolean; rest: string[] };
export declare function resolveScript(cli: FormatCli<unknown>, name: string): { scriptId: string; script: unknown };
