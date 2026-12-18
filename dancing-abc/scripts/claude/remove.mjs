// Deleting files for Claude's turns that change the app: npm run remove -- <file or folder> [...], paths from
// dancing-abc/. Claude may run no other command that deletes (scripts/lib/claude.mjs).
// Only what "Bỏ hết" can bring back goes: a file git tracks (as it was before the turn, the user's unsent edits
// too), or one Claude itself made in the change under way. Refused: anything outside this checkout, the app's data,
// git's own files, .env files, the files Claude may not change (FORBIDDEN), what git ignores, and the user's own files
// git does not track. Everything is checked first: one refusal and nothing is deleted.
// Standalone on purpose (node's own modules, git and the list itself, which Claude may not change): it must not run
// code a turn could have changed.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { FORBIDDEN, forbiddenRe } from "../lib/forbidden.mjs";

const root = path.resolve(import.meta.dirname, "..", "..");
const top = fs.realpathSync.native(path.dirname(root));
const dataDir = process.env.ABC_DATA ? path.resolve(root, process.env.ABC_DATA) : path.join(root, "app", "data");
const data = fs.existsSync(dataDir) ? fs.realpathSync.native(dataDir) : dataDir;
// what the system leaves in folders: goes with its folder, never a reason to refuse
const JUNK = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);
const MAX_FILES = 2000;

const args = process.argv.slice(2);
if (!args.length || args.some((a) => a.startsWith("-"))) {
  console.error("Cách dùng: npm run remove -- <file hay thư mục> [...]  (đường dẫn tính từ dancing-abc/, không có tham số nào khác)");
  process.exit(2);
}

function refuse(why) {
  console.error(`Không xoá gì cả: ${why}.`);
  process.exit(2);
}

const git = (a, input) =>
  execFileSync("git", ["-c", "core.quotepath=false", "-C", top, ...a], {
    encoding: "utf8",
    input: input ?? "",
    maxBuffer: 256 * 1024 * 1024,
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
const nfc = (s) => s.normalize("NFC");
const filesOf = (commit) => new Set(git(["ls-tree", "-r", "-z", "--name-only", "--full-tree", commit]).split("\0").filter(Boolean).map(nfc));

const within = (dir, p) => {
  const rel = path.relative(dir, p);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
};
const fromTop = (file) => path.relative(top, file).split(path.sep).join("/");

// The path as the disk has it: the folders' links followed, upper and lower case as they are there (macOS and Windows
// take any), but a link itself stays the link. null = not there.
function onDisk(given) {
  const abs = path.resolve(root, given);
  const up = path.dirname(abs);
  if (up === abs || !fs.lstatSync(abs, { throwIfNoEntry: false })) return null;
  const dir = fs.realpathSync.native(up);
  const want = nfc(path.basename(abs));
  const names = fs.readdirSync(dir);
  const name = names.find((n) => nfc(n) === want) ?? names.find((n) => nfc(n).toLowerCase() === want.toLowerCase());
  return name === undefined ? null : path.join(dir, name);
}

const forbidden = FORBIDDEN.map((f) => new RegExp(forbiddenRe(f).source, "i"));

function checkPlace(file) {
  const rel = fromTop(file);
  if (!within(top, file)) refuse("có đường dẫn nằm ngoài dự án");
  if (file === top || within(file, fs.realpathSync.native(root))) refuse("đó là cả thư mục dự án");
  if (within(data, file) || within(file, data)) refuse(`“${rel}” là dữ liệu của ứng dụng`);
  const parts = rel.toLowerCase().split("/");
  if (parts.includes(".git")) refuse(`“${rel}” là file riêng của git`);
  if (parts.some((p) => p.startsWith(".env"))) refuse(`“${rel}” là file .env`);
  if (forbidden.some((re) => re.test(rel))) refuse(`“${rel}” là file không được sửa hay xoá ở đây`);
}

const files = new Set();
const folders = [];
const junk = [];
function collect(file) {
  checkPlace(file);
  if (!fs.lstatSync(file).isDirectory()) {
    files.add(file);
    if (files.size > MAX_FILES) refuse(`nhiều quá ${MAX_FILES} file một lần`);
    return;
  }
  // before going in: a whole folder git ignores (node_modules, out) need not be read
  if (isIgnored([`${fromTop(file)}/`]).length) refuse(`“${fromTop(file)}” là thư mục riêng của máy này, “Bỏ hết” không lấy lại được`);
  for (const name of fs.readdirSync(file)) {
    const inner = path.join(file, name);
    if (JUNK.has(name)) junk.push(inner);
    else collect(inner);
  }
  // inner folders first
  folders.push(file);
}

// Those of the paths (from the top) git ignores and does not track.
function isIgnored(paths) {
  try {
    return git(["check-ignore", "-z", "--stdin"], paths.join("\0") + "\0").split("\0").filter(Boolean);
  } catch (err) {
    // 1 = none of them
    if (err.status === 1) return [];
    throw err;
  }
}

// What may go: a function of a path from the top. See app/server/edits.ts for changes.json.
function recoverable() {
  let book = {};
  try {
    book = JSON.parse(fs.readFileSync(path.join(data, "changes.json"), "utf8")) ?? {};
  } catch {
    // no change was ever made here: only what git tracks may go
  }
  const tracked = filesOf("HEAD");
  const snapshot = typeof book.turn?.snapshot === "string" ? book.turn.snapshot : null;
  // not there when the turn began: Claude made it in this turn
  const before = snapshot ? filesOf(snapshot) : null;
  // made in an earlier turn of the change that waits
  const added = new Set(
    (Array.isArray(book.changes) ? book.changes : [])
      .filter((c) => c?.state === "pending")
      .flatMap((c) => (Array.isArray(c.files) ? c.files : []))
      .filter((f) => f?.kind === "added" && typeof f.path === "string")
      .map((f) => nfc(f.path)),
  );
  return (rel) => tracked.has(nfc(rel)) || added.has(nfc(rel)) || (before !== null && !before.has(nfc(rel)));
}

// A file another program holds (Windows: a virus scanner, a player) is tried again for a moment.
function unheld(action) {
  for (let i = 0; ; i++) {
    try {
      return action();
    } catch (err) {
      if (i >= 10 || !["EBUSY", "EPERM", "EACCES"].includes(err.code)) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
}

try {
  for (const given of args) {
    const file = onDisk(given);
    if (!file) refuse(`không có “${given}”`);
    collect(file);
  }
  const rels = [...files].map(fromTop);
  if (rels.length) {
    const mine = isIgnored(rels);
    if (mine.length) refuse(`“${mine[0]}” là file riêng của máy này, “Bỏ hết” không lấy lại được`);
    const may = recoverable();
    const own = rels.find((r) => !may(r));
    if (own) refuse(`“${own}” là file riêng của máy này (chưa có trong dự án chung), “Bỏ hết” không lấy lại được`);
  }
} catch (err) {
  refuse(`không kiểm tra được (${err.message})`);
}

let gone = 0;
try {
  for (const file of files) {
    unheld(() => fs.unlinkSync(file));
    console.log(`Đã xoá ${fromTop(file)}`);
    gone++;
  }
  for (const file of junk) fs.rmSync(file, { force: true });
  for (const dir of new Set(folders)) unheld(() => fs.rmdirSync(dir));
} catch (err) {
  console.error(`Chưa xoá hết: ${err.message}. Đã xoá ${gone}/${files.size} file.`);
  process.exit(1);
}
