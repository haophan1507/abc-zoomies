// The contract of a video format: one kind of video (a song, a quiz, …) that turns a script and a letter set into a video.
// A format lives in src/formats/<id>/ and is registered in src/formats/registry.ts. It may use the kit and the letter sets,
// never another format. Its command-line side (checks before a render, picking a set, a prepare step) is in <id>/cli.ts.
import type React from "react";
import type { z } from "zod";
import type { SetDef } from "../kit/types";
import type { ThumbLook } from "../sets/thumbs";
import type { ReviewProblem } from "./cliTypes";

/** a script that ships with the project, shown in the Studio as `<format>-<id>-<set>`; source = its file, for error messages */
export type LibraryItem = { id: string; script: unknown; set: string; options?: Record<string, unknown>; source?: string };

export type VideoProps<Script, Options> = { script: Script; set: SetDef; options: Options; /** Studio only: show what the script says is playing */ debug: boolean };

/** name = the script's name as the app shows it; look = the letter set's colors and name for a thumbnail */
export type ThumbnailProps<Script, Options> = { script: Script; scriptId: string; name: string; set: SetDef; options: Options; look: ThumbLook };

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
  /**
   * the picture a video gets on YouTube, drawn over the set's backdrop (1920x1080, one frame; parts in kit/thumb.tsx).
   * It must tell the format's scripts apart, and show only what is in the video. A format that has one says
   * `thumbnail: true` in its cli.ts too.
   */
  Thumbnail?: React.FC<ThumbnailProps<Script, Options>>;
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
  /** the pictures of words (public/words) for a screen that shows them; absent = the page has none to give */
  pictures?: WordPictures;
};

/**
 * the word pictures as the app's page has them, and what a review screen can do with them. They are not part of the
 * script: a change is written at once (no Lưu) and shows in the preview at once. Words are picture names (wordKey).
 */
export type WordPictures = {
  /** the address of the word's picture for a thumbnail; null = it has none */
  src: (word: string) => string | null;
  /** a picture the last change replaced or took away is kept: restore brings it back */
  hasPrevious: (word: string) => boolean;
  /** Claude and the word: waiting its turn, drawing it now, or its last drawing was refused ("failed"); null = none of these */
  claude: (word: string) => "waiting" | "drawing" | "failed" | null;
  /** a file action of the word's is under way */
  busy: (word: string) => boolean;
  /** several words being drawn: the one now, as k of n, and the way to stop (what is drawn stays); null = none */
  batch: { word: string; k: number; n: number; stop: () => void } | null;
  /** why Claude cannot draw on this machine now, with the way to fix it (the page's words and link); null = it can */
  claudeOff: React.ReactNode | null;
  /** what the last drawing job or file action could not do (word = the picture it was for); null = nothing */
  problem: { what: string; next: string; word?: string } | null;
  draw: (words: string[]) => void;
  choose: (word: string, file: File) => void;
  restore: (word: string) => void;
  remove: (word: string) => void;
};
