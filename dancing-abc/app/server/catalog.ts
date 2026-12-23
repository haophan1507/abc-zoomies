// What the page chooses from: the video formats, their scripts and the letter sets, and the checks
// every job runs before it is queued (the options a format takes, a script, a list of sets).
// Everything about a format goes through its FormatCli (src/formats/cli.ts).
import fs from "node:fs";
import path from "node:path";
import { FORMAT_CLIS, cliById, parseScript } from "../../src/formats/cli.ts";
import { capital, type FlagDef, type Flags, type FormatCli } from "../../src/formats/cliTypes.ts";
import { completeIds, MIX_ID, mixInfo, resolveScript, root, setIds, setInfos } from "../../scripts/lib/args.mjs";
import { derive } from "../../scripts/lib/derive.mjs";
import { originalFile as originalOf } from "../../scripts/lib/machine.mjs";
import { route, UserError } from "./http.ts";
import { readJson, writeJson } from "./store.ts";

export type Cli = FormatCli<unknown>;
export type FlagValues = Record<string, string | boolean>;

// A script id as the scripts make them: lower case latin letters, digits and dashes.
export const SCRIPT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const reload = "Tải lại trang rồi thử lại.";

export function formatOf(id: unknown): Cli {
  if (typeof id !== "string" || !id) throw new UserError("Chưa chọn dạng video.", reload);
  try {
    return cliById(id);
  } catch {
    throw new UserError(`Không có dạng video "${id}".`, reload);
  }
}

// "zoomies-sing-it" -> "Zoomies Sing It"
export function titleOf(scriptId: string): string {
  return scriptId
    .split("-")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

// The name a script is shown by: the one the user gave it (app/data/names.json, "<format>/<id>" -> name,
// this machine's only), else the one made from its id. Only what the pages and job titles show: the id
// (its file, its videos, their files) stays, and no video prints it, so a new name leaves every video as it was.
const NAMES = "names.json";
let names: Record<string, string> | null = null;
const namesOf = () => (names ??= readJson<Record<string, string>>(NAMES, {}));

export function scriptName(cli: Cli, scriptId: string): string {
  return namesOf()[`${cli.id}/${scriptId}`] ?? titleOf(scriptId);
}

// A set's name as viewers read it, in English (YouTube's texts, the words drawn on a Short or a card); the pages say `title`.
export const publicSet = (id: string, title?: string): string => (id === MIX_ID ? "Mixed Letters ABC" : title ?? id);

export const NAME_CHARS = 60;

// A name the user typed, trimmed; why it cannot be one, in words. The name made from the id = no name of its own.
export function setScriptName(cli: Cli, scriptId: string, given: unknown): void {
  const short = cli.words.short;
  const name = typeof given === "string" ? given.trim() : "";
  if (!name) throw new UserError(`Chưa có tên ${short}.`, "Gõ một tên rồi bấm Lưu.");
  if ([...name].length > NAME_CHARS) throw new UserError(`Tên dài quá: tối đa ${NAME_CHARS} chữ.`, "Gõ một tên ngắn hơn.");
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(name)) throw new UserError("Tên chỉ có chữ, số và dấu thường, không xuống dòng.", "Gõ lại tên trên một dòng.");
  const next = { ...namesOf() };
  if (name === titleOf(scriptId)) delete next[`${cli.id}/${scriptId}`];
  else next[`${cli.id}/${scriptId}`] = name;
  writeJson(NAMES, next);
  names = next;
}

// The script's own name goes with the script (it is deleted); the id then shows its default name again.
export function dropScriptName(cli: Cli, scriptId: string): void {
  const key = `${cli.id}/${scriptId}`;
  if (!(key in namesOf())) return;
  const next = { ...namesOf() };
  delete next[key];
  writeJson(NAMES, next);
  names = next;
}

export function scriptFile(cli: Cli, scriptId: string): string {
  return path.join(root, cli.scriptsDir, `${scriptId}.json`);
}

// The script as the machine made it, kept by the first save from the page (scripts.ts) so it can be
// brought back; the prepare step that makes it again drops it (its own script, and videos.ts when the job ends).
export function originalFile(cli: Cli, scriptId: string): string {
  return originalOf(cli.id, scriptId);
}

// The scripts in a format's own folder (not the .new.json an import leaves next to an edited one).
export function scriptIds(cli: Cli): string[] {
  const dir = path.join(root, cli.scriptsDir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !f.endsWith(".new.json"))
    .map((f) => f.slice(0, -5))
    .filter((id) => SCRIPT_ID.test(id))
    .sort();
}

// A script of the format's own folder, checked by the format's schema; `missing` = there is no such file.
export function readScript(cli: Cli, scriptId: string): { script: unknown } | { problem: string; missing: boolean } {
  if (!SCRIPT_ID.test(scriptId) || !fs.existsSync(scriptFile(cli, scriptId))) {
    return { problem: `${capital(cli.words.short)} "${scriptName(cli, scriptId) || scriptId}" không còn trong dự án.`, missing: true };
  }
  try {
    return { script: parseScript(cli, resolveScript(cli, scriptId).script) };
  } catch (err) {
    return { problem: `${capital(cli.words.short)} "${scriptName(cli, scriptId)}" bị lỗi: ${err instanceof Error ? err.message : String(err)}`, missing: false };
  }
}

// The options of a job: their values as stored, the Flags a format's functions read, and the
// arguments for a child process (each its own entry, in the order the format declares them).
export type Options = { values: FlagValues; flags: Flags; argv: string[] };

export function optionsOf(values: FlagValues, defs: FlagDef[]): Options {
  const flags: Flags = {
    opt: (name) => (typeof values[name] === "string" ? (values[name] as string) : undefined),
    flag: (name) => values[name] === true,
  };
  const argv = defs.flatMap((d) => {
    const v = values[d.name];
    if (d.valued) return typeof v === "string" ? [d.name, v] : [];
    return v === true ? [d.name] : [];
  });
  return { values, flags, argv };
}

// Options sent by the page: only those the format declares; a value never starts with "--".
export function readFlags(given: unknown, defs: FlagDef[]): Options {
  if (given !== undefined && given !== null && (typeof given !== "object" || Array.isArray(given))) {
    throw new UserError("Tuỳ chọn gửi lên không đọc được.", reload);
  }
  const values: FlagValues = {};
  for (const [name, v] of Object.entries(given ?? {})) {
    const def = defs.find((d) => d.name === name);
    if (!def) throw new UserError(`Không có tuỳ chọn "${name}".`, reload);
    if (def.valued ? v !== undefined && v !== null && typeof v !== "string" : typeof v !== "boolean") {
      throw new UserError(`Tuỳ chọn "${name}" có giá trị không đúng kiểu.`, reload);
    }
    if (typeof v === "string" && v.startsWith("--")) throw new UserError(`Tuỳ chọn "${name}" không nhận giá trị "${v}".`, "Sửa lại giá trị rồi thử lại.");
    if (v === true || (typeof v === "string" && v !== "")) values[name] = v;
  }
  return optionsOf(values, defs);
}

// The options a video of `set` keeps: those offered with the mixed set (FlagDef.at "set") only for the mixed set.
export function valuesFor(cli: Cli, set: string, values: FlagValues): FlagValues {
  if (set === MIX_ID) return values;
  return Object.fromEntries(Object.entries(values).filter(([k]) => cli.flags.find((f) => f.name === k)?.at !== "set"));
}

// The mixed set's own options (--mix-sets): at least two sets, each one that draws all 26 letters.
export async function checkMix(values: FlagValues): Promise<void> {
  const typed = values["--mix-sets"];
  if (typeof typed !== "string") return;
  const infos = await setInfos();
  const ok = completeIds(infos);
  const ids = typed.split(",").filter(Boolean);
  const bad = ids.filter((id) => !ok.includes(id));
  if (bad.length) {
    const names = bad.map((id) => infos.find((s) => s.id === id)?.title ?? id);
    throw new UserError(`Không trộn được bộ ${names.join(", ")}: bộ đó không có đủ 26 chữ hoặc không còn trong dự án.`, "Bỏ chọn bộ đó rồi thử lại.");
  }
  if (new Set(ids).size < 2) throw new UserError("Trộn bộ cần ít nhất 2 bộ chữ.", "Đánh dấu thêm bộ để trộn.");
}

// What the format says is wrong with the options (an id that does not exist).
export function checkOptions(cli: Cli, flags: Flags): void {
  const bad = cli.checkFlags?.(flags) ?? [];
  if (bad.length) throw new UserError(bad.join(" "), "Chọn lại tuỳ chọn rồi thử lại.");
}

// A list of letter sets sent by the page: each one that exists (the mixed set too), once, in the order asked.
export function setsOf(given: unknown): string[] {
  const ids = [...setIds(), MIX_ID];
  if (!Array.isArray(given) || !given.length) throw new UserError("Chưa chọn bộ chữ nào.", "Chọn ít nhất một bộ chữ.");
  const bad = given.filter((s) => typeof s !== "string" || !ids.includes(s));
  if (bad.length) throw new UserError(`Không có bộ chữ "${bad.join('", "')}".`, reload);
  return [...new Set(given as string[])];
}

route("GET", "/api/formats", () => ({
  json: FORMAT_CLIS.map((c) => ({
    id: c.id,
    title: c.title,
    words: c.words,
    // the review screens are React (src/formats/review.ts): the server knows a format has one by its FormatCli
    hasReview: Boolean(c.review),
    hasShorts: Boolean(c.short),
    flags: c.flags,
    // what the page shows of the prepare step (its options and the text box's option stay on the server)
    prepare: c.prepare
      ? {
          source: c.prepare.source,
          text: c.prepare.text ? { label: c.prepare.text.label, hint: c.prepare.text.hint, placeholder: c.prepare.text.placeholder } : null,
          steps: c.prepare.steps,
        }
      : null,
    // what the review page offers to ask Claude about a script (the prompt and the check of the answer stay on the server)
    assists: (c.assists ?? []).map(({ id, label, sends, inputLabel }) => ({ id, label, sends, inputLabel })),
  })),
}));

// What the page can play of a script before it is chosen (FormatCli.listen): the URL of a file of public/,
// which the app serves at "/", and how long it lasts. Nothing when the format has no sound or the file is not there.
export function listenOf(cli: Cli, scriptId: string): { listen?: string; seconds?: number } {
  if (!cli.listen) return {};
  const read = readScript(cli, scriptId);
  const sound = "script" in read ? cli.listen(read.script) : null;
  if (!sound) return {};
  const publicDir = path.join(root, "public");
  const rel = path.relative(publicDir, path.resolve(publicDir, sound.file));
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || !fs.statSync(path.join(publicDir, rel), { throwIfNoEntry: false })?.isFile()) return {};
  return { listen: "/" + rel.split(path.sep).map(encodeURIComponent).join("/"), seconds: sound.seconds };
}

// A script as the options chosen make it (FormatCli.derive: a song sung faster, or twice), for the page before a video
// is made: seconds = how long its video lasts; with make, listen = its sound to hear (made the first time, a few
// seconds; found ready after). Options that change nothing give the script's own sound.
route("POST", "/api/scripts/:format/:id/variant", async (req) => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  const b = await req.json<{ flags?: unknown; make?: unknown }>();
  const opts = readFlags(b.flags, cli.flags);
  checkOptions(cli, opts.flags);
  const read = readScript(cli, id);
  if ("problem" in read) throw new UserError(read.problem, reload);
  const plan = cli.derive?.({ script: read.script, scriptId: id, flags: opts.flags }) ?? null;
  if (plan && "problem" in plan) throw new UserError(`${capital(plan.problem)}.`, "Chọn lựa chọn khác rồi thử lại.");
  if (!plan) return { json: listenOf(cli, id) };
  if (b.make !== true) return { json: { seconds: plan.seconds } };
  const made = await derive(cli, id, read.script, opts.flags);
  if (made && "problem" in made) throw new UserError(`${capital(made.problem)}.`, "Thử lại sau.", made.detail);
  return { json: made ? { listen: `/${made.file}`, seconds: made.seconds } : listenOf(cli, id) };
});

// The value that applies to each option of a video left at its default (FlagDef.option): read from the options the format
// gives a video of the script with the set, by option name.
function appliedOf(cli: Cli, scriptId: string, set: string): Record<string, string> {
  const options = cli.defaultOptions(scriptId, set, optionsOf({}, []).flags);
  return Object.fromEntries(cli.flags.flatMap((d) => (d.option && typeof options[d.option] === "string" ? [[d.name, options[d.option] as string]] : [])));
}

const SET_PICTURES = "choices/sets";
// the small picture scripts/sets/thumbs.mjs makes (webp), when it has been made
export const setImage = (id: string): { image?: string } => (fs.existsSync(path.join(root, "public", SET_PICTURES, `${id}.webp`)) ? { image: `${SET_PICTURES}/${id}.webp` } : {});

// Whether a key names a video this project can make: a script of this machine and a set.
export function isVideoKey(key: string): boolean {
  const [format, script, set, more] = key.split("/");
  const cli = FORMAT_CLIS.find((c) => c.id === format);
  return Boolean(cli && more === undefined && scriptIds(cli).includes(script) && (set === MIX_ID || setIds().includes(set)));
}

// Every set, with the one the format suggests for the script and what does not fit it. A message
// every set gets is about the script itself (letters it lacks, lines still guessed), not the set.
route("GET", "/api/sets", async (req) => {
  const cli = formatOf(req.query.get("format"));
  const scriptId = req.query.get("script");
  const infos = await setInfos();
  let suggested: string | null = null;
  let messages: string[][] = infos.map(() => []);
  if (scriptId) {
    const read = readScript(cli, scriptId);
    if ("problem" in read) throw new UserError(read.problem, reload);
    const flags = optionsOf({}, []).flags;
    suggested = cli.pickSet(read.script, infos, scriptId);
    messages = infos.map((set) => cli.gate({ script: read.script, scriptId, set, draft: false, flags }).messages);
  }
  const common = new Set((messages[0] ?? []).filter((m) => messages.every((ms) => ms.includes(m))));
  return {
    json: [
      ...infos.map((s, i) => ({
        id: s.id,
        title: s.title,
        kind: s.kind,
        ...setImage(s.id),
        suggested: s.id === suggested,
        mismatches: messages[i].filter((m) => !common.has(m)),
        // letters it has no picture of: such a set cannot be mixed
        missing: s.missing ?? [],
        // what applies to the options left at their default for a video of the script with this set (FlagDef.option)
        applied: scriptId ? appliedOf(cli, scriptId, s.id) : {},
      })),
      // the mixed set, last, for a format that offers its options (FlagDef.at "set"): each letter from one of the sets it mixes
      ...(cli.flags.some((f) => f.at === "set") ? [{ id: MIX_ID, title: mixInfo.title, kind: "mixed", suggested: false, mismatches: [], missing: [], applied: scriptId ? appliedOf(cli, scriptId, MIX_ID) : {} }] : []),
    ],
  };
});
