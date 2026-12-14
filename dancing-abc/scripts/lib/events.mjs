// Machine-readable output for the scripts: with --json every event is one JSON line on stdout.
//   { t: "step", id, label, set?, index?, of? }        a new step starts (render: check, bundle, render, encode)
//   { t: "progress", pct, frame?, frames? }             pct = 0..1 of the current step
//   { t: "log", text }                                  a line a person would have read
//   { t: "file", path, set, draft }                     a video is done; path from dancing-abc/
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
