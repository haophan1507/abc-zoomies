// Files in and out: source files uploaded to app/data/inbox/, and the rendered videos of out/
// for the page's player (a Range request is answered with the part asked for, by http.ts).
import crypto from "node:crypto";
import fs from "node:fs";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import { orList } from "../../src/formats/cliTypes.ts";
import { root } from "../../scripts/lib/args.mjs";
import { retryHeld } from "../../scripts/lib/files.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { formatOf } from "./catalog.ts";
import { route, UserError } from "./http.ts";

const outDir = path.join(root, "out");
const inbox = path.join(dataDir, "inbox");
const MAX_SOURCE = 200 * 1024 * 1024;

// The request body straight to `file`; past `max` bytes the upload is cut off and the file removed.
export function receive(raw: IncomingMessage, file: string, tooBig: () => UserError, max = MAX_SOURCE): Promise<number> {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(file);
    let size = 0;
    let failed = false;
    const fail = (err: Error) => {
      if (failed) return;
      failed = true;
      raw.destroy();
      if (out.closed) fs.rmSync(file, { force: true });
      else {
        out.once("close", () => fs.rmSync(file, { force: true }));
        out.destroy();
      }
      reject(err);
    };
    raw.on("data", (chunk: Buffer) => {
      if (failed) return;
      size += chunk.length;
      if (size > max) return fail(tooBig());
      if (!out.write(chunk)) {
        raw.pause();
        out.once("drain", () => raw.resume());
      }
    });
    raw.on("end", () => out.end());
    raw.on("error", fail);
    raw.on("close", () => {
      if (!raw.complete) fail(new UserError("Tải file lên bị ngắt giữa chừng.", "Thử tải lên lại."));
    });
    out.on("error", fail);
    out.on("finish", () => {
      if (!failed) resolve(size);
    });
  });
}

// Each upload in a folder of its own, under the name it was sent with (the prepare step names
// the script after it). Only a file of the kinds the format's prepare step takes (`format`).
route("PUT", "/api/sources", async (req) => {
  const cli = formatOf(req.query.get("format"));
  if (!cli.prepare) throw new UserError("Dạng video này không nhận file tải lên.", "Tải lại trang rồi thử lại.");
  const { accept, label, hint } = cli.prepare.source;
  const tooBig = () => new UserError("File lớn hơn 200 MB.", hint ?? "Chọn một file nhỏ hơn.");
  const name = (req.query.get("name") ?? "").trim();
  if (!name || name === "." || name === ".." || /[\\/\0]/.test(name)) throw new UserError("Tên file không hợp lệ.", "Đổi tên file rồi tải lên lại.");
  if (!accept.includes(path.extname(name).toLowerCase())) throw new UserError(`Chỉ nhận ${label} ${orList(accept)}.`, "Chọn một file có đuôi như vậy.");
  if (Number(req.raw.headers["content-length"] ?? 0) > MAX_SOURCE) throw tooBig();
  const dir = path.join(inbox, crypto.randomUUID());
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  const part = `${file}.part`;
  try {
    const size = await receive(req.raw, part, tooBig);
    if (!size) throw new UserError("File gửi lên rỗng.", "Chọn lại file rồi tải lên lại.");
    // a virus scan may hold the file it just saw written for a moment
    retryHeld(() => fs.renameSync(part, file));
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw err;
  }
  return { json: { path: file } };
});

// Only a finished video or a video's thumbnail lying directly in out/ (never a half-written .part.mp4 or .part.jpg).
route("GET", "/media/:file", (req) => {
  const name = req.params.file;
  const ok = !/[\\/\0]/.test(name) && /\.(mp4|jpg)$/i.test(name) && !/\.part\.(mp4|jpg)$/i.test(name);
  const file = path.join(outDir, name);
  if (!ok || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    return { status: 404, json: { error: { what: "Không tìm thấy file này.", next: "Tải lại trang rồi thử lại." } } };
  }
  // ?download=<name>: saved by the browser under that name instead of played
  const asked = req.query.get("download");
  return { file, headers: { "cache-control": "no-cache", ...(asked !== null ? { "content-disposition": attachment(asked, name) } : {}) } };
});

// A file name any system takes (no folder signs, no characters Windows refuses), with an ASCII copy
// for old browsers next to the UTF-8 one (RFC 6266).
function attachment(asked: string, fallback: string): string {
  // eslint-disable-next-line no-control-regex
  let name = asked.replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim();
  if (!name || name.startsWith(".")) name = fallback;
  const ext = path.extname(fallback).toLowerCase();
  if (!name.toLowerCase().endsWith(ext)) name += ext;
  const ascii = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, (c) => (c === "đ" ? "d" : "D"))
    .replace(/[^\x20-\x7e]/g, "_");
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
