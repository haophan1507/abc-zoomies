// The contract of a video format: one kind of video (a song, a quiz, …) that turns a script and a letter set into a video.
// A format lives in src/formats/<id>/ and is registered in src/formats/registry.ts. It may use the kit and the letter sets,
// never another format. Its command-line side (checks before a render, picking a set, a prepare step) is in <id>/cli.ts.
import type React from "react";
import type { z } from "zod";
import type { SetDef } from "../kit/types";
import type { ReviewProblem } from "./cliTypes";

/** a script that ships with the project, shown in the Studio as `<format>-<id>-<set>`; source = its file, for error messages */
export type LibraryItem = { id: string; script: unknown; set: string; options?: Record<string, unknown>; source?: string };

export type VideoProps<Script, Options> = { script: Script; set: SetDef; options: Options; /** Studio only: show what the script says is playing */ debug: boolean };

export type Format<Script = unknown, Options extends Record<string, unknown> = Record<string, unknown>> = {
  /** lower-case word, also the composition id and the first argument of `npm run render` */
  id: string;
  /** Vietnamese name for messages and the guide */
  title: string;
  /** the script file (JSON) of one video */
  schema: z.ZodType<Script>;
  /** what a video of this format can be told besides its script and set */
  options: z.ZodType<Options>;
  defaultOptions: Options;
  /** the smallest valid script: what the `<format>` composition opens with when no library script can be read */
  sample: Script;
  /** mistakes in a script the user can fix, in Vietnamese; empty = fine. Root draws them as a red banner over the video. */
  problems: (script: Script) => string[];
  /** remarks that need the script and the set together; printed when the composition opens */
  warnings?: (script: Script, set: SetDef) => string[];
  /** refuses options the schema cannot judge (an id that does not exist), naming what exists */
  checkOptions?: (options: Options) => void;
  durationFrames: (script: Script, fps: number) => number;
  Video: React.FC<VideoProps<Script, Options>>;
  library: LibraryItem[];
};

/**
 * what the app's review page gives a format's review screen (src/formats/review.ts): the script being edited and its
 * problems; sec = where the preview is playing; seek/play move it (play pauses by itself at toSec); focus = a line to scroll to
 */
export type ReviewProps<Script> = {
  script: Script;
  onChange: (next: Script) => void;
  problems: ReviewProblem[];
  sec: number;
  seek: (sec: number) => void;
  play: (fromSec: number, toSec?: number) => void;
  focus?: number;
  /**
   * lines Claude changed (the page's assists), until the script is saved or discarded: their index in the script as it
   * came, and the tag to show on them. Edits after that move lines around: the screen follows the lines, not the numbers.
   */
  marked?: { lines: number[]; tag: string };
};
