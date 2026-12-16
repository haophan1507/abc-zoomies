// The log of successful renders (da-render.jsonl in the project folder, in git and shared by every machine; written by scripts/render.mjs through scripts/lib/renderlog.mjs)
// for the Settings page's "Sổ các lần render": its entries with whether each file is still on the machine and the
// script's name, the file itself to download, and the folder that holds it. Only read here: renderlogWrite.ts takes entries out when their video is deleted.
import fs from "node:fs";
import path from "node:path";
import { root } from "../../scripts/lib/args.mjs";
import { logFile, readLog } from "../../scripts/lib/renderlog.mjs";
import { formatOf, scriptName, titleOf } from "./catalog.ts";
import { route, UserError } from "./http.ts";
import { reveal } from "./videos.ts";

const nameOf = (format: unknown, script: unknown): string => {
  if (typeof script !== "string") return "";
  try {
    return scriptName(formatOf(format), script);
  } catch {
    return titleOf(script);
  }
};

route("GET", "/api/render-log", () => {
  const file = logFile();
  let log: ReturnType<typeof readLog>;
  try {
    log = readLog();
  } catch (err) {
    throw new UserError("Không đọc được sổ các lần render.", `Sổ nằm ở ${file}.`, String(err));
  }
  const entries = log.entries.map((e) => ({
    ...e,
    scriptTitle: e.kind === "compilation" && typeof e.scriptTitle === "string" ? e.scriptTitle : nameOf(e.format, e.script),
    exists: typeof e.file === "string" && Boolean(fs.statSync(path.resolve(root, e.file), { throwIfNoEntry: false })?.isFile()),
  }));
  return { json: { path: file, entries, keptAside: null } };
});

route("GET", "/api/render-log/download", () => {
  const file = logFile();
  if (!fs.existsSync(file)) return { status: 404, json: { error: { what: "Chưa có sổ các lần render.", next: "Sổ có sau lần render xong đầu tiên." } } };
  return { file, headers: { "cache-control": "no-store", "content-disposition": 'attachment; filename="da-render.jsonl"' } };
});

route("POST", "/api/render-log/reveal", async () => {
  const file = logFile();
  if (!fs.existsSync(file)) throw new UserError("Chưa có sổ các lần render.", "Sổ có sau lần render xong đầu tiên.");
  try {
    await reveal(file);
  } catch (err) {
    throw new UserError("Không mở được thư mục chứa sổ.", `Sổ nằm ở ${file}.`, String(err));
  }
  return { json: { ok: true } };
});
