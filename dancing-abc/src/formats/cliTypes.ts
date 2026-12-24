// The command-line side of a video format: what `npm run render` and `npm run make` need to know about it.
// Plain TypeScript (no React, no JSON imports, relative imports with the .ts extension) so the node scripts can load it.
// A format's own file is src/formats/<id>/cli.ts, registered in src/formats/cli.ts.
import type { z } from "zod";

/**
 * a letter set as the scripts see it: words = what its pictures were drawn for (null = code-drawn); places = what its
 * backdrop can draw; title = its name; kind = how its characters are drawn; missing = letters it has no picture of
 * (such a set cannot take part in the mixed set)
 */
export type SetInfo = { id: string; words: string[] | null; places: string[]; title: string; kind: "sprite" | "glyph" | "solid"; missing?: string[]; /** the mixed set only: the words of every set it can take letters from, by set id */ wordsOf?: Record<string, string[] | null> };
/** the options typed on the command line */
export type Flags = { opt: (name: string) => string | undefined; flag: (name: string) => boolean };
/**
 * one value of a valued option as the app's page offers it: label = its name in plain words, hint = one line on what it does;
 * image = a small picture of it, a file under public/ ("choices/song/letter-drop.jpg"); parts = for an option another
 * option refines (`presetOf`): what this value means in that option's parts (key -> the choices it takes there)
 */
export type FlagChoice = { value: string; label: string; hint?: string; image?: string; parts?: Record<string, string[]> };
/**
 * one part of a valued option made of parts: key = its name in the value, label/hint = its name and a line on it, choices =
 * what it can take, one or more (single = exactly one: the video has that moment once, a second would never show).
 * toggle = it is also offered as a switch among the switches: ticked while the part takes
 * any of `on`; ticking makes it `on`, unticking takes those away (`off` when nothing is left). Several videos made
 * together: ticked, all of them take `on`; not ticked, none is given it.
 * spread = how many of its choices a video takes when the new-video page shares them out among several videos made
 * together (each video a look of its own); absent = the part is not shared out.
 */
export type FlagPart = { key: string; label: string; hint?: string; choices: FlagChoice[]; single?: boolean; spread?: number; toggle?: { label: string; hint?: string; on: string[]; off: string[] } };
/**
 * valued = takes a value (`--choreo zoom`); otherwise it is a switch (`--allow-missing`); help = its line in the command's usage.
 * For the app's page only (the command line ignores them): label = the option's name in plain words;
 * choices = the values a valued option offers (a valued option without choices or parts is not shown).
 * more = shown under the page's "Tuỳ chỉnh", closed until opened; a switch of `more` (and a part's `toggle`) is in sight
 * above it, also when several videos are made together: it is then the same for all of them. hint = a line under it.
 * negated = a switch that turns something off: the page shows `label` ticked while the switch is absent.
 * parts = a valued option made of parts, each taking one or more of its choices, written "key:a+b,key2:c" (only the parts
 * that differ from the preset). presetOf = the valued option it refines: while it is absent, its parts are those of the
 * value chosen there (FlagChoice.parts; none chosen = `fallback`'s), and choosing a value there clears it.
 * fallback = for an option with choices: the one that applies, as far as the page can tell, when none is chosen;
 * option = the key of the format's options (defaultOptions) this one gives: a video's page reads there what applies.
 * none = the name of the list's first entry, no value, when it is a choice of its own ("Thường"; default: the format's own).
 * at = the step of the new-video page that offers it: "script" = with the script chosen (how it is sung), "set" = with the
 * mixed set (src/sets/mix.ts: its page picks it itself); absent = the drafts' step. A video's page offers every option.
 * needs = the switch without which this option does nothing: the page shows it only while that switch is on.
 * spread = the values the new-video page may share out, one each, among several videos made together ("Mỗi video một
 * kiểu khác nhau"), for an option left at its default: values that every set can take.
 */
export type FlagDef = {
  name: string;
  valued: boolean;
  help: string;
  label?: string;
  choices?: FlagChoice[];
  more?: boolean;
  hint?: string;
  negated?: boolean;
  parts?: FlagPart[];
  presetOf?: string;
  fallback?: string;
  option?: string;
  none?: string;
  at?: "script" | "set";
  needs?: string;
  spread?: string[];
};
/**
 * A script as some options make it from the one on disk (a song sung faster, or twice): the script a render gets instead,
 * whose sound is made from the script's own by ffmpeg (scripts/lib/derive.mjs makes it when needed and keeps it under
 * public/variants/, which git ignores). script = the derived script, given where its sound lies under public/;
 * sound.from = the script's own sound under public/, sound.filter = an ffmpeg filter graph from [0:a] to [o];
 * key = all that makes this one differ (options, cut points, the way it is made); seconds = how long its video lasts.
 */
export type Derived<Script> = { script: (audio: string) => Script; sound: { from: string; filter: string }; key: string; seconds: number };

/** something to fix in a script, in words for the app's review page; line = index in the script's list of lines (none = about the whole script) */
export type ReviewProblem = { text: string; line?: number };

/**
 * How the app's pages and server speak of a format's scripts (src/formats/<id>/cli.ts): every word a page shows about one
 * format comes from here, none is written in app/. Stored lower case, as said inside a sentence; capital() starts one.
 * The pages put them into sentences of their own ("Thêm bộ chữ khác cho <short> này", "Trả về bản <machine>").
 */
export type FormatWords = {
  /** a script, by its full name: "bài hát" (the first step of a new video, "<script> vẫn còn") */
  script: string;
  /** a script, as running text names it: "bài" ("<short> mới", "<short> đã có", "Tên <short>", "Thêm <short>: …" as a job) */
  short: string;
  /** the stage that made the script, first on the video page: "thêm bài hát" */
  newScript: string;
  /** the review step, on its buttons and stage (a format with `review`): "soát lời" */
  review?: string;
  /** what `review.pending` counts and `ReviewProblem.line` points at (a format with `review`): "câu" ("còn 3 <line> cần xem") */
  line?: string;
  /** what an edit of the script changes and the set's pictures must match: "lời" ("<content> được sửa", "hình khác <content> ở") */
  content: string;
  /**
   * who made the first version of a script, subject and verb: "máy nghe" ("bản <machine>", "lúc <machine> xong", "để <machine> lại").
   * The first save from the review page keeps that version so it can come back, with or without a prepare step.
   */
  machine: string;
};

/** "bài hát" -> "Bài hát": a word of FormatWords at the start of a sentence or a label */
export const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** [".mp3", ".wav", ".m4a"] -> ".mp3, .wav hoặc .m4a" */
export const orList = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} hoặc ${items[items.length - 1]}`);

/**
 * Something the app's review page can ask Claude to do with a script being edited ("Khớp lại lời"). The page shows label
 * on its button, sends = one line on what goes to Claude, inputLabel = the box the user fills. The server asks Claude
 * `prompt(script, input)` (Claude gets no tools) and gives the answer to `apply`, which trusts none of it: script = the
 * script to show as unsaved changes (the server checks it with the schema too), changed = which of its lines (index in
 * `script.lines`, a format with lines) are new or changed, to mark them; problem = why the answer cannot be used.
 */
export type FormatAssist<Script = unknown> = {
  id: string;
  label: string;
  sends: string;
  inputLabel: string;
  prompt: (script: Script, input: string) => string;
  apply: (script: Script, reply: string) => { script: Script; changed?: number[] } | { problem: string };
};

/**
 * a part of a video a Short can take: start and end in seconds. For the app's suggestions: opens false = a Short should not
 * begin here (an introduction); closes = a phrase ends with this part, a good place to stop. letters = the letters it is
 * about: the title offered for a Short names them, so Shorts of one video are told apart
 */
export type ShortPart = { start: number; end: number; label: string; letters?: string[]; opens?: false; closes?: true };

export type FormatCli<Script = unknown> = {
  /** the id of the format in src/formats/registry.ts */
  id: string;
  /** the format's name for the app's pages: "Bài hát A→Z" */
  title: string;
  /** how the app speaks of its scripts */
  words: FormatWords;
  /** the format's script schema (the same one as in its index): a script is checked before anything else reads it */
  schema: z.ZodType<Script>;
  /** folder of the scripts that ship with the project, from the project root; `npm run render -- <id> <name>` looks here */
  scriptsDir: string;
  /**
   * the files besides the script file that belong to one script (paths from the project root; a folder ends in "/"):
   * what it was made from and what plays with it, which its prepare step writes again with it (a song: its sound, and
   * the folder of its lyrics and transcript). An update of the app treats them with the script as one: never as code,
   * kept aside and put back together. Absent = the script file alone.
   */
  scriptFiles?: (scriptId: string) => string[];
  /**
   * what takes a script out of the project's own lists when the app deletes it: a node script (from the project root) run
   * with the script id as its only argument, which undoes whatever lists the script by hand (a song's import in
   * songs/registry.ts and its pairing). It never fails for a script that is not listed. Absent = nothing lists the script.
   */
  forget?: { script: string };
  /** the format's own options of `render` */
  flags: FlagDef[];
  /**
   * the script a video's options make from the one on disk, rendered and played instead of it (Derived); null = the
   * options leave it as it is; problem = what the options ask cannot be done with this script, in words. Never listed as
   * a script; its review is the review of the script on disk. Absent = options never change the script.
   */
  derive?: (a: { script: Script; scriptId: string; flags: Flags }) => Derived<Script> | null | { problem: string };
  /** what is wrong with the options as typed (an id that does not exist), naming what exists; checked before any slow step */
  checkFlags?: (flags: Flags) => string[];
  /** the options of a video (the format's `options`) for a script and a set */
  defaultOptions: (scriptId: string, set: string, flags: Flags) => Record<string, unknown>;
  /**
   * before a render: ok = go on; every message is printed. A draft may pass what a full render may not.
   * plain = the messages are for the app's page: no "LỖI:"/"Cảnh báo:" prefix, no command-line option, no Studio;
   * then the remarks that never decide `ok` (a guessed line, a word the set's picture does not show) come apart in `warnings`.
   * absent = the messages the command line prints (its remarks among them), and no `warnings`.
   */
  gate: (a: { script: Script; scriptId: string; set: SetInfo; draft: boolean; flags: Flags; plain?: boolean }) => { ok: boolean; messages: string[]; warnings?: string[] };
  /**
   * for the app's review page and board: pending = how many places the machine still guessed;
   * problems = what is wrong with a script that passes the schema (lines out of order, a line too short), in plain words
   */
  review?: { pending: (script: Script) => number; problems: (script: Script) => ReviewProblem[] };
  /** what the review page can ask Claude to do with the script being edited */
  assists?: FormatAssist<Script>[];
  /**
   * the files besides the script that a video of it shows (paths from the project root): a video file older than one of
   * them is marked as made before it changed. A word picture counts from its file's time or from when the app last took
   * it away or brought the project's own back, whichever is later. `wordIndex` = the list of the word pictures
   * (public/words/index.json: word -> its file under public/words), read once for many scripts.
   */
  assets?: (script: Script, wordIndex: Record<string, string>) => string[];
  /** the text of a script file, as the app writes it after an edit (default: JSON.stringify(script, null, 2) + "\n") */
  stringify?: (script: Script) => string;
  /**
   * what the app's new-video page lets the user hear before choosing a script: file = a sound under public/ ("songs/x.mp3"),
   * seconds = how long it lasts, if known. Absent or null = nothing to hear (no play button).
   */
  listen?: (script: Script) => { file: string; seconds?: number } | null;
  /** how long a video of the script lasts, when that is not the length of its sound (a song has picture after its end) */
  seconds?: (script: Script) => number;
  /**
   * What the app's YouTube page offers first for a video of the script, in English for the parents who search:
   * a title (100 characters at most, no < or >), a description and tags. content = the words of the video as plain
   * text (a song's lyrics, a quiz's questions), sent to Claude when the user asks it to write these. name = the
   * script's name as the app shows it; set = the letter set's name in English: the title and the description must say it,
   * or every video of the script would be called the same.
   */
  publish?: (script: Script, a: { name: string; set: string }) => { title: string; description: string; tags: string[]; content: string };
  /**
   * For the app's Claude chat. hints = what the empty chat offers to ask on the new-video page, at the step of choosing
   * the script (script) and at the step of the drafts' options (draft), in Vietnamese. map = lines Claude is given on
   * where this format's things live and how the changes people ask for most are made (a variant of a script, a new
   * style), from the project folder, in Vietnamese.
   */
  claude?: { hints?: { script?: string[]; draft?: string[] }; map?: string[] };
  /** the format draws a YouTube thumbnail (`Thumbnail` in its index): a 1080p render makes it too, and the app offers it as the cover */
  thumbnail?: true;
  /**
   * the files that draw that thumbnail, from dancing-abc/. A thumbnail in out/ older than any of them was drawn to an
   * earlier design: the app no longer offers it as the cover, and asks for a new one.
   */
  thumbnailFiles?: string[];
  /**
   * For the app's Shorts (a vertical cut of a finished video): the parts of a video of the script the user picks from, in
   * order, never overlapping (seconds into the video), label = what is said or sung in it. A part starts on the music's
   * beat when it can, so parts far apart still follow each other. first = the part the page's own choice starts from.
   * Given the script as its options make it (`derive`). Absent = no Shorts are made of this format.
   */
  short?: (script: Script) => { parts: ShortPart[]; first: number };
  /** the set of `--set auto` */
  pickSet: (script: Script, sets: SetInfo[], scriptId: string) => string;
  /**
   * `npm run make`: a step that makes the script from something else (a song: from an mp3) before rendering.
   * script = the node script to run, from the project root; it gets the arguments and the prepare flags as typed,
   * and `--json` from `make --json`: then it prints its progress as JSON lines (scripts/lib/events.mjs), ending in a `done`.
   * scriptId = the id of the script it will write (null = the arguments are not enough; `usage` is shown).
   * files = the files it will read, as typed: `make` refuses a missing one before the step starts.
   * For the app's page (a format without `prepare` only offers the scripts it has):
   * source = the file the user gives: accept = its extensions (".mp3"), label = its name ("file nhạc"),
   * hint = what to do with one too big to take (default "Chọn một file nhỏ hơn.");
   * text = a box of pasted text that goes along, written to a file for the valued option `flag` (a song's lyrics, `--lyrics`):
   * label = its name, hint = a line under it, placeholder = what the empty box says;
   * steps = what the machine does in the step, after "Máy sẽ ": "nghe bài, dò nhịp".
   */
  prepare?: {
    script: string;
    usage: string;
    flags: FlagDef[];
    scriptId: (rest: string[], flags: Flags) => string | null;
    files: (rest: string[], flags: Flags) => string[];
    source: { accept: string[]; label: string; hint?: string };
    text?: { flag: string; label: string; hint?: string; placeholder?: string };
    steps: string;
  };
  /**
   * For a new video of a script with a set that videos of this machine already have (`videos`: this format's, of that set,
   * any script, with their options): option values the drafts' step starts from so the new one looks unlike them, and why
   * in one plain sentence. Only a pre-selection the user may change; values = flag name -> value, an option left at its
   * default absent. scriptId = null for a script not made yet. null = nothing to suggest.
   */
  suggest?: (a: { scriptId: string | null; set: SetInfo; videos: { scriptId: string; flags: Flags }[] }) => { values: Record<string, string>; why: string } | null;
};
