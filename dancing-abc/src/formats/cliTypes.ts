// The command-line side of a video format: what `npm run render` and `npm run make` need to know about it.
// Plain TypeScript (no React, no JSON imports, relative imports with the .ts extension) so the node scripts can load it.
// A format's own file is src/formats/<id>/cli.ts, registered in src/formats/cli.ts.
import type { z } from "zod";

/** a letter set as the scripts see it: words = what its pictures were drawn for (null = code-drawn); places = what its backdrop can draw; title = its name; kind = how its characters are drawn */
export type SetInfo = { id: string; words: string[] | null; places: string[]; title: string; kind: "sprite" | "glyph" | "solid" };
/** the options typed on the command line */
export type Flags = { opt: (name: string) => string | undefined; flag: (name: string) => boolean };
/** one value of a valued option as the app's page offers it: label = its name in plain words, hint = one line on what it does */
export type FlagChoice = { value: string; label: string; hint?: string };
/**
 * valued = takes a value (`--choreo zoom`); otherwise it is a switch (`--allow-missing`); help = its line in the command's usage.
 * For the app's page only (the command line ignores them): label = the option's name in plain words;
 * choices = the values a valued option offers (a valued option without them is not shown).
 */
export type FlagDef = { name: string; valued: boolean; help: string; label?: string; choices?: FlagChoice[] };
/** something to fix in a script, in words for the app's review page; line = index in the script's list of lines (none = about the whole script) */
export type ReviewProblem = { text: string; line?: number };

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
  /**
   * before a render: ok = go on; every message is printed. A draft may pass what a full render may not.
   * plain = the messages are for the app's page: no "LỖI:"/"Cảnh báo:" prefix, no command-line option, no Studio;
   * absent = the messages the command line prints.
   */
  gate: (a: { script: Script; scriptId: string; set: SetInfo; draft: boolean; flags: Flags; plain?: boolean }) => { ok: boolean; messages: string[] };
  /**
   * for the app's review page and board: pending = how many places the machine still guessed;
   * problems = what is wrong with a script that passes the schema (lines out of order, a line too short), in plain words
   */
  review?: { pending: (script: Script) => number; problems: (script: Script) => ReviewProblem[] };
  /** the text of a script file, as the app writes it after an edit (default: JSON.stringify(script, null, 2) + "\n") */
  stringify?: (script: Script) => string;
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
