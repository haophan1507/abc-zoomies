// Render a video of any format:
//   node scripts/render.mjs <format> <script> [--set <setId|a,b,c|all|auto>] [--draft] [--new-only] [--concurrency <n>] [--json] [the format's own options]
//   <script> = a name in the format's script folder, or the path of a .json file
//   several letter sets render one after another from one bundle; --new-only skips the ones whose video already exists
//   full:  out/<format>-<script>-<set>.mp4
//   draft: out/<format>-<script>-<set>-draft.mp4  at RENDER.draft scale and crf (render.settings.mjs)
//   a full render also makes the video's YouTube thumbnail, out/<format>-<script>-<set>.jpg (scripts/lib/thumbnail.mjs)
//   --concurrency: threads for this render, instead of app/data/machine.json
//   --json: progress as JSON lines on stdout (scripts/lib/events.mjs) instead of text for a person
// What a format checks before a render, its own options and the set it picks for `auto` come from src/formats/<format>/cli.ts.
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { makeCancelSignal, renderMedia, selectComposition } from "@remotion/renderer";
import { RENDER } from "../render.settings.mjs";
import { expandSets, flagsOf, resolveScript, root, setIds, setInfoOf, setInfos, withMix } from "./lib/args.mjs";
import { derive } from "./lib/derive.mjs";
import { emit, jsonMode, say } from "./lib/events.mjs";
import { isHeld, retryHeld } from "./lib/files.mjs";
import { readMachine } from "./lib/machine.mjs";
import { makeThumbnail, thumbnailOf } from "./lib/thumbnail.mjs";
import { appendRender, codeCommit, readableOptions } from "./lib/renderlog.mjs";
import { writeWordIndex } from "./lib/words.mjs";
import { FORMAT_CLIS, cliById, parseScript } from "../src/formats/cli.ts";

// what is running now, for Ctrl+C / SIGTERM: the bundle folder and the render whose .part file must go
let bundleDir = null;
let active = null;
/** a render's .part file and what Remotion writes next to it before it becomes that file (<name>.part.mp4.<id>.remotion-in-progress) */
/** one still held open by a program that is stopping (Windows) is left for the app's next start */
const removePart = (part) => {
  const base = path.basename(part);
  for (const f of fs.readdirSync(path.dirname(part))) {
    if (f !== base && !f.startsWith(`${base}.`)) continue;
    try {
      retryHeld(() => fs.rmSync(path.join(path.dirname(part), f), { force: true }));
    } catch {
      // still held
    }
  }
};
// the bundle folder lies in the system's temporary folder: one a virus scan still holds (Windows) is
// left there, and the app removes it once it is a day old
const removeBundle = () => {
  try {
    if (bundleDir) retryHeld(() => fs.rmSync(bundleDir, { recursive: true, force: true }));
  } catch {
    // still held
  }
  bundleDir = null;
};
const onSignal = (signal) => {
  active?.cancel();
  if (active) removePart(active.part);
  removeBundle();
  if (!jsonMode && process.stdout.isTTY) process.stdout.write("\n");
  // Remotion closes its Chrome on exit
  process.exit(signal === "SIGINT" ? 130 : 143);
};
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

const fail = (msg) => {
  if (jsonMode) {
    emit({ t: "problem", text: msg });
    emit({ t: "done", ok: false, files: [], failed: [], skipped: [] });
  } else console.error(msg);
  process.exit(1);
};
const argv = process.argv.slice(2);
const usage = (cli) =>
  [
    `usage: npm run render -- <${FORMAT_CLIS.map((c) => c.id).join("|")}> <kịch bản> [--set <bộ|a,b,c|all|auto>] [--draft] [--new-only] [--concurrency <n>] [--json]${cli ? cli.flags.map((f) => ` [${f.name}${f.valued ? " <…>" : ""}]`).join("") : ""}`,
    ...(cli ? cli.flags.map((f) => `  ${f.name}: ${f.help}`) : []),
  ].join("\n");

const formatId = argv[0] && !argv[0].startsWith("--") ? argv[0] : null;
if (!formatId) fail(usage(null));
let cli;
try {
  cli = cliById(formatId);
} catch (e) {
  fail(e.message);
}
let a;
try {
  a = flagsOf(argv.slice(1), ["--set", "--concurrency", ...cli.flags.filter((f) => f.valued).map((f) => f.name)]);
} catch (e) {
  fail(`${e.message}\n${usage(cli)}`);
}
const known = new Set(["--set", "--draft", "--new-only", "--concurrency", "--json", ...cli.flags.map((f) => f.name)]);
const unknown = argv.slice(1).filter((x) => x.startsWith("--") && !known.has(x));
if (unknown.length) fail(`không có tuỳ chọn ${unknown.join(", ")}\n${usage(cli)}`);
const [name, ...stray] = a.rest;
if (!name) fail(usage(cli));
// nothing typed is dropped in silence: the letter set goes in --set
if (stray.length) fail(`không hiểu "${stray.join(" ")}": bộ chữ ghi sau --set, ví dụ --set ${stray[0]}\n${usage(cli)}`);
const concurrencyArg = a.opt("--concurrency");
if (concurrencyArg !== undefined && !/^[1-9]\d*$/.test(concurrencyArg)) fail(`--concurrency cần một số nguyên từ 1 trở lên, không phải "${concurrencyArg}"`);
const concurrency = concurrencyArg !== undefined ? Number(concurrencyArg) : readMachine().concurrency;
const badFlags = cli.checkFlags?.(a) ?? [];
if (badFlags.length) fail(badFlags.join("\n"));
const draft = a.flag("--draft");

// everything that can be wrong is checked before the slow steps
emit({ t: "step", id: "check", label: "kiểm tra" });
let scriptId, script, sets;
const setArg = a.opt("--set") ?? "auto";
try {
  ({ scriptId, script } = resolveScript(cli, name));
  script = parseScript(cli, script);
  if (setArg !== "auto") sets = expandSets(setArg, setIds());
} catch (e) {
  fail(e.message);
}
const infos = await setInfos();
if (!sets) {
  sets = [cli.pickSet(script, infos, scriptId)];
  say(`bộ chữ tự chọn: ${sets[0]}`);
}
// a message about the script itself is the same for every set: say it once (a problem if any set it came from cannot render)
const said = new Map();
const gates = sets.map((set) => cli.gate({ script, scriptId, set: setInfoOf(infos, set), draft, flags: a }));
for (const g of gates) for (const m of g.messages) said.set(m, said.get(m) || !g.ok);
for (const [m, problem] of said) jsonMode ? emit({ t: problem ? "problem" : "log", text: m }) : console.log(m);
if (gates.some((g) => !g.ok)) {
  emit({ t: "done", ok: false, files: [], failed: [], skipped: [] });
  process.exit(1);
}
// the script as the options make it (a song sung faster, or twice): its sound is made once, then found ready
if (cli.derive) {
  emit({ t: "step", id: "derive", label: "làm nhạc theo lựa chọn" });
  const d = await derive(cli, scriptId, script, a, (temp) => emit({ t: "temp", path: temp }));
  if (d && "problem" in d) {
    if (d.detail) say(d.detail);
    fail(d.problem);
  }
  if (d) {
    script = d.script;
    say(`nhạc theo lựa chọn: public/${d.file}${d.made ? "" : " (đã có sẵn)"}`);
  }
}

// progress: JSON events, or one line a person sees rewritten in place (a line per step when not a terminal)
const tty = !jsonMode && process.stdout.isTTY;
let stepLabel = null;
let lineOpen = false;
let lastDraw = 0;
const endLine = () => {
  if (lineOpen) process.stdout.write("\n");
  lineOpen = false;
};
const step = (id, label, extra = {}) => {
  emit({ t: "step", id, label, ...extra });
  stepLabel = label;
  lastDraw = 0;
  if (jsonMode) return;
  endLine();
  if (!tty) console.log(`${label}…`);
};
const progress = (pct, frame, frames) => {
  const now = Date.now();
  // a few updates a second are enough, the last one always shows
  if (pct < 1 && now - lastDraw < 200) return;
  lastDraw = now;
  if (jsonMode) emit({ t: "progress", pct, ...(frames ? { frame, frames } : {}) });
  else if (tty) {
    process.stdout.write(`\r\x1b[K${stepLabel} ${Math.floor(pct * 100)}%${frames ? `  khung ${frame}/${frames}` : ""}`);
    lineOpen = true;
  }
};

fs.mkdirSync(path.join(root, "out"), { recursive: true });
const outOf = (set) => `out/${cli.id}-${scriptId}-${set}${draft ? "-draft" : ""}.mp4`;
const skipped = a.flag("--new-only") ? sets.filter((set) => fs.existsSync(path.join(root, outOf(set)))).map(outOf) : [];
const done = [];
const failed = [];
// Windows: an old video open in a player cannot be replaced. Found out now, not after a render that
// may take an hour: the old video is moved aside and back.
const HELD_OLD = "Không thay được video cũ bằng video mới vì video cũ đang được mở ở một chương trình khác. Đóng chương trình đó (hoặc rời trang đang phát video) rồi bấm làm lại.";
const replaceable = (out) => {
  const file = path.join(root, out);
  if (!fs.existsSync(file)) return true;
  const aside = `${file}.${process.pid}.check`;
  try {
    retryHeld(() => fs.renameSync(file, aside));
  } catch (e) {
    if (!isHeld(e)) throw e;
    return false;
  }
  retryHeld(() => fs.renameSync(aside, file));
  return true;
};
const todo = sets.filter((set) => {
  if (skipped.includes(outOf(set))) return false;
  if (replaceable(outOf(set))) return true;
  failed.push(outOf(set));
  if (jsonMode) emit({ t: "problem", text: HELD_OLD });
  else console.error(`${outOf(set)}: ${HELD_OLD}`);
  return false;
});

// the code's version, for the log of renders
const code = todo.length ? codeCommit() : null;
if (todo.length) {
  say(`số luồng: ${concurrency}`);
  // one bundle for every set; rspack as in remotion.config.ts (the Node API does not read that file)
  step("bundle", "đóng gói");
  // the videos import the list of the word pictures, made on this machine
  writeWordIndex();
  let serveUrl = null;
  try {
    serveUrl = await bundle({
      entryPoint: path.join(root, "src", "index.ts"),
      rootDir: root,
      rspack: true,
      // a bundle only for this run: the public folder is linked, not copied (it is copied anyway on Windows)
      symlinkPublicDir: true,
      onDirectoryCreated: (dir) => {
        bundleDir = dir;
        // a run stopped on Windows has no chance to remove it: the app does
        emit({ t: "temp", path: dir });
      },
      onProgress: (p) => progress(p / 100),
    });
  } catch (e) {
    endLine();
    const text = `đóng gói không được: ${e instanceof Error ? e.message : String(e)}`;
    if (jsonMode) say(text);
    else console.error(text);
    failed.push(...todo.map(outOf));
  }
  for (const set of serveUrl ? todo : []) {
    const out = outOf(set);
    const index = sets.indexOf(set) + 1;
    if (sets.length > 1) {
      endLine();
      say(`\n── bộ chữ "${set}" (${index}/${sets.length}) ──`);
    }
    const part = path.join(root, out.replace(/\.mp4$/, ".part.mp4"));
    emit({ t: "temp", path: out.replace(/\.mp4$/, ".part.mp4") });
    const { cancelSignal, cancel } = makeCancelSignal();
    active = { part, cancel };
    const setStarted = Date.now();
    try {
      const inputProps = { script, set, options: cli.defaultOptions(scriptId, set, withMix(a, set, infos)), debug: false };
      const full = await selectComposition({ serveUrl, id: cli.id, inputProps, chromiumOptions: { gl: RENDER.gl }, cancelSignal, logLevel: "warn" });
      // a draft is drawn at fewer frames a second: the videos take their timing from the composition's fps, so only the smoothness changes
      const composition = draft && RENDER.draft.fps < full.fps ? { ...full, fps: RENDER.draft.fps, durationInFrames: Math.ceil((full.durationInFrames * RENDER.draft.fps) / full.fps) } : full;
      const frames = composition.durationInFrames;
      const where = { set, index, of: sets.length };
      step("render", "vẽ khung hình", where);
      let encoding = false;
      await renderMedia({
        serveUrl,
        composition,
        inputProps,
        codec: "h264",
        outputLocation: part,
        imageFormat: RENDER.imageFormat,
        jpegQuality: RENDER.jpegQuality,
        crf: draft ? RENDER.draft.crf : RENDER.crf,
        scale: draft ? RENDER.draft.scale : 1,
        concurrency,
        chromiumOptions: { gl: RENDER.gl },
        overwrite: true,
        cancelSignal,
        logLevel: "warn",
        onProgress: (p) => {
          // frames are encoded while they render; the encode step is what is left once every frame is drawn
          if (!encoding && p.renderedDoneIn !== null) {
            encoding = true;
            step("encode", "ghép video", where);
          }
          if (encoding) progress(p.encodedFrames / frames, p.encodedFrames, frames);
          else progress(p.renderedFrames / frames, p.renderedFrames, frames);
        },
      });
      let made = out;
      try {
        retryHeld(() => fs.renameSync(part, path.join(root, out)));
      } catch (e) {
        if (!isHeld(e)) throw e;
        // Windows: the old video was opened in a player during the render. The new one is kept
        // next to it under a name of its own, not thrown away.
        made = out.replace(/\.mp4$/, "-moi.mp4");
        retryHeld(() => fs.renameSync(part, path.join(root, made)));
        const text = `Video cũ đang được mở ở một chương trình khác nên video mới được lưu thành file ${path.basename(made)} trong thư mục out, cạnh video cũ.`;
        if (jsonMode) emit({ t: "problem", text });
        else console.log(text);
      }
      done.push(made);
      emit({ t: "file", path: made, set, draft });
      // the log of successful renders (lib/renderlog.mjs): a note instead when it cannot be written, never a failure
      let logNote;
      try {
        const typed = Object.fromEntries(cli.flags.map((f) => [f.name, f.valued ? a.opt(f.name) : a.flag(f.name)]).filter(([, v]) => v));
        const scale = draft ? RENDER.draft.scale : 1;
        logNote = appendRender({
          kind: draft ? "draft" : "final",
          format: cli.id,
          formatTitle: cli.title,
          script: scriptId,
          set,
          setTitle: infos.find((s) => s.id === set)?.title ?? set,
          options: inputProps.options,
          flags: typed,
          readable: readableOptions(cli, inputProps.options, typed),
          file: made,
          seconds: Math.round((frames / composition.fps) * 100) / 100,
          frames,
          fps: composition.fps,
          width: Math.round(composition.width * scale),
          height: Math.round(composition.height * scale),
          bytes: fs.statSync(path.join(root, made), { throwIfNoEntry: false })?.size ?? null,
          renderSeconds: Math.round((Date.now() - setStarted) / 100) / 10,
          commit: code,
        });
      } catch (e) {
        logNote = `Video đã xong, nhưng không ghi được vào sổ các lần render: ${e instanceof Error ? e.message : String(e)}`;
      }
      if (logNote) say(logNote);
      // the picture for YouTube, from the same bundle; a video without one is still a good video
      if (!draft && cli.thumbnail) {
        try {
          step("thumbnail", "làm ảnh bìa");
          emit({ t: "temp", path: thumbnailOf(cli.id, scriptId, set, true) });
          const picture = await makeThumbnail({ serveUrl, cli, scriptId, script, set, options: inputProps.options, cancelSignal });
          say(`ảnh bìa: ${picture}`);
        } catch (e) {
          say(`Video đã xong, nhưng chưa làm được ảnh bìa: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    } catch (e) {
      // one set failing does not stop the others
      removePart(part);
      failed.push(out);
      endLine();
      const text = `bộ chữ "${set}": ${e instanceof Error ? e.message : String(e)}`;
      if (jsonMode) say(text);
      else console.error(text);
    }
    active = null;
  }
  endLine();
  removeBundle();
}
for (const o of done) say(`xong: ${o}`);
for (const o of skipped) say(`đã có, bỏ qua: ${o}`);
for (const o of failed) jsonMode ? say(`LỖI khi render: ${o}`) : console.error(`LỖI khi render: ${o}`);
emit({ t: "done", ok: !failed.length, files: done, failed, skipped });
// exit once stdout has written everything (a pipe may still hold the last lines)
process.stdout.write("", () => process.exit(failed.length ? 1 : 0));
