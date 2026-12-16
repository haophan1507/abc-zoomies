// A script as the review page reads, saves and brings back the machine's version of it.
// The file is always one the format's schema reads: nothing else is ever written over it.
// The first save keeps the file as it was (the machine's version) in app/data/originals/.
// A format's assists ask Claude to rewrite the script being edited; the answer comes back to the page as unsaved changes.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { VARIANTS } from "../../scripts/lib/derive.mjs";
import { root, setInfos, withMix } from "../../scripts/lib/args.mjs";
import { isHeld, retryHeld, writeAtomic } from "../../scripts/lib/files.mjs";
import { publish } from "./bus.ts";
import { addClaudeJob, contextOf, onClaudeReply } from "./claude.ts";
import { capital } from "../../src/formats/cliTypes.ts";
import { dropScriptName, formatOf, listenOf, optionsOf, originalFile, readScript, scriptFile, scriptIds, scriptName, setScriptName, type Cli } from "./catalog.ts";
import { route, UserError, type Res } from "./http.ts";
import { listJobs, setResult, type Job } from "./jobs.ts";
import { writing } from "./updating.ts";
import { forgetRenders } from "./renderlogWrite.ts";
import { guardVideo, preparingScript, removeVideos, videosOfScript } from "./videos.ts";

const reload = "Tải lại trang rồi thử lại.";

type Read = { ok: true; script: unknown } | { ok: false };

// The text of a script file, if it is JSON the format's schema reads.
function parse(cli: Cli, text: string): Read {
  try {
    const script: unknown = JSON.parse(text);
    // the script as sent is kept (the schema's output reorders and drops keys), once the schema reads it
    return cli.schema.safeParse(script).success ? { ok: true, script } : { ok: false };
  } catch {
    return { ok: false };
  }
}

function readFile(cli: Cli, file: string): Read {
  try {
    return parse(cli, fs.readFileSync(file, "utf8"));
  } catch {
    return { ok: false };
  }
}

// Written to a temporary file first, then renamed over, so a crash never leaves half a script; a file
// another program keeps open is refused in words.
function saveFile(cli: Cli, file: string, text: string | Buffer): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    writeAtomic(file, text);
  } catch (err) {
    if (!isHeld(err)) throw err;
    throw new UserError(`Chưa lưu được vì file của ${cli.words.short} đang được một chương trình khác mở.`, "Đóng chương trình đang mở file đó rồi lưu lại.", String(err));
  }
}

function scriptOf(cli: Cli, id: string): string {
  if (!scriptIds(cli).includes(id)) throw new UserError(`${capital(cli.words.short)} "${scriptName(cli, id) || id}" không còn trong dự án.`, reload);
  return scriptFile(cli, id);
}

function notBusy(cli: Cli, id: string): void {
  const { short } = cli.words;
  if (preparingScript(cli, id)) throw new UserError(`${capital(short)} này đang được nhập lại.`, `Đợi việc 'Thêm ${short}' của ${short} này xong rồi sửa tiếp.`);
}

// The script with what the page shows about it; an unreadable file says so, and whether the machine's version can come back.
function state(cli: Cli, id: string): Res {
  const { short, machine } = cli.words;
  const file = scriptOf(cli, id);
  const hasOriginal = fs.existsSync(originalFile(cli, id));
  const read = readFile(cli, file);
  if (!read.ok) {
    return {
      status: 400,
      json: {
        error: {
          what: `Không đọc được ${short} "${scriptName(cli, id)}": file của ${short} bị sửa hỏng.`,
          next: hasOriginal
            ? `Bấm 'Trả về bản ${machine}' để lấy lại ${short} như lúc nhập.`
            : `Nhờ Claude sửa file của ${short}${cli.prepare ? `, hoặc thêm lại ${short} từ ${cli.prepare.source.label}` : ""}.`,
        },
        unreadable: true,
        hasOriginal,
      },
    };
  }
  return {
    json: {
      script: read.script,
      version: fs.statSync(file).mtimeMs,
      pending: cli.review?.pending(read.script) ?? 0,
      problems: cli.review?.problems(read.script) ?? [],
      hasOriginal,
      busy: preparingScript(cli, id),
    },
  };
}

type Issue = { code: string; path: PropertyKey[]; input?: unknown; origin?: string };

// A schema issue in the page's words: which line (the index after the first key), and what kind of mistake.
function issueText(cli: Cli, issue: Issue): string {
  const where = typeof issue.path[1] === "number" ? `${cli.words.line ?? "mục"} thứ ${issue.path[1] + 1}` : cli.words.short;
  const what =
    issue.code === "invalid_type" && issue.input === undefined
      ? "thiếu một mục cần có"
      : issue.code === "too_small"
        ? issue.origin === "string" || issue.origin === "array"
          ? "có một ô bị bỏ trống"
          : "có một số nhỏ hơn mức cho phép (ví dụ một giờ bị âm)"
        : issue.code === "too_big"
          ? "có một số lớn hơn mức cho phép"
          : issue.code === "invalid_format"
            ? "có một chữ không đúng dạng"
            : "có một chỗ sai";
  return `${capital(where)} ${what}.`;
}

// Why the schema refuses a script, in the page's words; null = it reads it. Each issue with the line it is about.
function refusal(cli: Cli, script: unknown): { text: string; issues: { text: string; line?: number }[] } | null {
  const checked = cli.schema.safeParse(script);
  if (checked.success) return null;
  const issues = (checked.error.issues as Issue[]).map((i) => ({ text: issueText(cli, i), line: typeof i.path[1] === "number" ? i.path[1] : undefined }));
  const texts = [...new Set(issues.map((i) => i.text))];
  return { text: `Chưa lưu được: ${texts.slice(0, 3).join(" ")}`, issues };
}

function write(cli: Cli, file: string, script: unknown): void {
  saveFile(cli, file, cli.stringify ? cli.stringify(script) : JSON.stringify(script, null, 2) + "\n");
}

// The scripts of a format with what the lists show of each: the sound to hear, how many videos of this machine use it,
// the places still guessed and mistakes (a format with a review), whether a prepare job is making it, and whether
// its file cannot be read. NewVideo's list of scripts reads the same.
route("GET", "/api/scripts", (req) => {
  const cli = formatOf(req.query.get("format"));
  return {
    json: scriptIds(cli).map((id) => {
      const read = readScript(cli, id);
      const ok = "script" in read;
      return {
        id,
        title: scriptName(cli, id),
        ...listenOf(cli, id),
        videos: videosOfScript(cli, id).length,
        pending: ok ? (cli.review?.pending(read.script) ?? 0) : 0,
        problems: ok ? (cli.review?.problems(read.script).length ?? 0) : 0,
        busy: preparingScript(cli, id),
        ...(ok ? {} : { unreadable: true }),
      };
    }),
  };
});

// What the review page needs to show a script that has no video yet: the set the format suggests for it and the
// options a video of the script with that set would have (the preview plays with them).
route("GET", "/api/scripts/:format/:id/preview", async (req) => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  scriptOf(cli, id);
  const read = readScript(cli, id);
  if ("problem" in read) throw new UserError(read.problem, reload);
  const infos = await setInfos();
  const set = cli.pickSet(read.script, infos, id);
  const options = cli.defaultOptions(id, set, withMix(optionsOf({}, cli.flags).flags, set, infos));
  return { json: { title: scriptName(cli, id), set, options } };
});

route("GET", "/api/scripts/:format/:id", (req) => state(formatOf(req.params.format), req.params.id));

// version = the file's time when the page read it: a file changed since is not overwritten unless force.
// Like every write of a script (its name, its machine version back), refused while the app updates (updating.ts).
route("PUT", "/api/scripts/:format/:id", (req) => writing(async () => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  const file = scriptOf(cli, id);
  const b = await req.json<{ script?: unknown; version?: unknown; force?: unknown }>();
  notBusy(cli, id);
  const refused = refusal(cli, b.script);
  if (refused) throw new UserError(refused.text, "Sửa chỗ đó rồi lưu lại.");
  if (b.force !== true && b.version !== fs.statSync(file).mtimeMs) {
    return {
      status: 409,
      json: {
        error: {
          what: `${capital(cli.words.short)} này vừa được sửa ở chỗ khác sau khi trang mở nó.`,
          next: `Tải lại ${cli.words.short} để xem bản mới, hoặc lưu đè lên bản đó.`,
        },
        changed: true,
      },
    };
  }
  // the machine's version: the file as it is before the first save, kept once and never again
  const original = originalFile(cli, id);
  if (!fs.existsSync(original) && readFile(cli, file).ok) saveFile(cli, original, fs.readFileSync(file));
  write(cli, file, b.script);
  publish("videos", null);
  return state(cli, id);
}));

// The name the pages show for a script (catalog.ts scriptName); the script file is not touched.
route("PUT", "/api/scripts/:format/:id/name", (req) => writing(async () => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  scriptOf(cli, id);
  const { name } = await req.json<{ name?: unknown }>();
  notBusy(cli, id);
  setScriptName(cli, id, name);
  publish("videos", null);
  return { json: { name: scriptName(cli, id) } };
}));

// A script being edited, judged as a save would judge it; nothing is written.
// A script the schema refuses: valid false, the save's words in `invalid`, its issues as the problems.
route("POST", "/api/scripts/:format/:id/check", async (req) => {
  const cli = formatOf(req.params.format);
  scriptOf(cli, req.params.id);
  const { script } = await req.json<{ script?: unknown }>();
  const refused = refusal(cli, script);
  if (refused) {
    const problems = [...new Map(refused.issues.map((i) => [`${i.line}:${i.text}`, i])).values()];
    return { json: { pending: 0, problems, valid: false, invalid: refused.text } };
  }
  return { json: { pending: cli.review?.pending(script) ?? 0, problems: cli.review?.problems(script) ?? [], valid: true } };
});

// The machine's version back, byte for byte; a file that is that already is left as it is (its videos stay up to date).
route("POST", "/api/scripts/:format/:id/revert", (req) => writing(() => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  const file = scriptOf(cli, id);
  notBusy(cli, id);
  const original = originalFile(cli, id);
  const { short, machine } = cli.words;
  if (!fs.existsSync(original)) {
    throw new UserError(`${capital(short)} này chưa có bản ${machine} để trả về.`, `Không cần làm gì: ${short} chưa được lưu lần nào trong trang này.`);
  }
  const bytes = fs.readFileSync(original);
  const text = bytes.toString("utf8");
  if (!parse(cli, text).ok) {
    const again = cli.prepare ? `Thêm lại ${short} từ ${cli.prepare.source.label} để ${machine} lại.` : `Nhờ Claude sửa file của ${short}.`;
    throw new UserError(`Bản ${machine} của ${short} này không đọc được.`, again);
  }
  if (fs.readFileSync(file).equals(bytes)) return state(cli, id);
  saveFile(cli, file, bytes);
  publish("videos", null);
  return state(cli, id);
}));

// --- a format's assists: Claude rewrites the script being edited (FormatCli.assists) ---

// the most text a user may paste for an assist
const ASSIST_INPUT_CHARS = 20_000;

const activeJob = (state: string) => state === "waiting" || state === "running";

// The script as the page has it now (maybe with unsaved edits) and the user's text go to Claude as a job of the
// "claude" lane; about = "<format>/<id>", so the page finds it. The answer is the job's result (below), never a file.
route("POST", "/api/scripts/:format/:id/assist/:assistId", (req) => writing(async () => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  scriptOf(cli, id);
  const assist = cli.assists?.find((a) => a.id === req.params.assistId);
  if (!assist) throw new UserError("Dạng video này không có việc nhờ Claude đó.", reload);
  notBusy(cli, id);
  const b = await req.json<{ input?: unknown; script?: unknown }>();
  const input = typeof b.input === "string" ? b.input.trim() : "";
  if (!input) throw new UserError(`Ô "${assist.inputLabel}" đang trống.`, "Dán vào ô đó rồi bấm lại.");
  if (input.length > ASSIST_INPUT_CHARS) throw new UserError(`Ô "${assist.inputLabel}" dài quá.`, "Chỉ dán đúng phần cần dùng rồi bấm lại.");
  const refused = refusal(cli, b.script);
  if (refused) throw new UserError(`Chưa nhờ Claude được vì ${cli.words.short} đang có chỗ sai.`, "Sửa chỗ sai trong trang rồi bấm lại.");
  const about = `${cli.id}/${id}`;
  if (listJobs().some((j) => j.kind === "assist" && j.about === about && activeJob(j.state))) {
    throw new UserError(`Claude đang làm một việc cho ${cli.words.short} này rồi.`, "Đợi việc đó xong, hoặc huỷ nó, rồi bấm lại.");
  }
  const job = await addClaudeJob({
    kind: "assist",
    about,
    title: `${assist.label}: ${scriptName(cli, id)}`,
    tools: "none",
    items: [{ id: assist.id, label: assist.label, prompt: assist.prompt(b.script, input) }],
    context: { format: cli.id, script: b.script, input },
  });
  return { json: job };
}));

// An ended assist job keeps only what was sent (the script and the user's text): its question is made again from it.
function assistAgain(job: Job, assistId: string): string | null {
  const context = contextOf(job) as { format?: unknown; script?: unknown; input?: unknown } | undefined;
  try {
    const assist = formatOf(context?.format).assists?.find((a) => a.id === assistId);
    return assist && typeof context?.input === "string" ? assist.prompt(context.script, context.input) : null;
  } catch {
    return null;
  }
}

// The answer, checked by the format's assist and its schema: the job's result is { sent, script, changed } for the page.
onClaudeReply("assist", (job, assistId, text) => {
  const context = contextOf(job) as { format?: unknown; script?: unknown } | undefined;
  let cli: Cli;
  try {
    cli = formatOf(context?.format);
  } catch {
    return "Ứng dụng không còn dạng video của việc này.";
  }
  const assist = cli.assists?.find((a) => a.id === assistId);
  if (!assist || !context) return "Ứng dụng không biết dùng câu trả lời này.";
  const done = assist.apply(context.script, text);
  if ("problem" in done) return done.problem;
  if (refusal(cli, done.script)) return "Câu trả lời của Claude không dùng được. Bấm lại để thử lần nữa.";
  if (!setResult(job.id, { sent: context.script, script: done.script, changed: done.changed ?? [] })) return "Việc này đã bị xoá khỏi danh sách.";
}, { prompt: assistAgain });

// --- deleting a script ---

// One of the script's own files, or a folder (a path ending in "/"), from the project root: gone, nothing if it is not
// there. Only what lies inside the project's folder or the folder beside it (../sets-src) is ever removed.
function removePath(cli: Cli, p: string): void {
  const full = path.resolve(root, p);
  const inside = [root, path.resolve(root, "..", "sets-src")].some((base) => path.relative(base, full) !== "" && !path.relative(base, full).startsWith("..") && !path.isAbsolute(path.relative(base, full)));
  if (!inside) throw new Error(`${cli.id}: ${p} is outside the project`);
  try {
    retryHeld(() => fs.rmSync(full, { recursive: /[\\/]$/.test(p), force: true }));
  } catch (err) {
    if (!isHeld(err)) throw err;
    throw new UserError(`Chưa xoá được hết file của ${cli.words.short} này vì một file đang được chương trình khác mở.`, "Đóng chương trình đang mở file đó rồi xoá lại.", String(err));
  }
}

// The sounds made for this script's options (scripts/lib/derive.mjs: <format>-<script>-<12 hex>-<12 hex>.mp3).
function removeVariants(cli: Cli, id: string): void {
  const dir = path.join(root, "public", VARIANTS);
  if (!fs.existsSync(dir)) return;
  const own = new RegExp(`^${`${cli.id}-${id}-`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[0-9a-f]{12}-[0-9a-f]{12}\\.mp3$`);
  for (const f of fs.readdirSync(dir)) if (own.test(f)) removePath(cli, `public/${VARIANTS}/${f}`);
}

// What takes the script out of the format's own lists (FormatCli.forget), run as a child process.
function forget(cli: Cli, id: string): Promise<void> {
  const script = cli.forget?.script;
  if (!script) return Promise.resolve();
  return new Promise((resolve, reject) => {
    execFile(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(root, script), id], { cwd: root, windowsHide: true }, (err, _out, stderr) => {
      if (err) reject(new UserError(`Chưa xoá được ${cli.words.short} này khỏi danh sách của dự án.`, "Thử lại, hoặc nhờ Claude xoá giúp.", `${String(err)}\n${stderr}`));
      else resolve();
    });
  });
}

// The script, all its videos with their draft and final files, and everything that was made for it, off this machine.
// Refused while a prepare job makes it, or a job waits or runs for one of its videos, or a join reads their files.
route("DELETE", "/api/scripts/:format/:id", (req) => writing(async () => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  const file = scriptOf(cli, id);
  const { short } = cli.words;
  if (preparingScript(cli, id)) throw new UserError(`${capital(short)} này đang được nhập.`, `Đợi việc 'Thêm ${short}' của ${short} này xong, hoặc huỷ nó trong hàng đợi, rồi xoá lại.`);
  const mine = videosOfScript(cli, id);
  for (const v of mine) {
    try {
      guardVideo(v);
    } catch (err) {
      if (err instanceof UserError) throw new UserError(`Chưa xoá được ${short} này: ${err.what}`, err.next);
      throw err;
    }
  }
  // the project's own lists first: a script file gone while they still name it would break them
  await forget(cli, id);
  // also the renders made on another machine, which have no video here
  forgetRenders((e) => e.kind !== "compilation" && e.format === cli.id && e.script === id, `${cli.id}/${id}`);
  removeVideos(mine, true);
  for (const p of [path.relative(root, file), path.relative(root, file).replace(/\.json$/, ".new.json"), ...(cli.scriptFiles?.(id) ?? [])]) removePath(cli, p);
  // the machine's version is under the app's data folder, which may lie anywhere
  retryHeld(() => fs.rmSync(originalFile(cli, id), { force: true }));
  removeVariants(cli, id);
  dropScriptName(cli, id);
  publish("videos", null);
  return { json: { ok: true, videos: mine.length } };
}));
