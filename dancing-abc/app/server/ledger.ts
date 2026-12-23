// The shared book of videos ("Sổ video"): which videos were made, which machine has the file, what is on YouTube, and
// what the person wrote about them. It lives in a Google Sheet (scripts/lib/ledger.mjs, scripts/ledger/Code.gs); this
// machine keeps the last copy read and what is not sent yet in app/data/ledger.json, so that the page and the renders
// go on without a network. Once a minute, and soon after a change here, what changed goes and the whole book comes back.
// A machine only says what it knows itself: its own files and renders, and the channel when it is connected to it. A row
// stays when a file or a video goes; the person hides it ("Ẩn"). The web app's address is a secret: no answer holds it.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { root, setInfoOf, setInfos } from "../../scripts/lib/args.mjs";
import { CODE_VERSION, codeFor, exchange, isWebApp, LedgerError, sheetIdOf, type Edit, type Patch, type RenderRow, type VideoRow } from "../../scripts/lib/ledger.mjs";
import { readLog, type RenderEntry } from "../../scripts/lib/renderlog.mjs";
import { tagOf, type ChannelVideo } from "../../scripts/lib/youtube.mjs";
import { publish } from "./bus.ts";
import { formatOf, scriptName, titleOf } from "./catalog.ts";
import { compilationKeys } from "./compilations.ts";
import { shortKeys } from "./shorts.ts";
import { route, UserError } from "./http.ts";
import { onJobEnd } from "./jobs.ts";
import { readJson, writeJson } from "./store.ts";
import { isUpdating } from "./updating.ts";
import { videoKeys } from "./videos.ts";
import { channelNow } from "./youtubeChannel.ts";

type State = {
  name: string;
  // the name the Sheet still has for this machine, until a rename is sent
  was?: string;
  url?: string;
  sheetUrl?: string;
  syncedAt?: number;
  // the version of Code.gs that answered
  version?: number;
  videos: VideoRow[];
  renders: RenderRow[];
  // the renders sent, and the videos that had a row once: one deleted in the Sheet is not made again from an old log
  sent: string[];
  known: string[];
  // what was last said of each video on YouTube: two machines on one channel do not answer each other for ever
  yt: Record<string, string>;
  // what the person wrote here, not sent yet
  edits: Record<string, Edit>;
};

const FILE = "ledger.json";
const EVERY_MS = 60_000;
const SOON_MS = 2_000;
const CHANNEL_MS = 10 * 60_000;
// the Sheet keeps a time a little less exactly than a file does
const SAME_MS = 2_000;
const outDir = path.join(root, "out");
const reload = "Tải lại trang rồi thử lại.";

const osName = (os: unknown) => (os === "win32" ? "Máy Windows" : os === "darwin" ? "Máy Mac" : "Máy khác");
const state: State = {
  // two machines must not have one name: a few letters tell them apart until the person names them
  name: `${osName(process.platform)} ${crypto.randomUUID().slice(0, 3)}`,
  videos: [],
  renders: [],
  sent: [],
  known: [],
  yt: {},
  edits: {},
  ...readJson<Partial<State>>(FILE, {}),
};
const save = () => writeJson(FILE, state);

let running: Promise<void> | null = null;
let again = false;
let timer: NodeJS.Timeout | undefined;
let problem: { what: string; next: string; detail?: string } | null = null;

// --- what this machine knows ---

const baseOf = (f: unknown) => (typeof f === "string" ? (f.split(/[\\/]/).pop() ?? "") : "");
const clock = (s?: number) => (typeof s === "number" ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}` : "");
const idOf = (e: RenderEntry) => `${e.at}|${baseOf(e.file)}`;
const nameOf = (format: unknown, script: unknown): string => {
  if (typeof script !== "string") return "";
  try {
    return scriptName(formatOf(format), script);
  } catch {
    return titleOf(script);
  }
};
const formatTitle = (id: string) => {
  try {
    return formatOf(id).title;
  } catch {
    return id;
  }
};
const KIND: Record<string, string> = { draft: "Bản nháp", final: "Bản đẹp", compilation: "Ghép", short: "Shorts" };

const renderRow = (e: RenderEntry & { mine: boolean }): RenderRow => ({
  id: idOf(e),
  at: Date.parse(e.at) || 0,
  kind: KIND[e.kind] ?? String(e.kind),
  title: e.kind === "compilation" || e.kind === "short" ? String(e.scriptTitle ?? e.script ?? "") : nameOf(e.format, e.script),
  set: e.setTitle ?? e.set ?? "",
  options: e.readable?.length ? e.readable.map((c) => c.text).join(" · ") : "",
  length: clock(e.seconds),
  file: baseOf(e.file),
  size: e.bytes ? `${Math.round(e.bytes / 1024 / 1024)} MB` : "",
  took: clock(e.renderSeconds),
  machine: e.mine ? state.name : osName(e.os),
});

type Made = { title: string; set: string; format: string; renderedAt: number; length: string; here: boolean };

// Every video with a 1080p version, by key: from the files of this machine and from the log.
async function madeVideos(log: RenderEntry[]): Promise<Map<string, Made>> {
  const out = new Map<string, Made>();
  const infos = await setInfos();
  const timeOf = (f: string) => fs.statSync(path.join(outDir, f), { throwIfNoEntry: false })?.mtimeMs;
  const lengths = new Map<string, string>();
  const put = (key: string, m: Made) => {
    const had = out.get(key);
    out.set(key, had ? { ...(m.renderedAt > had.renderedAt ? m : had), here: had.here || m.here, length: m.length || had.length } : m);
  };
  for (const e of log) {
    const length = clock(e.seconds);
    lengths.set(baseOf(e.file), length);
    if (e.kind !== "final") continue;
    put(`${e.format}/${e.script}/${e.set}`, {
      title: nameOf(e.format, e.script),
      set: e.setTitle ?? e.set ?? "",
      format: e.formatTitle ?? "",
      renderedAt: Date.parse(e.at) || 0,
      length,
      here: false,
    });
  }
  for (const v of videoKeys()) {
    const at = timeOf(v.file);
    if (!at) continue;
    const [format, script, set] = v.key.split("/");
    put(v.key, { title: nameOf(format, script), set: setInfoOf(infos, set)?.title ?? set, format: formatTitle(format), renderedAt: at, length: lengths.get(v.file) ?? "", here: true });
  }
  for (const c of compilationKeys()) {
    const at = timeOf(c.file);
    if (at) put(c.key, { title: c.name, set: "", format: "Ghép", renderedAt: at, length: lengths.get(c.file) ?? "", here: true });
  }
  for (const s of shortKeys()) {
    const at = timeOf(s.file);
    if (at) put(s.key, { title: s.title, set: s.setTitle, format: "Shorts", renderedAt: at, length: lengths.get(s.file) ?? "", here: true });
  }
  return out;
}

export const YT: Record<ChannelVideo["state"], string> = {
  public: "Đã công khai",
  scheduled: "Đã hẹn giờ",
  unlisted: "Không công khai",
  processing: "Đang xử lý",
  private: "Riêng tư",
  failed: "YouTube không nhận",
  gone: "Đã gỡ khỏi kênh",
};
// of several uploads of one video, the first of these is the one told
const RANK = Object.keys(YT);

// Where each video is on the channel, when this machine is connected to it.
function onChannel(keys: Iterable<string>): Map<string, ChannelVideo> {
  const out = new Map<string, ChannelVideo>();
  const now = channelNow(CHANNEL_MS);
  if (!now) return out;
  const all = new Set(keys);
  const tagged = new Map([...all].map((k) => [tagOf(k), k]));
  for (const v of now.videos) {
    const sent = now.sent.get(v.id);
    const key = v.tags.map((t) => tagged.get(t)).find(Boolean) ?? (sent && all.has(sent) ? sent : undefined);
    if (!key) continue;
    const had = out.get(key);
    if (!had || RANK.indexOf(v.state) < RANK.indexOf(had.state) || (v.state === had.state && v.uploadedAt > had.uploadedAt)) out.set(key, v);
  }
  return out;
}

const namesOf = (s?: string) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const num = (v: unknown) => (typeof v === "number" ? v : 0);

// What the book does not say yet and this machine knows.
async function patches(log: RenderEntry[]): Promise<{ list: Patch[]; yt: Record<string, string> }> {
  const rows = new Map(state.videos.map((v) => [v.key, v]));
  const known = new Set(state.known);
  const made = await madeVideos(log);
  const list = new Map<string, Patch>();
  const patch = (key: string): Patch => {
    const p = list.get(key) ?? { key };
    list.set(key, p);
    return p;
  };
  for (const [key, m] of made) {
    const row = rows.get(key);
    // deleted in the Sheet, and the file is not here: it stays deleted
    if (!row && !m.here && known.has(key)) continue;
    if (!row || m.renderedAt > num(row.renderedAt) + SAME_MS) {
      patch(key).values = { title: m.title, set: m.set, format: m.format, renderedAt: Math.round(m.renderedAt), ...(m.length ? { length: m.length } : {}) };
    }
    if (m.here && !namesOf(row?.machines).includes(state.name)) patch(key).have = true;
  }
  for (const row of state.videos) if (namesOf(row.machines).includes(state.name) && !made.get(row.key)?.here) patch(row.key).have = false;
  const yt: Record<string, string> = {};
  for (const [key, v] of onChannel([...rows.keys(), ...made.keys()])) {
    const row = rows.get(key);
    if (!row && !list.has(key)) continue;
    const said = JSON.stringify([v.id, v.state, v.publishAt ?? 0]);
    if (state.yt[key] === said && row?.yt) continue;
    yt[key] = said;
    // the time it was to go public is kept once it has
    const at = v.state === "scheduled" ? num(v.publishAt) : v.state === "public" ? num(row?.ytAt) || v.uploadedAt : 0;
    if (row?.yt === YT[v.state] && Math.abs(num(row.ytAt) - at) < SAME_MS) continue;
    const p = patch(key);
    p.values = { ...p.values, yt: YT[v.state], ytAt: at || "" };
    // the address only of a video anyone may see
    if (v.state === "public") p.fill = { posted: true, link: `https://youtu.be/${v.id}` };
  }
  return { list: [...list.values()], yt };
}

// --- the exchange ---

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

async function once(url: string): Promise<void> {
  // false = disconnected, or another address, while this one answered
  const take = (r: Awaited<ReturnType<typeof exchange>>): boolean => {
    if (state.url !== url) return false;
    state.videos = r.videos;
    state.renders = r.renders;
    state.version = r.version;
    if (/^https:\/\/docs\.google\.com\//.test(r.sheetUrl)) state.sheetUrl = r.sheetUrl;
    state.known = [...new Set([...state.known, ...r.videos.map((v) => v.key)])];
    return true;
  };
  // the first time the book is read before anything is said, so that only what it misses goes
  if (!state.syncedAt && !take(await exchange(url, { machine: { name: state.name }, tz: zone() }))) return;
  const { name, was } = state;
  const log = readLog().entries;
  const sent = new Set(state.sent);
  const renders = log.filter((e) => !sent.has(idOf(e))).slice(0, 500).map(renderRow);
  const p = await patches(log);
  const edits = Object.entries(state.edits).map(([key, values]) => ({ key, values: { ...values } }));
  const r = await exchange(url, { machine: { name, ...(was ? { was } : {}) }, tz: zone(), videos: p.list, renders, edits });
  if (!take(r)) return;
  // what was changed again meanwhile goes the next time
  for (const { key, values } of edits) {
    const left = Object.fromEntries(Object.entries(state.edits[key] ?? {}).filter(([f, v]) => values[f as keyof Edit] !== v)) as Edit;
    if (Object.keys(left).length) state.edits[key] = left;
    else delete state.edits[key];
  }
  if (state.name === name) delete state.was;
  else if (was) state.was = name;
  state.sent = [...state.sent, ...renders.map((e) => e.id)].slice(-20_000);
  Object.assign(state.yt, p.yt);
  state.syncedAt = Date.now();
}

const shown = () => JSON.stringify([state.videos, state.renders, state.edits, problem]);

function sync(): Promise<void> {
  clearTimeout(timer);
  if (running) {
    again = true;
    return running;
  }
  const url = state.url;
  if (!url) return Promise.resolve();
  running = (async () => {
    const before = shown();
    try {
      if (!isUpdating()) await once(url);
      problem = null;
    } catch (err) {
      if (err instanceof LedgerError) problem = { what: err.what, next: err.next, ...(err.detail ? { detail: err.detail } : {}) };
      else {
        console.error("ledger:", err);
        problem = { what: "Chưa đồng bộ được sổ video.", next: "Ứng dụng sẽ tự thử lại sau một phút." };
      }
    }
    running = null;
    try {
      save();
    } catch (err) {
      console.error("ledger:", err);
    }
    if (shown() !== before) publish("ledger", null);
    plan(again ? SOON_MS : EVERY_MS);
    again = false;
  })();
  return running;
}

function plan(ms: number): void {
  clearTimeout(timer);
  if (state.url) timer = setTimeout(() => void sync(), ms).unref();
}
function soon(): void {
  if (running) again = true;
  else plan(SOON_MS);
}

onJobEnd((job) => {
  if (job.lane === "claude") return;
  publish("ledger", null);
  soon();
});
plan(5000);

// --- the pages ---

// For "Đã đăng" (posted.ts): the lines of the book with what was written here and not sent yet; here = the 1080p file is
// on this machine (its own videos are there before the book has them).
export function ledgerRows(): (VideoRow & { here: boolean })[] {
  const files = new Set(videoKeys().filter((v) => fs.existsSync(path.join(outDir, v.file))).map((v) => v.key));
  const rows = new Map<string, VideoRow>([...files].map((key) => [key, { key }]));
  for (const v of state.videos) rows.set(v.key, { ...v, ...state.edits[v.key] });
  return [...rows.values()].map((v) => ({ ...v, here: files.has(v.key) }));
}

async function view() {
  const log = readLog().entries;
  const made = await madeVideos(log);
  const rows = new Map<string, VideoRow>(state.videos.map((v) => [v.key, v]));
  // not connected yet: what this machine knows
  if (!state.syncedAt) {
    for (const [key, m] of made) {
      if (!rows.has(key)) rows.set(key, { key, title: m.title, set: m.set, format: m.format, renderedAt: m.renderedAt, length: m.length, machines: m.here ? state.name : "" });
    }
  }
  const pages = new Set(videoKeys().map((v) => v.key));
  const had = new Set([...state.renders.map((e) => e.id), ...state.sent]);
  return {
    connected: Boolean(state.url),
    name: state.name,
    sheetUrl: state.sheetUrl ?? null,
    syncedAt: state.syncedAt ?? null,
    oldCode: Boolean(state.version && state.version < CODE_VERSION),
    problem,
    // here = the file is on this machine; page = the video has a page here
    videos: [...rows.values()].map((v) => ({ ...v, ...state.edits[v.key], here: Boolean(made.get(v.key)?.here), page: pages.has(v.key) })),
    renders: [...state.renders, ...log.filter((e) => !had.has(idOf(e))).map(renderRow)].sort((a, b) => num(b.at) - num(a.at)),
  };
}

const notConnected = () => new UserError("Máy này chưa nối với sổ chung.", "Mở Cài đặt, khối Sổ video chung, để nối.");
async function syncNow() {
  await sync();
  if (problem) throw new UserError(problem.what, problem.next, problem.detail);
  return { json: await view() };
}

route("GET", "/api/ledger", async () => ({ json: await view() }));

route("POST", "/api/ledger/sync", () => {
  if (!state.url) throw notConnected();
  return syncNow();
});

// Code.gs for the person's Sheet, to paste in Apps Script.
route("POST", "/api/ledger/code", async (req) => {
  const { sheet } = await req.json<{ sheet?: unknown }>();
  const id = sheetIdOf(typeof sheet === "string" ? sheet : "");
  if (!id) throw new UserError("Đây không phải link của một Google Sheet.", "Mở Sheet, bấm Chia sẻ, sao chép đường liên kết rồi dán vào đây.");
  return { json: { code: codeFor(id) } };
});

route("POST", "/api/ledger/connect", async (req) => {
  const { url } = await req.json<{ url?: unknown }>();
  const u = typeof url === "string" ? url.trim() : "";
  if (!isWebApp(u, Boolean(process.env.ABC_DATA))) {
    throw new UserError("Đường dẫn này không phải của ứng dụng web.", "Chép đường dẫn bắt đầu bằng https://script.google.com và kết thúc bằng /exec ở bước triển khai.");
  }
  let r;
  try {
    // only read: a wrong address changes nothing here
    r = await exchange(u, { machine: { name: state.name }, tz: zone() });
  } catch (err) {
    if (err instanceof LedgerError) throw new UserError(err.what, err.next, err.detail || undefined);
    throw err;
  }
  // an exchange under way has the old address
  if (running) await running;
  // another Sheet is told everything; the same one, deployed again, only what it misses
  if (r.sheetUrl !== state.sheetUrl) Object.assign(state, { sent: [], known: [], yt: {}, edits: {}, videos: [], renders: [] });
  Object.assign(state, { url: u, syncedAt: undefined });
  save();
  return syncNow();
});

// This machine only: the Sheet, and the last copy of it, stay.
route("DELETE", "/api/ledger", async () => {
  delete state.url;
  problem = null;
  clearTimeout(timer);
  save();
  publish("ledger", null);
  return { json: await view() };
});

route("PUT", "/api/ledger/name", async (req) => {
  const { name } = await req.json<{ name?: unknown }>();
  // a comma parts the names in the Sheet
  const n = typeof name === "string" ? name.replace(/[,\s]+/g, " ").trim() : "";
  if (!n || n.length > 30) throw new UserError("Tên máy phải có từ 1 đến 30 ký tự.", "Đặt một tên ngắn, ví dụ Máy nhà.");
  if (state.videos.some((v) => namesOf(v.machines).includes(n)) && n !== state.name) throw new UserError(`Đã có máy tên "${n}" trong sổ.`, "Đặt tên khác để phân biệt hai máy.");
  if (n !== state.name) {
    if (state.syncedAt) state.was ??= state.name;
    state.name = n;
    save();
    publish("ledger", null);
    soon();
  }
  return { json: await view() };
});

// What the person writes about a video: shown at once, sent soon.
route("PUT", "/api/ledger/videos/:id", async (req) => {
  const b = await req.json<Record<string, unknown>>();
  const key = req.params.id;
  if (!state.url) throw notConnected();
  if (!state.videos.some((v) => v.key === key)) throw new UserError("Không tìm thấy video này trong sổ.", reload);
  const edit: Edit = {};
  if (typeof b.posted === "boolean") edit.posted = b.posted;
  if (typeof b.hidden === "boolean") edit.hidden = b.hidden;
  if (typeof b.note === "string") edit.note = b.note.trim().slice(0, 1000);
  if (typeof b.link === "string") {
    edit.link = b.link.trim();
    if (edit.link && !/^https?:\/\/\S+$/.test(edit.link)) throw new UserError("Link phải bắt đầu bằng https://", "Chép lại link từ YouTube.");
  }
  state.edits[key] = { ...state.edits[key], ...edit };
  save();
  publish("ledger", null);
  soon();
  return { json: { ok: true } };
});
