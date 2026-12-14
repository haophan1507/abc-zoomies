// The command-line side of a video format: what `npm run render` and `npm run make` need to know about it.
// Plain TypeScript (no React, no JSON imports, relative imports with the .ts extension) so the node scripts can load it.
// A format's own file is src/formats/<id>/cli.ts, registered in src/formats/cli.ts.
import type { z } from "zod";

/** a letter set as the scripts see it: words = what its pictures were drawn for (null = code-drawn); places = what its backdrop can draw; title = its name; kind = how its characters are drawn */
export type SetInfo = { id: string; words: string[] | null; places: string[]; title: string; kind: "sprite" | "glyph" | "solid" };
/** the options typed on the command line */
export type Flags = { opt: (name: string) => string | undefined; flag: (name: string) => boolean };
/** valued = takes a value (`--choreo zoom`); otherwise it is a switch (`--allow-missing`) */
export type FlagDef = { name: string; valued: boolean; help: string };

export type FormatCli<Script = unknown> = {
  /** the id of the format in src/formats/registry.ts */
  id: string;
  /** the format's script schema (the same one as in its index): a script is checked before anything else reads it */
  schema: z.ZodType<Script>;
  /** folder of the scripts that ship with the project, from the project root; `npm run render -- <id> <name>` looks here */
  scriptsDir: string;
  /** the format's own options of `render` */
  flags: FlagDef[];
  /** what is wrong with the options as typed (an id that does not exist), naming what exists; checked before any slow step */
  checkFlags?: (flags: Flags) => string[];
  /** the options of a video (the format's `options`) for a script and a set */
  defaultOptions: (scriptId: string, set: string, flags: Flags) => Record<string, unknown>;
  /** before a render: ok = go on; every message is printed. A draft may pass what a full render may not. */
  gate: (a: { script: Script; scriptId: string; set: SetInfo; draft: boolean; flags: Flags }) => { ok: boolean; messages: string[] };
  /** the set of `--set auto` */
  pickSet: (script: Script, sets: SetInfo[], scriptId: string) => string;
  /**
   * `npm run make`: a step that makes the script from something else (a song: from an mp3) before rendering.
   * script = the node script to run, from the project root; it gets the arguments and the prepare flags as typed,
   * and `--json` from `make --json`: then it prints its progress as JSON lines (scripts/lib/events.mjs), ending in a `done`.
   * scriptId = the id of the script it will write (null = the arguments are not enough; `usage` is shown).
   * files = the files it will read, as typed: `make` refuses a missing one before the step starts.
   */
  prepare?: { script: string; usage: string; flags: FlagDef[]; scriptId: (rest: string[], flags: Flags) => string | null; files: (rest: string[], flags: Flags) => string[] };
};
