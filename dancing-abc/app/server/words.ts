// The pictures of words (public/words/<word>.svg or .png, one per word, shared by every format and set): the page
// adds one from a file, has Claude draw one (a job of the "claude" lane, one question per word), takes one away or
// takes back the one before. Every picture passes svg.ts before it is written. The picture a change replaces is kept,
// one per word, in ABC_DATA/words-previous/. After each change public/words/index.json is written again and every open
// page is told ("words").
import fs from "node:fs";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import { retryHeld, writeAtomic } from "../../scripts/lib/files.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { writeWordIndex } from "../../scripts/lib/words.mjs";
import { WORD_DIR, WORD_EXTS, WORD_INDEX, wordKey, wordOfFile } from "../../src/kit/wordKey.ts";
import { publish } from "./bus.ts";
import { addClaudeJob, onClaudeReply } from "./claude.ts";
import { route, UserError } from "./http.ts";
import { findJob, listJobs, setResult } from "./jobs.ts";
import type { Job } from "./jobs.ts";
import { readJson, writeJson } from "./store.ts";
import { checkPicture, cleanSvg, MAX_PNG, svgOfReply } from "./svg.ts";

const root = path.resolve(import.meta.dirname, "..", "..");
const pictures = path.join(root, "public", WORD_DIR);
const indexFile = path.join(root, "public", WORD_INDEX);
const previous = path.join(dataDir, "words-previous");
// when the app took a word's picture away: a video made before that still shows it (videos.ts)
const REMOVED = "words-removed.json";
const MAX_DRAW = 100;

/** the word of a request: already a picture's name (lower case a–z and "-", 1 to 24), or refused */
function wordOf(raw: unknown): string {
  if (typeof raw !== "string" || wordKey(raw) !== raw) throw new UserError(`"${String(raw).slice(0, 40)}" không dùng làm tên hình được.`, "Tên hình chỉ có chữ thường a–z và dấu -, dài 1 tới 24.");
  return raw;
}

/** the word's picture in `dir`, the .svg first (as the list does) */
function fileIn(dir: string, word: string): { file: string; ext: string } | null {
  for (const ext of WORD_EXTS) {
    const file = path.join(dir, word + ext);
    if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return { file, ext };
  }
  return null;
}

const rmBoth = (dir: string, word: string) => {
  for (const ext of WORD_EXTS) retryHeld(() => fs.rmSync(path.join(dir, word + ext), { force: true }));
};

/** puts `data` as the word's one picture in `dir`: the other kind, if any, goes (a .png replaces an .svg and back) */
function put(dir: string, word: string, ext: string, data: Uint8Array): void {
  fs.mkdirSync(dir, { recursive: true });
  // written whole under its own name first, so a stop half-way never leaves half a picture
  writeAtomic(path.join(dir, word + ext), data);
  for (const other of WORD_EXTS) if (other !== ext) retryHeld(() => fs.rmSync(path.join(dir, word + other), { force: true }));
}

/** the word's current picture, kept as its one previous picture (the one before that goes) */
function keepCurrent(word: string): void {
  const now = fileIn(pictures, word);
  if (now) put(previous, word, now.ext, fs.readFileSync(now.file));
}

type Entry = { file: string | null; previous: boolean };

/**
 * word -> its picture (as public/words/index.json lists it, which is what a render shows, with ?v=<time> so a page
 * loads a new picture under the same name) and whether a previous one is kept. A word with only a previous picture
 * (taken away) is listed with file null.
 */
function listWords(): Record<string, Entry> {
  let index: Record<string, string> = {};
  try {
    index = JSON.parse(fs.readFileSync(indexFile, "utf8")) as Record<string, string>;
  } catch {
    // no list yet: no pictures
  }
  const out: Record<string, Entry> = {};
  for (const [word, file] of Object.entries(index)) {
    const at = fs.statSync(path.join(pictures, file), { throwIfNoEntry: false })?.mtimeMs;
    if (at !== undefined) out[word] = { file: `${file}?v=${Math.round(at)}`, previous: false };
  }
  for (const name of fs.existsSync(previous) ? fs.readdirSync(previous) : []) {
    const word = wordOfFile(name);
    if (word) out[word] = { file: out[word]?.file ?? null, previous: true };
  }
  return out;
}

/** after every change: the list a render reads, and the pages (their slots, preview and the videos' stale marks) */
function changed(): Record<string, Entry> {
  writeWordIndex();
  const list = listWords();
  publish("words", list);
  publish("videos", null);
  return list;
}

/** when the app last took away the picture of the word of `file` ("public/words/<word>.svg"); 0 = never */
export function removedAt(file: string): number {
  const word = path.posix.dirname(file.replaceAll("\\", "/")) === `public/${WORD_DIR}` ? wordOfFile(path.basename(file)) : null;
  return word ? (readJson<Record<string, number>>(REMOVED, {})[word] ?? 0) : 0;
}

// The request body as bytes, at most `max` of them.
function readRaw(raw: IncomingMessage, max: number, tooBig: () => UserError): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    raw.on("data", (c: Buffer) => {
      size += c.length;
      if (size > max) {
        reject(tooBig());
        raw.destroy();
        return;
      }
      chunks.push(c);
    });
    raw.on("end", () => resolve(Buffer.concat(chunks)));
    raw.on("error", reject);
  });
}

route("GET", "/api/words", () => ({ json: listWords() }));

// A file the user chose: an SVG of plain drawing only (written again from what was read) or a PNG, kept as it is.
route("PUT", "/api/words/:word", async (req) => {
  const word = wordOf(req.params.word);
  const tooBig = () => new UserError("File hình lớn quá.", "Hình .svg tối đa 200 KB, hình .png tối đa 2 MB. Chọn một file nhỏ hơn.");
  if (Number(req.raw.headers["content-length"] ?? 0) > MAX_PNG) throw tooBig();
  const data = await readRaw(req.raw, MAX_PNG, tooBig);
  if (!data.length) throw new UserError("File gửi lên rỗng.", "Chọn lại file hình.");
  const pic = checkPicture(data);
  if (!pic.ok) {
    console.log(`hình "${word}" bị từ chối: ${pic.why}`);
    throw new UserError(
      "File này không dùng làm hình được.",
      "Chỉ nhận hình .png, hoặc hình .svg chỉ gồm các nét vẽ (không chữ chạy, không liên kết, không ảnh nhúng), tối đa 200 KB. Thử một file khác.",
    );
  }
  keepCurrent(word);
  put(pictures, word, pic.ext, pic.data);
  return { json: changed() };
});

route("DELETE", "/api/words/:word", (req) => {
  const word = wordOf(req.params.word);
  const now = fileIn(pictures, word);
  if (!now) return { json: listWords() };
  keepCurrent(word);
  rmBoth(pictures, word);
  writeJson(REMOVED, { ...readJson<Record<string, number>>(REMOVED, {}), [word]: Date.now() });
  return { json: changed() };
});

// The previous picture and the current one change places (with no current one, the previous one just comes back).
route("POST", "/api/words/:word/restore", (req) => {
  const word = wordOf(req.params.word);
  const before = fileIn(previous, word);
  if (!before) throw new UserError(`Từ "${word}" không có hình trước để lấy lại.`, "Tải lại trang rồi thử lại.");
  const back = fs.readFileSync(before.file);
  const now = fileIn(pictures, word);
  const current = now ? { ext: now.ext, data: fs.readFileSync(now.file) } : null;
  // written anew, not moved: its time is now, so a video made before this counts as made before the change
  put(pictures, word, before.ext, back);
  if (current) put(previous, word, current.ext, current.data);
  else rmBoth(previous, word);
  return { json: changed() };
});

// --- Claude draws ---

/** what is sent to Claude: the word only, inside fixed rules for how the pictures look */
export const drawPrompt = (word: string) =>
  [
    `Draw "${word}" as a picture for a video that teaches the alphabet to toddlers (1 to 3 years old).`,
    "",
    "Rules:",
    '- One SVG, viewBox="0 0 512 512" (width and height 512). The object is big and centred: it fills most of the box, and every point of every shape, outline included, stays between 40 and 472 on both axes.',
    `- Exactly one object: the thing a toddler knows as "${word}", drawn the way a picture book for babies shows it, easy to recognise at a glance and at a small size. Draw large the one or two features that tell it apart from look-alikes. An animal reads best as a big friendly head seen from the front, its telltale parts exaggerated (a goat: curved horns and a little beard; an elephant: trunk and big ears); a person as a big head and shoulders with what they are known by (a queen: a big crown).`,
    "- Flat cartoon shapes, no shading or texture, few details. Bright, cheerful colours.",
    '- Every shape has a thick dark outline: put the shapes in <g fill="none" stroke="#2D2440" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"> and give each shape its own fill. Small details may use stroke-width 8 to 10.',
    "- An animal or person may have simple friendly eyes (dark ellipses with a small white highlight). Objects have no face.",
    "- No text, letters or numbers. Transparent background (no background rectangle). No ground, shadow or scenery.",
    "- Use only these elements: svg, g, path, circle, ellipse, rect, line, polyline, polygon, defs, linearGradient, radialGradient, stop, clipPath. Only presentation and geometry attributes (fill, stroke, d, cx, transform, …). No style, class, script, image, text, use, filter, mask, title or comments, and no links.",
    "",
    "Reply with the SVG code only: start with <svg and end with </svg>, nothing before or after.",
  ].join("\n");

// what a drawing job keeps for the page: the words asked for, those drawn and those whose drawing was refused
type Drawn = { words: string[]; done: string[]; failed: string[] };
const NOT_GOOD = "Claude vẽ chưa đạt";

const drawnOf = (job: Job): Drawn => (job.result as Drawn | undefined) ?? { words: [], done: [], failed: [] };
const active = (j: Job) => j.state === "waiting" || j.state === "running";

route("POST", "/api/words/draw", async (req) => {
  const body = await req.json<{ words?: unknown }>();
  if (!Array.isArray(body.words) || !body.words.length) throw new UserError("Chưa có từ nào để vẽ.", "Tải lại trang rồi thử lại.");
  const words = [...new Set(body.words.map(wordOf))];
  if (words.length > MAX_DRAW) throw new UserError(`Mỗi lần vẽ tối đa ${MAX_DRAW} từ.`, "Bớt từ rồi bấm lại.");
  const busy = new Set(listJobs().filter((j) => j.kind === "words" && active(j)).flatMap((j) => drawnOf(j).words));
  const twice = words.filter((w) => busy.has(w));
  if (twice.length) throw new UserError(`Claude đang vẽ "${twice[0]}" rồi.`, "Đợi hình đó xong, hoặc dừng việc vẽ, rồi bấm lại.");
  const job = await addClaudeJob({
    kind: "words",
    about: "words",
    title: words.length === 1 ? `Claude vẽ hình: ${words[0]}` : `Claude vẽ hình cho ${words.length} từ`,
    tools: "none",
    items: words.map((w) => ({ id: w, label: `vẽ ${w}`, prompt: drawPrompt(w) })),
  });
  // the job's first answer can only come once its child has started, after this
  setResult(job.id, { words, done: [], failed: [] } satisfies Drawn);
  return { json: findJob(job.id) ?? job };
});

// Each answer as it comes: kept only if it is an SVG that passes the check; a stop later leaves the ones drawn so far.
onClaudeReply("words", (job, id, text) => {
  const word = wordKey(id) === id ? id : null;
  if (!word) return "Ứng dụng không biết hình này của từ nào.";
  const r = drawnOf(job);
  const svg = svgOfReply(text);
  const clean = svg ? cleanSvg(svg) : { ok: false as const, why: "không có <svg>" };
  if (!clean.ok) {
    console.log(`Claude vẽ "${word}" bị từ chối: ${clean.why}`);
    setResult(job.id, { ...r, failed: [...r.failed, word] } satisfies Drawn);
    return `${NOT_GOOD} hình "${word}", thử lại.`;
  }
  keepCurrent(word);
  put(pictures, word, ".svg", Buffer.from(clean.svg, "utf8"));
  changed();
  setResult(job.id, { ...r, done: [...r.done, word] } satisfies Drawn);
});
