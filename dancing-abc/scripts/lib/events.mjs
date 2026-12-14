// Machine-readable output for the scripts: with --json every event is one JSON line on stdout.
//   { t: "step", id, label, set?, index?, of? }        a new step starts (render: check, bundle, render, encode);
//                                                      index/of without set: a top-level step (make: prepare, render)
//   { t: "step", id, label, part, parts }               a step that is one of `parts` equal parts of its script's work
//   { t: "progress", pct, frame?, frames? }             pct = 0..1 of the current step
//   { t: "log", text }                                  a line a person would have read
//   { t: "file", path, set, draft }                     a video is done; path from dancing-abc/
//   { t: "temp", path }                                 a file this run may leave half-written if it is killed (it removes
//                                                      it itself when stopped): that path, files whose names start with it,
//                                                      or a folder of that name once empty; path from dancing-abc/
//                                                      (render: also Remotion's bundle, a whole folder of the system's
//                                                      temporary folder, as an absolute path)
//   { t: "problem", text }                              something the user can fix, in Vietnamese
//   { t: "done", ok, files, failed, skipped }           always the last line
export const jsonMode = process.argv.includes("--json");

/** one event line; nothing without --json */
export const emit = (event) => {
  if (jsonMode) process.stdout.write(JSON.stringify(event) + "\n");
};

/** a line for the person: printed as is, or a `log` event with --json */
export const say = (text) => {
  if (jsonMode) emit({ t: "log", text });
  else console.log(text);
};
