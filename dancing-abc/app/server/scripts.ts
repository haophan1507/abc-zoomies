// A script as the review page reads, saves and brings back the machine's version of it.
// The file is always one the format's schema reads: nothing else is ever written over it.
// The first save keeps the file as it was (the machine's version) in app/data/originals/.
import fs from "node:fs";
import path from "node:path";
import { publish } from "./bus.ts";
import { formatOf, originalFile, scriptFile, scriptIds, titleOf, type Cli } from "./catalog.ts";
import { route, UserError, type Res } from "./http.ts";
import { preparingScript } from "./videos.ts";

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

// Written to a temporary file first, then renamed over, so a crash never leaves half a script.
function writeAtomic(file: string, text: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

function scriptOf(cli: Cli, id: string): string {
  if (!scriptIds(cli).includes(id)) throw new UserError(`Bài "${titleOf(id) || id}" không còn trong dự án.`, reload);
  return scriptFile(cli, id);
}

function notBusy(cli: Cli, id: string): void {
  if (preparingScript(cli, id)) throw new UserError("Bài này đang được nhập lại.", "Đợi việc 'Thêm bài' của bài này xong rồi sửa tiếp.");
}

// The script with what the page shows about it; an unreadable file says so, and whether the machine's version can come back.
function state(cli: Cli, id: string): Res {
  const file = scriptOf(cli, id);
  const hasOriginal = fs.existsSync(originalFile(cli, id));
  const read = readFile(cli, file);
  if (!read.ok) {
    return {
      status: 400,
      json: {
        error: {
          what: `Không đọc được bài "${titleOf(id)}": file của bài bị sửa hỏng.`,
          next: hasOriginal ? "Bấm 'Trả về bản máy nghe' để lấy lại bài như lúc nhập." : "Nhờ Claude sửa file của bài, hoặc thêm lại bài từ file nhạc.",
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
function issueText(issue: Issue): string {
  const where = typeof issue.path[1] === "number" ? `câu thứ ${issue.path[1] + 1}` : "bài";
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
  return `${where[0].toUpperCase()}${where.slice(1)} ${what}.`;
}

// Why the schema refuses a script, in the page's words; null = it reads it. Each issue with the line it is about.
function refusal(cli: Cli, script: unknown): { text: string; issues: { text: string; line?: number }[] } | null {
  const checked = cli.schema.safeParse(script);
  if (checked.success) return null;
  const issues = (checked.error.issues as Issue[]).map((i) => ({ text: issueText(i), line: typeof i.path[1] === "number" ? i.path[1] : undefined }));
  const texts = [...new Set(issues.map((i) => i.text))];
  return { text: `Chưa lưu được: ${texts.slice(0, 3).join(" ")}`, issues };
}

function write(cli: Cli, file: string, script: unknown): void {
  writeAtomic(file, cli.stringify ? cli.stringify(script) : JSON.stringify(script, null, 2) + "\n");
}

route("GET", "/api/scripts/:format/:id", (req) => state(formatOf(req.params.format), req.params.id));

// version = the file's time when the page read it: a file changed since is not overwritten unless force.
route("PUT", "/api/scripts/:format/:id", async (req) => {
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
        error: { what: "Bài này vừa được sửa ở chỗ khác sau khi trang mở nó.", next: "Tải lại bài để xem bản mới, hoặc lưu đè lên bản đó." },
        changed: true,
      },
    };
  }
  // the machine's version: the file as it is before the first save, kept once and never again
  const original = originalFile(cli, id);
  if (!fs.existsSync(original) && readFile(cli, file).ok) writeAtomic(original, fs.readFileSync(file, "utf8"));
  write(cli, file, b.script);
  publish("videos", null);
  return state(cli, id);
});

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

// The machine's version back, byte for byte.
route("POST", "/api/scripts/:format/:id/revert", (req) => {
  const cli = formatOf(req.params.format);
  const id = req.params.id;
  const file = scriptOf(cli, id);
  notBusy(cli, id);
  const original = originalFile(cli, id);
  if (!fs.existsSync(original)) throw new UserError("Bài này chưa có bản máy nghe để trả về.", "Không cần làm gì: bài chưa được lưu lần nào trong trang này.");
  const text = fs.readFileSync(original, "utf8");
  if (!parse(cli, text).ok) throw new UserError("Bản máy nghe của bài này không đọc được.", "Thêm lại bài từ file nhạc để máy nghe lại.");
  writeAtomic(file, text);
  publish("videos", null);
  return state(cli, id);
});
